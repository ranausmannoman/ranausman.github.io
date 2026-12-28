// Shared, local-only browser harness. No downloads of browsers or packages.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const engine = process.env.ENGINE || 'chromium';
const origin = new URL(process.env.PREVIEW_URL || 'http://127.0.0.1:4188').origin;
assert.match(origin, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function run(suite) {
  const browser = await pw[engine].launch({ executablePath: process.env.BROWSER_BIN || undefined });
  const errors = [];
  async function page(width = 390, height = 844, options = {}) {
    const p = await browser.newPage({
      viewport: { width, height }, locale: 'en-US', reducedMotion: 'reduce',
      serviceWorkers: 'block', ...options
    });
    p.setDefaultTimeout(7000);
    p.on('pageerror', e => errors.push(e.message));
    await p.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    return p;
  }
  try {
    console.log(engine, browser.version());
    await suite(page, errors);
    assert.deepEqual(errors, [], 'Uncaught page exceptions');
  } finally {
    await browser.close();
  }
}

async function download(p, button, name) {
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator(button).click()]);
  assert.equal(file.suggestedFilename(), name);
  assert.equal(await file.failure(), null);
  return fs.readFileSync(await file.path(), 'utf8');
}

module.exports = { run, origin, tab, delay, download };
