import { _electron as electron, expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('launches Electron app, switches locale to Tamil and Swedish, and renders dropzone', async () => {
  const app = await electron.launch({
    args: [resolve(__dirname, '../../out/main/index.js')]
  });

  try {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: 'Audio-to-Video Creator' })).toBeVisible();
    await expect(page.getByText('Drop your audio file here')).toBeVisible();

    // Switch to Tamil locale
    await page.locator('select').selectOption('ta');
    await expect(page.getByRole('heading', { name: 'ஆடியோ-வீடியோ உருவாக்கி' })).toBeVisible();

    // Switch to Swedish locale
    await page.locator('select').selectOption('sv');
    await expect(page.getByRole('heading', { name: 'Ljud-till-Video Skapare' })).toBeVisible();

    // Switch back to English
    await page.locator('select').selectOption('en');
    await expect(page.getByRole('heading', { name: 'Audio-to-Video Creator' })).toBeVisible();
  } finally {
    await app.close();
  }
});
