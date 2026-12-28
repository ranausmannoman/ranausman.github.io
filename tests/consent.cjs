'use strict';
const assert = require('node:assert/strict');
const { run, origin, tab } = require('./browser.cjs');

// Check the actual keyboard path and rendered hit targets. The measurements
// are CSS pixels, including the small area left after high browser zoom.
async function focused(p, selector) {
  const result = await p.locator(selector).evaluate(el => {
    const box = el.getBoundingClientRect();
    return {
      focused: el === document.activeElement,
      visible: [.1, .5, .9].every(y =>
        el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + y * box.height)))
    };
  });
  assert.deepEqual(result, {focused: true, visible: true}, selector + ' at ' + JSON.stringify(p.viewportSize()));
}

async function consent(page, width, height) {
  const p = await page(width, height);
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('ru-x1-analytics-v1'))?.allow);
  const key = async k => {
    await p.keyboard.press(k);
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const panel = p.locator('#analytics-choice');
  const settings = '.analytics-settings';
  const decline = '#analytics-choice button[value=no]';
  const allow = '#analytics-choice button[value=yes]';
  const outbound = [];
  p.on('request', r => { if (!r.url().startsWith(origin + '/')) outbound.push(r.url()); });
  await p.goto(origin);
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await stored(), undefined);
  assert(await panel.isVisible());
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await key(tab);
  await focused(p, '.skip[href="#main"]');
  await key(tab);
  await focused(p, '.analytics-jump');
  await key('Enter');
  assert(await panel.evaluate(el => el === document.activeElement));
  await key(tab);
  await focused(p, '#analytics-choice a');
  await key(tab);
  await focused(p, decline);
  await key(tab);
  await focused(p, allow);
  await key('Escape');
  assert(await panel.isHidden());
  await focused(p, settings);
  assert.equal(await stored(), undefined);
  for (const value of [false, true, false]) {
    await key('Enter');
    await focused(p, decline);
    if (value) {
      await key(tab);
      await focused(p, allow);
    }
    await key('Space');
    assert(await panel.isHidden());
    assert(await p.locator('.analytics-jump').isHidden());
    await focused(p, settings);
    assert.equal(await stored(), value);
    assert.equal(await p.evaluate(() => document.cookie), '');
    assert.equal(await p.locator('script[src*="googletagmanager"]').count(), 0);
  }
  await p.reload();
  assert(await panel.isHidden());
  assert.equal(await stored(), false);
  assert.deepEqual(outbound, []);
  console.log('choices, Escape, return focus, consent persistence and no remote requests', width, height);
  await p.close();
}

run(async page => {
  for (const [width, height] of [[168,75],[169,73],[512,219],[320,700],[640,360],[390,844],[1440,900]]) {
    await consent(page, width, height);
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
