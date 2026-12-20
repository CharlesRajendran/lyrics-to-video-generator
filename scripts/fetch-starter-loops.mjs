#!/usr/bin/env node
/**
 * Downloads 10 real royalty-free short stock video clips from Pixabay,
 * optimizes them into crisp 8-second 1080p silent H.264 MP4 loops under
 * resources/starter-loops/, and updates resources/licenses/THIRD-PARTY-NOTICES.md.
 *
 * Usage:
 *   PIXABAY_API_KEY=your_key node scripts/fetch-starter-loops.mjs
 */
import { spawnSync } from 'node:child_process';
import { createWriteStream, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const API_KEY = process.env.PIXABAY_API_KEY?.trim();
if (!API_KEY) {
  console.error('Error: PIXABAY_API_KEY environment variable is required.');
  process.exit(1);
}

const TARGET_CLIPS = [
  { id: 'calm-asmr', label: 'Calm & ASMR', query: 'calm forest sunlight' },
  { id: 'night-drive', label: 'Night Drive', query: 'night road driving' },
  { id: 'rain-cozy', label: 'Cozy Rain', query: 'rain window drops' },
  { id: 'nature-drone', label: 'Nature Drone', query: 'forest aerial drone' },
  { id: 'ocean-ambient', label: 'Ocean Waves', query: 'ocean waves beach' },
  { id: 'fireplace-warm', label: 'Warm Fireplace', query: 'fireplace fire flames' },
  { id: 'drifting-clouds', label: 'Drifting Clouds', query: 'clouds sky sunset' },
  { id: 'forest-waterfall', label: 'Forest Waterfall', query: 'waterfall forest river' },
  { id: 'starry-night', label: 'Starry Night', query: 'stars night sky' },
  { id: 'cozy-coffee', label: 'Cozy Coffee', query: 'coffee cup steam' }
];

const rootDir = resolve(process.cwd());
const outDir = join(rootDir, 'resources', 'starter-loops');
const workDir = join(tmpdir(), `starter-loops-${Date.now()}`);
mkdirSync(outDir, { recursive: true });
mkdirSync(workDir, { recursive: true });

function pickVideoVariant(videos) {
  const candidates = [videos?.medium, videos?.large, videos?.small].filter(
    (v) => v && typeof v.url === 'string' && v.url.length > 0
  );
  // Prefer horizontal 720p-1080p stream so downloads are fast and sharp
  const hd = candidates.find((v) => v.width >= 1280 && v.width >= v.height);
  return hd ?? candidates[0] ?? null;
}

async function searchPixabay(query) {
  const url = new URL('https://pixabay.com/api/videos/');
  url.searchParams.set('key', API_KEY);
  url.searchParams.set('q', query);
  url.searchParams.set('per_page', '10');
  url.searchParams.set('safesearch', 'true');

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Pixabay API HTTP ${res.status} for "${query}"`);
  }
  const data = await res.json();
  return Array.isArray(data.hits) ? data.hits : [];
}

async function downloadFile(url, destPath) {
  const res = await fetch(url);
  if (!res.ok || !res.body) {
    throw new Error(`Download failed (${res.status}) for ${url}`);
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(destPath));
}

function optimizeClip(inputPath, outputPath) {
  // Trim to 7 seconds, 1920x1080@30fps, silent, H.264 CRF 25 (~1.5-2.5 MB each)
  const args = [
    '-y',
    '-i',
    inputPath,
    '-t',
    '7',
    '-an',
    '-vf',
    'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,format=yuv420p',
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-crf',
    '25',
    '-preset',
    'medium',
    '-movflags',
    '+faststart',
    outputPath
  ];
  const proc = spawnSync('ffmpeg', args, { stdio: 'pipe', encoding: 'utf8' });
  if (proc.status !== 0) {
    throw new Error(`ffmpeg failed for ${outputPath}: ${proc.stderr.slice(-400)}`);
  }
}

async function main() {
  const usedIds = new Set();
  const manifest = [];

  for (const spec of TARGET_CLIPS) {
    console.log(`Fetching "${spec.label}" (${spec.query})...`);
    const hits = await searchPixabay(spec.query);
    const chosen = hits.find((h) => {
      if (usedIds.has(h.id)) return false;
      const variant = pickVideoVariant(h.videos);
      return variant && variant.width >= variant.height && h.duration >= 6;
    }) ?? hits.find((h) => !usedIds.has(h.id) && pickVideoVariant(h.videos));

    if (!chosen) {
      throw new Error(`No suitable Pixabay video found for "${spec.query}"`);
    }

    const variant = pickVideoVariant(chosen.videos);
    usedIds.add(chosen.id);

    const rawPath = join(workDir, `${spec.id}-raw.mp4`);
    const outPath = join(outDir, `${spec.id}.mp4`);
    await downloadFile(variant.url, rawPath);
    optimizeClip(rawPath, outPath);

    const sizeBytes = statSync(outPath).size;
    manifest.push({
      id: spec.id,
      label: spec.label,
      pixabayId: chosen.id,
      user: chosen.user,
      pageUrl: chosen.pageURL,
      sizeBytes
    });
    console.log(
      `  ✓ ${spec.id}.mp4 (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB) — Pixabay #${chosen.id} by ${chosen.user}`
    );
  }

  const totalMB =
    manifest.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024);
  console.log(`\nDone! 10 clips saved to resources/starter-loops/ (${totalMB.toFixed(2)} MB total).`);

  const noticeLines = [
    '# Third-Party Licenses & Notices',
    '',
    'This application bundles or depends on the following open-source software and media assets:',
    '',
    '## FFmpeg & FFprobe (LGPL v2.1+)',
    '- Release builds bundle FFmpeg and FFprobe compiled strictly under LGPL v2.1+ (without `--enable-gpl`, `--enable-nonfree`, `--enable-version3`, `libx264`, or `libx265`).',
    '- Exact build configuration and LGPL source offer are written to `resources/licenses/FFMPEG-LGPL.txt` by `npm run fetch:ffmpeg`.',
    '- Upstream source: https://ffmpeg.org/download.html',
    '',
    '## Core Runtime Libraries',
    '- **Electron** — MIT License (https://github.com/electron/electron)',
    '- **React & React DOM** — MIT License (https://github.com/facebook/react)',
    '- **wavesurfer.js** — BSD-3-Clause License (https://github.com/katspaugh/wavesurfer.js)',
    '- **zustand** — MIT License (https://github.com/pmndrs/zustand)',
    '- **zundo** — MIT License (https://github.com/charkour/zundo)',
    '- **zod** — MIT License (https://github.com/colinhacks/zod)',
    '- **electron-log** — MIT License (https://github.com/megahertz/electron-log)',
    '- **electron-store** — MIT License (https://github.com/sindresorhus/electron-store)',
    '',
    '## Bundled Starter Video Loops (Pixabay Content License)',
    'All ten bundled starter loops under `resources/starter-loops/` are royalty-free stock videos from Pixabay (https://pixabay.com/service/license-summary/):',
    ...manifest.map(
      (m) => `- \`${m.id}.mp4\` (${m.label}) — Pixabay #${m.pixabayId} by ${m.user} (${m.pageUrl})`
    ),
    ''
  ];

  writeFileSync(
    join(rootDir, 'resources', 'licenses', 'THIRD-PARTY-NOTICES.md'),
    noticeLines.join('\n'),
    'utf8'
  );
  rmSync(workDir, { recursive: true, force: true });
}

main().catch((err) => {
  rmSync(workDir, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
