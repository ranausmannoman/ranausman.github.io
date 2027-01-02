'use strict';
const assert = require('node:assert/strict');
const { run, origin, tab } = require('./browser.cjs');

const pages = [
  '/', '/blog/', '/blog/2026-12-28/byd-gods-eye-c-city-driving.html',
  '/blog/topics/robotics/', '/blog/technical-solution-architect.html',
  '/case-studies/openvitals.html', '/notes/dashboard-migration.html',
  '/cyber-news/', '/toolkit/', '/toolkit/diagrams/', '/toolkit/interview/', '/404.html',
  '/services/', '/services/aws-migration/', '/resources/', '/blog/ai-integration-evaluation.html',
  '/skills/', '/skills/seo-marketing/'
];
const destinations = ['/toolkit/', '/cyber-news/'];

async function check(p, url, width, height, scale, expanded) {
  await p.setViewportSize({width, height});
  await p.goto(origin + url);
  await p.evaluate(async scale => {
    document.documentElement.style.fontSize = scale + '%';
    await document.fonts.ready;
  }, scale);
  const state = await p.evaluate(() => {
    const header = document.querySelector('.mast-inner');
    const main = document.querySelector('.head-links');
    const chapter = document.querySelector('.navigator nav');
    const hrefs = element => [...element.querySelectorAll('a')].map(a => a.pathname);
    const visible = [...header.children].filter(el => el.offsetWidth).map(el => el.getBoundingClientRect());
    return {
      row: hrefs(main), menu: hrefs(chapter), expanded: !!main.offsetWidth,
      fits: header.scrollWidth <= header.clientWidth + 1 &&
        visible.every((r,i) => !i || r.left >= visible[i-1].right - 1)
    };
  });
  const label = [url, width, height, scale].join(' ');
  assert.equal(state.expanded, expanded, label);
  assert(state.fits, label + ' header overflow');
  for (const dest of ['/services/', '/resources/']) {
    assert.equal(state.menu.filter(a => a === dest).length, 1, label + ' ' + dest);
  }
  for (const group of [state.row, state.menu]) {
    for (const dest of destinations) assert.equal(group.filter(a => a === dest).length, 1, label);
    assert.equal(group.indexOf(destinations[0]) + 1, group.indexOf(destinations[1]), label);
  }
  if (expanded) {
    await p.locator('.head-links a[href="/blog/"]').focus();
    for (const path of destinations) {
      await p.keyboard.press(tab);
      assert(await p.locator('.head-links a[href="'+path+'"]').evaluate(el =>
        el === document.activeElement && el.offsetWidth >= 44 && el.offsetHeight >= 44), label + path);
    }
  }
  const trigger = p.locator('.navigator summary');
  await trigger.focus();
  await p.keyboard.press('Enter');
  const found = [];
  for (let i = 0; i < state.menu.length; i++) {
    await p.keyboard.press(tab);
    const item = await p.evaluate(() => {
      const el = document.activeElement;
      const r = el.getBoundingClientRect();
      return {path:el.pathname, visible:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
    if (destinations.includes(item.path)) {
      assert(item.visible, label + ' covered menu link ' + item.path);
      found.push(item.path);
    }
  }
  assert.deepEqual(found, destinations, label);
  await p.keyboard.press('Escape');
  assert(await trigger.evaluate(el => el === document.activeElement && !el.parentElement.open));
}

run(async page => {
  const p = await page();
  for (const layout of [[1440,900,100,true],[1024,768,100,true],[721,760,100,true],
    [720,760,100,false],[390,844,100,false],[1024,768,200,false]]) {
    for (const url of pages) await check(p,url,...layout);
    console.log(layout.join(' '), pages.length, 'templates and pages passed');
  }
  await p.close();
}).catch(e => { console.error(e); process.exitCode = 1; });
