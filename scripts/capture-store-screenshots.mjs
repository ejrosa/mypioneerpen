// Captures store screenshots from the built app (vite preview).
// The letter API is mocked so no Anthropic key is required.
//
//   npm run build && npm run preview -- --host 127.0.0.1 --port 4173
//   node scripts/capture-store-screenshots.mjs
//
// Requires Playwright's Chromium: npx playwright install chromium

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.SCREENSHOT_BASE || 'http://127.0.0.1:4173';
const OUT_IOS = 'store-assets/app-store/screenshots';
const OUT_PLAY = 'store-assets/play/screenshots';

const SAMPLE = {
  variants: [
    `Warm\nHello Rosa,\n\nI heard you just moved onto our street, and I wanted to welcome you. A new block can feel quiet at first. I live nearby, and I would be glad to say hello if we cross paths.\n\nA verse I come back to is Isaiah 41:10: "Do not be afraid, for I am with you." It reminds me that a new start does not have to be faced alone. I hope your first weeks here are gentle.`,
    `Brief\nHello Rosa,\n\nWelcome to the neighborhood. I live nearby and wanted to say hello. Isaiah 41:10 has stayed with me when a place still feels new: "Do not be afraid, for I am with you." I hope you feel at home soon.`,
    `Thoughtful\nHello Rosa,\n\nMoving can leave a person between the life they left and the one they have not met yet. I wanted to welcome you without asking anything of you.\n\nI have been thinking about Isaiah 41:10, "Do not be afraid, for I am with you." If a short conversation would ever be welcome, I am nearby. Either way, I am glad you are here.`
  ]
};

async function prepare(page) {
  await page.route('**/api/generate-letter', (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(SAMPLE)
    });
  });
  await page.route('**/api/current-topics', (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ topics: [], date: '2026-12-17' })
    });
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('heading', { name: 'What kind of letter?' }).waitFor();
}

async function shoot(page, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage: false });
  console.log('wrote', file);
}

async function capture(browser, { width, height, scale, prefix, dir }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    colorScheme: 'light',
    locale: 'en-US'
  });
  const page = await context.newPage();
  await prepare(page);
  await shoot(page, path.join(dir, `${prefix}-write.png`));

  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByPlaceholder('e.g. Rosa').fill('Rosa');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('textarea').first().fill('New to the neighborhood');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Write the drafts' }).click();
  await page.getByRole('heading', { name: 'Your drafts' }).waitFor();
  await page.getByRole('button', { name: 'Report this draft' }).waitFor();
  await shoot(page, path.join(dir, `${prefix}-drafts.png`));

  await page.getByRole('button', { name: 'Ideas' }).click();
  await page.getByRole('heading', { name: 'Suggest a feature' }).waitFor();
  await shoot(page, path.join(dir, `${prefix}-ideas.png`));
  await context.close();
}

const browser = await chromium.launch();
await capture(browser, {
  width: 440,
  height: 956,
  scale: 3,
  prefix: 'iphone-6.9',
  dir: OUT_IOS
});
await capture(browser, {
  width: 1032,
  height: 1376,
  scale: 2,
  prefix: 'ipad-13',
  dir: OUT_IOS
});
await capture(browser, {
  width: 360,
  height: 640,
  scale: 3,
  prefix: 'phone',
  dir: OUT_PLAY
});
await browser.close();
