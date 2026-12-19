import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';

export const FFMPEG_STALL_TIMEOUT_MS = 30_000;
export const FFPROBE_TIMEOUT_MS = 30_000;

const PLATFORM_DIR_MAP: Record<string, string> = {
  darwin: 'mac',
  win32: 'win',
  linux: 'linux'
};

export interface BinaryPaths {
  ffmpeg: string;
  ffprobe: string;
}

export function resolvePlatformDir(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): string {
  const osDir = PLATFORM_DIR_MAP[platform];
  if (!osDir) {
    throw new Error(`Unsupported OS platform: ${platform}`);
  }
  return `${osDir}-${arch}`;
}

export function resolveFfmpegBinaries(resourcesRoot: string): BinaryPaths {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const platformDir = resolvePlatformDir();
  const bundledDir = join(resourcesRoot, 'ffmpeg', platformDir);
  const bundledFfmpeg = join(bundledDir, `ffmpeg${exe}`);
  const bundledFfprobe = join(bundledDir, `ffprobe${exe}`);

  if (existsSync(bundledFfmpeg) && existsSync(bundledFfprobe)) {
    return { ffmpeg: bundledFfmpeg, ffprobe: bundledFfprobe };
  }

  // Dev fallback to system PATH or explicit env override
  return {
    ffmpeg: process.env.FFMPEG_PATH || `ffmpeg${exe}`,
    ffprobe: process.env.FFPROBE_PATH || `ffprobe${exe}`
  };
}

export function getThreadCap(): number {
  return Math.max(1, cpus().length - 1);
}

export interface FfmpegProgressSample {
  outTimeSec: number;
  isEnd: boolean;
}

export function parseProgressChunk(chunk: string): FfmpegProgressSample | null {
  let outTimeSec: number | null = null;
  let isEnd = false;

  for (const rawLine of chunk.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('out_time_us=')) {
      const value = Number(line.slice('out_time_us='.length));
      if (Number.isFinite(value) && value >= 0) {
        outTimeSec = value / 1_000_000;
      }
    } else if (line === 'progress=end') {
      isEnd = true;
    }
  }

  if (outTimeSec === null && !isEnd) {
    return null;
  }
  return { outTimeSec: outTimeSec ?? 0, isEnd };
}

export interface RunFfmpegOptions {
  jobId: string;
  args: string[];
  filterComplexScript?: { content: string; scratchDir: string; fileName?: string };
  onProgress?: (sample: FfmpegProgressSample) => void;
  stallTimeoutMs?: number;
}

export interface RunFfmpegResult {
  exitCode: number;
  stderrTail: string[];
  stalled: boolean;
  cancelled: boolean;
}

export class FfmpegRunner {
  private readonly binaries: BinaryPaths;
  private readonly activeProcesses = new Map<string, { proc: ChildProcess; cancelled: boolean }>();

  constructor(binaries: BinaryPaths) {
    this.binaries = binaries;
  }

  getBinaryPaths(): BinaryPaths {
    return this.binaries;
  }

