#!/usr/bin/env node
/**
 * electron-builder afterAllArtifactBuild hook and standalone CLI verifier.
 * Enforces the < 250 MB base installer limit and presence of FFMPEG-LGPL.txt.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const MAX_INSTALLER_BYTES = 250 * 1024 * 1024; // 250 MiB (~262 MB)

export default async function checkInstallerSize(buildResult) {
  const rootDir = resolve(process.cwd());
  const licenseNoticePath = join(rootDir, 'resources', 'licenses', 'FFMPEG-LGPL.txt');
  if (!existsSync(licenseNoticePath)) {
    throw new Error(`Missing required LGPL notice: ${licenseNoticePath}`);
  }

  const artifactPaths =
    buildResult?.artifactPaths ??
    (existsSync(join(rootDir, 'dist'))
      ? readdirSync(join(rootDir, 'dist'))
          .filter((name) => /\.(dmg|exe|AppImage)$/i.test(name))
          .map((name) => join(rootDir, 'dist', name))
      : []);

  for (const artifactPath of artifactPaths) {
    if (!existsSync(artifactPath)) continue;
    const size = statSync(artifactPath).size;
    if (size > MAX_INSTALLER_BYTES) {
      throw new Error(
        `Installer ${artifactPath} is ${(size / (1024 * 1024)).toFixed(1)} MiB, exceeding the 250 MiB base installer cap.`
      );
    }
  }

  return [];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  checkInstallerSize(null)
    .then(() => console.log('Installer size & LGPL notice check passed.'))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
