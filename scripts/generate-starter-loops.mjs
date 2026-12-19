#!/usr/bin/env node
/**
 * Generates 6 calm, procedural 8-second 1080p 30fps yuv420p H.264 starter loops
 * dedicated as CC0 under resources/starter-loops/ (<= 60 MB combined).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
const outDir = join(resolve(process.cwd()), 'resources', 'starter-loops');
mkdirSync(outDir, { recursive: true });

const LOOPS = [
  {
    file: 'calm-asmr.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x0d1b2a:c1=0x1b263b:c2=0x415a77:c3=0x1b263b:speed=0.015,format=yuv420p"
  },
  {
    file: 'night-drive.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x0a0e1a:c1=0x1e293b:c2=0x312e81:c3=0x0f172a:speed=0.025,format=yuv420p"
  },
  {
    file: 'rain-cozy.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x13202b:c1=0x243b4a:c2=0x334e58:c3=0x13202b:speed=0.018,format=yuv420p"
  },
  {
    file: 'nature-drone.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x0f291e:c1=0x1b4332:c2=0x2d6a4f:c3=0x0f291e:speed=0.016,format=yuv420p"
  },
  {
    file: 'ocean-ambient.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x072536:c1=0x0b4f6c:c2=0x145da0:c3=0x072536:speed=0.02,format=yuv420p"
  },
  {
    file: 'fireplace-warm.mp4',
    filter:
      "gradients=s=1920x1080:r=30:d=8:c0=0x260c07:c1=0x5c1d0c:c2=0x9a3412:c3=0x260c07:speed=0.022,format=yuv420p"
  }
];

const encoder = process.platform === 'darwin' ? 'h264_videotoolbox' : 'libopenh264';
let totalBytes = 0;

for (const loop of LOOPS) {
  const outPath = join(outDir, loop.file);
  execFileSync(
    ffmpeg,
    [
      '-hide_banner',
      '-y',
      '-f',
      'lavfi',
      '-i',
      loop.filter,
      '-an',
      '-c:v',
      encoder,
      '-pix_fmt',
      'yuv420p',
      '-b:v',
      '4000k',
      '-movflags',
      '+faststart',
      outPath
    ],
    { stdio: 'inherit' }
  );
  const size = statSync(outPath).size;
  totalBytes += size;
  console.log(`Generated ${loop.file}: ${(size / (1024 * 1024)).toFixed(2)} MB`);
}

console.log(`Total starter loops size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
