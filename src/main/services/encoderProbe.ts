import { spawn } from 'node:child_process';
import type { EncoderCapability, ExportPresetId } from '../../shared/types/models';
import { EXPORT_PRESETS } from '../../shared/constants/presets';
import type { FfmpegRunner } from './ffmpegRunner';

export interface EncoderProfile {
  capability: EncoderCapability;
  preInputArgs: string[];
  videoFilterPrefix?: string;
  codecArgs: (videoBitrateKbps: number, maxrateKbps: number, bufsizeKbps: number) => string[];
}

export function getCandidateEncoders(platform: NodeJS.Platform = process.platform): EncoderProfile[] {
  const candidates: EncoderProfile[] = [];

  if (platform === 'darwin') {
    candidates.push({
      capability: { encoder: 'h264_videotoolbox', isHardware: true, requiresQuickTimeNotice: false },
      preInputArgs: [],
      codecArgs: (b, max, buf) => [
        '-c:v',
        'h264_videotoolbox',
        '-pix_fmt',
        'yuv420p',
        '-bf',
        '0',
        '-b:v',
        `${b}k`,
        '-maxrate',
        `${max}k`,
        '-bufsize',
        `${buf}k`
      ]
    });
  } else if (platform === 'win32') {
    for (const enc of ['h264_mf', 'h264_nvenc', 'h264_qsv', 'h264_amf']) {
      candidates.push({
        capability: { encoder: enc, isHardware: true, requiresQuickTimeNotice: false },
        preInputArgs: [],
        codecArgs: (b, max, buf) => [
          '-c:v',
          enc,
          '-pix_fmt',
          'yuv420p',
          '-bf',
          '0',
          '-b:v',
          `${b}k`,
          '-maxrate',
          `${max}k`,
          '-bufsize',
          `${buf}k`
        ]
      });
    }
  } else {
    candidates.push(
      {
        capability: { encoder: 'h264_vaapi', isHardware: true, requiresQuickTimeNotice: false },
        preInputArgs: ['-vaapi_device', process.env.VAAPI_DEVICE || '/dev/dri/renderD128'],
        videoFilterPrefix: 'format=nv12,hwupload',
        codecArgs: (b, max, buf) => [
          '-c:v',
          'h264_vaapi',
          '-bf',
          '0',
          '-b:v',
          `${b}k`,
          '-maxrate',
          `${max}k`,
          '-bufsize',
          `${buf}k`
        ]
      },
      {
        capability: { encoder: 'h264_nvenc', isHardware: true, requiresQuickTimeNotice: false },
        preInputArgs: [],
        codecArgs: (b, max, buf) => [
          '-c:v',
          'h264_nvenc',
          '-pix_fmt',
          'yuv420p',
          '-bf',
          '0',
          '-b:v',
          `${b}k`,
          '-maxrate',
          `${max}k`,
          '-bufsize',
          `${buf}k`
        ]
      }
    );
  }

  // Software Fallback 1: Cisco libopenh264 (universal H.264 MP4)
  candidates.push({
    capability: { encoder: 'libopenh264', isHardware: false, requiresQuickTimeNotice: false },
    preInputArgs: [],
    codecArgs: (b, max, buf) => [
      '-c:v',
      'libopenh264',
      '-pix_fmt',
      'yuv420p',
      '-b:v',
      `${b}k`,
      '-maxrate',
      `${max}k`,
      '-bufsize',
      `${buf}k`
    ]
  });

  // Offline Software Last Resort: LGPL libvpx-vp9 fast realtime profile
  candidates.push({
    capability: { encoder: 'libvpx-vp9', isHardware: false, requiresQuickTimeNotice: true },
    preInputArgs: [],
    codecArgs: (b, max, buf) => [
      '-c:v',
      'libvpx-vp9',
      '-deadline',
      'realtime',
      '-cpu-used',
      '6',
      '-row-mt',
      '1',
      '-pix_fmt',
      'yuv420p',
      '-b:v',
      `${b}k`,
      '-maxrate',
      `${max}k`,
      '-bufsize',
      `${buf}k`
    ]
  });

  return candidates;
}

export class EncoderProbeService {
  private readonly cache = new Map<ExportPresetId, EncoderProfile[]>();

  constructor(private readonly runner: FfmpegRunner) {}

  async getWorkingEncoders(presetId: ExportPresetId): Promise<EncoderProfile[]> {
    const cached = this.cache.get(presetId);
    if (cached && cached.length > 0) {
      return cached;
    }

    const preset = EXPORT_PRESETS[presetId];
    const candidates = getCandidateEncoders();
    const working: EncoderProfile[] = [];

    for (const candidate of candidates) {
      const ok = await this.probeEncoder(candidate, preset.width, preset.height, preset.videoBitrateKbps, preset.maxrateKbps, preset.bufsizeKbps);
      if (ok) {
        working.push(candidate);
      }
    }

    if (working.length > 0) {
      this.cache.set(presetId, working);
    }
    return working;
  }

  private probeEncoder(
    profile: EncoderProfile,
    width: number,
    height: number,
    videoBitrateKbps: number,
    maxrateKbps: number,
    bufsizeKbps: number,
    timeoutMs = 5000
  ): Promise<boolean> {
    return new Promise<boolean>((resolvePromise) => {
      const args = [
        '-hide_banner',
        '-v',
        'error',
        ...profile.preInputArgs,
        '-f',
        'lavfi',
        '-i',
        `color=c=black:s=${width}x${height}:r=30:d=0.1`,
        ...(profile.videoFilterPrefix ? ['-vf', profile.videoFilterPrefix] : []),
        '-frames:v',
        '1',
        ...profile.codecArgs(videoBitrateKbps, maxrateKbps, bufsizeKbps),
        '-f',
        'null',
        '-'
      ];

      const proc = spawn(this.runner.getBinaryPaths().ffmpeg, args, {
        stdio: ['ignore', 'ignore', 'ignore']
      });
      const timer = setTimeout(() => {
        proc.kill('SIGKILL');
        resolvePromise(false);
      }, timeoutMs);

      proc.on('error', () => {
        clearTimeout(timer);
        resolvePromise(false);
      });
      proc.on('close', (code) => {
        clearTimeout(timer);
        resolvePromise(code === 0);
      });
    });
  }
}
