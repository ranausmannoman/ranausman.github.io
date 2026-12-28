'use strict';
const assert = require('node:assert/strict');
const { run, origin, tab, delay } = require('./browser.cjs');
const active = (p, selector) => p.evaluate(s => document.activeElement.matches(s), selector);

async function board(page, errors, mode, width) {
  const p = await page(width, 844, { javaScriptEnabled: mode !== 'nojs' });
  const mobile = width <= 844;
  const initialized = ['normal', 'late', 'nohead'].includes(mode);
  let injected = false;
  if (mode === 'nohead') await p.route('**/finish.js*', r => r.abort());
  if (mode !== 'nojs' && !['normal','nohead'].includes(mode)) {
    await p.route('**/site.js*', async r => {
      injected = true;
      if (mode === 'blocked') return r.abort('blockedbyclient');
      if (mode === '404') return r.fulfill({ status: 404, body: '' });
      if (mode === 'throw') return r.fulfill({
        contentType: 'text/javascript', body: 'throw new Error("forced initializer failure")'
      });
      await delay(1800);
      return r.continue();
    });
  }
  const trigger = p.locator('.board-trigger');
  const map = p.locator('#map');
  const links = p.locator('.work-row');
  const before = mode === 'late';
  await p.goto(origin, {waitUntil: before ? 'commit' : 'load'});
  await links.last().waitFor({state:'attached'});
  if (before) await p.waitForFunction(() => document.fonts.check('16px ' + getComputedStyle(document.body).fontFamily));
  else await p.evaluate(() => document.fonts.ready);
  assert.equal(await trigger.isVisible(), mobile);
  assert.equal(await map.isVisible(), !mobile);
  const position = () => p.locator('#work').evaluate(e => e.offsetTop);
  const y = await position();
  await p.locator('.byline a').focus();
  await p.keyboard.press(tab);
  if (mobile) {
    assert(await active(p, '.board-trigger'));
    await p.keyboard.press('Enter');
    assert(await map.isVisible());
    if (before) {
      // A late initializer must not close a disclosure that the reader already opened.
      assert.equal(await p.evaluate(() => document.readyState), 'interactive');
      await p.waitForLoadState('load');
      assert(await map.isVisible());
    }
  }
  if (before && !mobile) await p.waitForLoadState('load');
  if (mode === 'throw') assert.match(errors.pop() || '', /forced initializer failure/);
  if ((!initialized && mode !== 'nojs') || before) assert(injected);
  const finish = await p.locator('html').getAttribute('data-finish');
  assert.equal(finish, ['nojs', 'nohead'].includes(mode) ? null : 'dark');
  const parts = await map.locator('[data-part]').count();
  assert.equal(parts, 12);
  for (let i = 0; i < parts; i++) {
    if (i || mobile) await p.keyboard.press(tab);
    assert(await active(p, '#map [data-part]'), mode + ' board key ' + i);
  }
  if (mobile) {
    if (initialized) await p.keyboard.press('Escape');
    else {
      for (let i = 0; i < parts; i++) await p.keyboard.press('Shift+' + tab);
      assert(await active(p, '.board-trigger'));
      await p.keyboard.press('Space');
    }
    assert(await active(p, '.board-trigger'));
    assert(!(await map.isVisible()));
    assert(Math.abs(y - await position()) <= 1, 'Board did not return to its original height');
  }
  assert.equal(await links.count(), 5);
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press(tab);
    assert(await links.nth(i).evaluate(a => document.activeElement === a && a.href.includes('/case-studies/')));
  }
  console.log('board', mode, width, '12 board links, 5 cases, work y', y, await position());
  await p.close();
}

async function publisher(page, width, height, mode) {
  const p = await page(width, height, { javaScriptEnabled: mode !== 'nojs' });
  if (mode === 'keyboard') {
    await p.goto(origin + '/blog/2026-12-28/byd-gods-eye-c-city-driving.html');
    const link = p.getByRole('link', { name: 'Published by Rana Usman' });
    for (let i = 0; i < 25; i++) {
      await p.keyboard.press(tab);
      if (await link.evaluate(a => document.activeElement === a)) break;
    }
    assert(await link.evaluate(a => document.activeElement === a));
    await Promise.all([p.waitForURL('**/blog/#editorial'), p.keyboard.press('Enter')]);
  } else await p.goto(origin + '/blog/#editorial');
  await p.waitForLoadState('load');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(200);
  assert(await active(p, 'h2#editorial:target'));
  const box = await p.evaluate(() => {
    const h = document.activeElement.getBoundingClientRect();
    const mast = document.querySelector('.mast').getBoundingClientRect();
    const bar = document.querySelector('.analytics-panel:not([hidden])')?.getBoundingClientRect();
    return [h.top, h.bottom, Math.max(0,mast.bottom), bar?.top ?? innerHeight];
  });
  assert(box[0] >= box[2] - 1 && box[1] <= box[3] + 1, JSON.stringify(box));
  await p.keyboard.press(tab);
  assert(await active(p, '.editorial a[href="/#experience"]'));
  console.log('publisher', mode, width, 'visible heading and next link');
  await p.close();
}

run(async (page, errors) => {
  for (const mode of ['normal', 'late', 'blocked', '404', 'throw', 'nohead', 'nojs']) {
    for (const width of [390, 1440]) await board(page, errors, mode, width);
  }
  for (const [w, h] of [[168,75],[512,219],[390,844],[640,360],[1440,900]]) {
    for (const mode of ['direct', 'keyboard', 'nojs']) await publisher(page, w, h, mode);
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
