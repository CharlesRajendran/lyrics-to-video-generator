#!/usr/bin/env node
/**
 * Fetches or verifies LGPL-only FFmpeg & FFprobe sidecar binaries.
 * Directory layout is standardized to: resources/ffmpeg/{mac,win,linux}-{arm64,x64}/
 * matching electron-builder's ${os}-${arch} template.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PLATFORM_MAP = {
  darwin: 'mac',
  win32: 'win',
  linux: 'linux'
};

const FORBIDDEN_FLAGS = [
  '--enable-gpl',
  '--enable-nonfree',
  '--enable-version3',
  'libx264',
  'libx265'
];

/**
 * Pinned upstream LGPL-only release manifest.
 * - win-x64 & linux-x64: BtbN FFmpeg-Builds LGPL static builds.
 * - mac-arm64 & mac-x64: Project GitHub Actions CI LGPL builds published to GitHub Releases.
 */
export const FFMPEG_MANIFEST = {
  'win-x64': {
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n7.1-latest-win64-lgpl-7.1.zip',
    sha256: 'PIN_AT_RELEASE_TIME'
  },
  'linux-x64': {
    url: 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n7.1-latest-linux64-lgpl-7.1.tar.xz',
    sha256: 'PIN_AT_RELEASE_TIME'
  },
  'mac-arm64': {
    url: 'https://github.com/charlesrajendran/lyrics-to-video-generator/releases/download/ffmpeg-lgpl-7.1/ffmpeg-lgpl-7.1-mac-arm64.tar.gz',
    sha256: 'PIN_AT_RELEASE_TIME'
  },
  'mac-x64': {
    url: 'https://github.com/charlesrajendran/lyrics-to-video-generator/releases/download/ffmpeg-lgpl-7.1/ffmpeg-lgpl-7.1-mac-x64.tar.gz',
    sha256: 'PIN_AT_RELEASE_TIME'
  }
};

export function resolveTargetKey(platform = process.platform, arch = process.arch) {
  const osName = PLATFORM_MAP[platform];
  if (!osName) {
    throw new Error(`Unsupported platform: ${platform}`);
  }
  return `${osName}-${arch}`;
}

export function verifyLgplBuildConf(ffmpegBinaryPath) {
  const output = execFileSync(ffmpegBinaryPath, ['-hide_banner', '-buildconf'], {
    encoding: 'utf8'
  });
  const violations = FORBIDDEN_FLAGS.filter((flag) => output.includes(flag));
  if (violations.length > 0) {
    throw new Error(
      `FFmpeg binary at ${ffmpegBinaryPath} failed LGPL check. Forbidden flags/libs detected: ${violations.join(', ')}`
    );
  }
  return output;
}

export function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function writeLicenseNotice(rootDir, targetKey, buildConf) {
  const licensesDir = join(rootDir, 'resources', 'licenses');
  mkdirSync(licensesDir, { recursive: true });
  const notice = [
    'FFmpeg & FFprobe LGPL v2.1+ Compliance Notice',
    '===========================================',
    `Target: ${targetKey}`,
    'This application bundles FFmpeg and FFprobe compiled strictly under LGPL v2.1+ (without --enable-gpl, --enable-nonfree, --enable-version3, libx264, or libx265).',
    'FFmpeg source code and build scripts are available from https://ffmpeg.org/download.html and this repository.',
    '',
    'Captured `ffmpeg -buildconf`:',
    buildConf.trim(),
    ''
  ].join('\n');
  writeFileSync(join(licensesDir, 'FFMPEG-LGPL.txt'), notice, 'utf8');
}

function main() {
  const rootDir = resolve(process.cwd());
  const targetKey = resolveTargetKey();
  const exeSuffix = process.platform === 'win32' ? '.exe' : '';
  const targetDir = join(rootDir, 'resources', 'ffmpeg', targetKey);
  const ffmpegPath = join(targetDir, `ffmpeg${exeSuffix}`);
  const ffprobePath = join(targetDir, `ffprobe${exeSuffix}`);

  if (existsSync(ffmpegPath) && existsSync(ffprobePath)) {
    const buildConf = verifyLgplBuildConf(ffmpegPath);
    writeLicenseNotice(rootDir, targetKey, buildConf);
    console.log(`Verified LGPL-only FFmpeg binaries in ${targetDir}`);
    return;
  }

  const entry = FFMPEG_MANIFEST[targetKey];
  if (!entry) {
    throw new Error(`No FFmpeg manifest entry for target: ${targetKey}`);
  }

  console.error(
    `LGPL FFmpeg binaries not found at ${targetDir}.\n` +
      `Expected upstream archive for ${targetKey}: ${entry.url}\n` +
      `Place verified LGPL ffmpeg${exeSuffix} and ffprobe${exeSuffix} binaries into ${targetDir} and re-run npm run fetch:ffmpeg.`
  );
  process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