  async runFfprobeJson<T>(filePath: string, timeoutMs = FFPROBE_TIMEOUT_MS): Promise<T> {
    return new Promise<T>((resolvePromise, rejectPromise) => {
      const args = [
        '-v',
        'error',
        '-print_format',
        'json',
        '-show_format',
        '-show_streams',
        filePath
      ];

      const proc = spawn(this.binaries.ffprobe, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        this.terminateProcess(proc);
      }, timeoutMs);

      proc.stdout.on('data', (d: Buffer) => {
        stdout += d.toString('utf8');
      });
      proc.stderr.on('data', (d: Buffer) => {
        stderr += d.toString('utf8');
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        rejectPromise(err);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (timedOut) {
          rejectPromise(new Error(`ffprobe timed out after ${timeoutMs}ms`));
          return;
        }
        if (code !== 0) {
          rejectPromise(new Error(`ffprobe exited with code ${code}: ${stderr.trim()}`));
          return;
        }
        try {
          resolvePromise(JSON.parse(stdout) as T);
        } catch (parseErr) {
          rejectPromise(parseErr);
        }
      });
    });
  }

  async runFfmpeg(options: RunFfmpegOptions): Promise<RunFfmpegResult> {
    const finalArgs = ['-hide_banner', '-y', '-protocol_whitelist', 'file,pipe'];
    let scriptPath: string | null = null;

    if (options.filterComplexScript) {
      mkdirSync(options.filterComplexScript.scratchDir, { recursive: true });
      scriptPath = join(
        options.filterComplexScript.scratchDir,
        options.filterComplexScript.fileName ?? `filter_${Date.now()}.txt`
      );
      writeFileSync(scriptPath, options.filterComplexScript.content, 'utf8');
    }

    const hasThreadsArg = options.args.includes('-threads');
    finalArgs.push(...options.args);
    if (options.filterComplexScript && scriptPath) {
      // Pass filtergraph via argv (-filter_complex) so it works on FFmpeg 4.x through 9.x+
      // (FFmpeg 8+ removed -filter_complex_script) while keeping a UTF-8 debug copy in scratchDir.
      const outputArg = finalArgs.pop()!;
      finalArgs.push('-filter_complex', options.filterComplexScript.content, outputArg);
    }
    if (!hasThreadsArg) {
      const outputArg = finalArgs.pop()!;
      finalArgs.push('-threads', String(getThreadCap()), outputArg);
    }

    const progressArgs = ['-progress', 'pipe:1', '-nostats', '-loglevel', 'warning'];
    const outputArg = finalArgs.pop()!;
    finalArgs.push(...progressArgs, outputArg);

    return new Promise<RunFfmpegResult>((resolvePromise, rejectPromise) => {
      const proc = spawn(this.binaries.ffmpeg, finalArgs, {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      const entry = { proc, cancelled: false };
      this.activeProcesses.set(options.jobId, entry);

      const stderrLines: string[] = [];
      let stalled = false;
      const stallMs = options.stallTimeoutMs ?? FFMPEG_STALL_TIMEOUT_MS;

      let stallTimer: NodeJS.Timeout | null = null;
      const resetStallTimer = (): void => {
        if (stallTimer) clearTimeout(stallTimer);
        if (stallMs > 0) {
          stallTimer = setTimeout(() => {
            stalled = true;
            this.terminateProcess(proc);
          }, stallMs);
        }
      };
      resetStallTimer();

      proc.stdout.on('data', (chunk: Buffer) => {
        resetStallTimer();
        const sample = parseProgressChunk(chunk.toString('utf8'));
        if (sample && options.onProgress) {
          options.onProgress(sample);
        }
      });

      proc.stderr.on('data', (chunk: Buffer) => {
        const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
        for (const line of lines) {
          stderrLines.push(line);
          if (stderrLines.length > 200) {
            stderrLines.shift();
          }
        }
      });

      proc.on('error', (err) => {
        if (stallTimer) clearTimeout(stallTimer);
        this.activeProcesses.delete(options.jobId);
        rejectPromise(err);
      });

      proc.on('close', (code) => {
        if (stallTimer) clearTimeout(stallTimer);
        this.activeProcesses.delete(options.jobId);
        resolvePromise({
          exitCode: code ?? -1,
          stderrTail: stderrLines,
          stalled,
          cancelled: entry.cancelled
        });
      });
    });
  }

  async extractMonoPeaks(
    filePath: string,
    targetBuckets = 2000,
    timeoutMs = FFPROBE_TIMEOUT_MS
  ): Promise<number[]> {
    return new Promise<number[]>((resolvePromise, rejectPromise) => {
      const args = [
        '-hide_banner',
        '-protocol_whitelist',
        'file,pipe',
        '-i',
        filePath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '8000',
        '-f',
        'f32le',
        'pipe:1'
      ];

      const proc = spawn(this.binaries.ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      const chunks: Buffer[] = [];
      let stderr = '';
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        this.terminateProcess(proc);
      }, timeoutMs);

      proc.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
      proc.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        rejectPromise(err);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        if (timedOut) {
          rejectPromise(new Error(`Peak extraction timed out after ${timeoutMs}ms`));
          return;
        }
        if (code !== 0) {
          rejectPromise(new Error(`Peak extraction failed (${code}): ${stderr.trim()}`));
          return;
        }

        const merged = Buffer.concat(chunks);
        const totalSamples = Math.floor(merged.byteLength / 4);
        if (totalSamples === 0) {
          resolvePromise([0]);
          return;
        }

        const bucketCount = Math.min(targetBuckets, totalSamples);
        const samplesPerBucket = totalSamples / bucketCount;
        const peaks: number[] = new Array<number>(bucketCount).fill(0);

        for (let b = 0; b < bucketCount; b++) {
          const start = Math.floor(b * samplesPerBucket);
          const end = Math.min(totalSamples, Math.floor((b + 1) * samplesPerBucket));
          let maxAbs = 0;
          for (let i = start; i < end; i++) {
            const sample = Math.abs(merged.readFloatLE(i * 4));
            if (sample > maxAbs) maxAbs = sample;
          }
          peaks[b] = Number(Math.min(1, maxAbs).toFixed(4));
        }

        resolvePromise(peaks);
      });
    });
  }

  cancelJob(jobId: string): boolean {
    const entry = this.activeProcesses.get(jobId);
    if (!entry) return false;
    entry.cancelled = true;
    this.terminateProcess(entry.proc);
    return true;
  }

  killAll(): void {
    for (const [jobId, entry] of this.activeProcesses.entries()) {
      entry.cancelled = true;
      this.terminateProcess(entry.proc);
      this.activeProcesses.delete(jobId);
    }
  }

  private terminateProcess(proc: ChildProcess): void {
    if (proc.killed || proc.exitCode !== null) return;

    if (process.platform === 'win32') {
      try {
        proc.stdin?.write('q\n');
      } catch {
        // Ignore broken stdin pipe
      }
      const pid = proc.pid;
      setTimeout(() => {
        if (proc.exitCode === null && pid) {
          spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
        }
      }, 3000).unref();
    } else {
      proc.kill('SIGTERM');
      setTimeout(() => {
        if (proc.exitCode === null) {
          proc.kill('SIGKILL');
        }
      }, 3000).unref();
    }
  }
}

export async function removeDirectoryWithRetry(dirPath: string, retries = 4): Promise<void> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      rmSync(dirPath, { recursive: true, force: true });
      return;
    } catch {
      if (attempt === retries) return;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
}
