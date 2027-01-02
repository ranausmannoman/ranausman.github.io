'use strict';
const assert = require('node:assert/strict');
const { run, origin, delay } = require('./browser.cjs');

// No publisher requests leave the test. Include repeated and out-of-range
// items, and test the actual XML parser and same-origin link checks.
function fixture(url) {
  const { origin: site, pathname } = new URL(url);
  const item = (title, path, time = 1) => '<item><title>' + title + '</title><link>' + path +
    '</link><pubDate>' + new Date(Date.now() - time * 60000).toUTCString() + '</pubDate></item>';
  const first = site + pathname + '/story/1';
  return '<rss><channel>' + item('Queue &amp; retry', first) + item('Duplicate', first + '#other') +
    item('Future', first+'a', -60) + item('Different site', 'https://invalid.example.net/') +
    item('Hidden direction\u202E', first+'d') + item('Giant URL', first+'x'.repeat(4100)) +
    item('With credentials', first.replace('https://', 'https://name@')) +
    item('Long'.repeat(70), first+'b') + item('Bad date', first+'c', NaN) +
    [2,3,4,5,6].map(i => item('Release ' + i + ' with a long descriptive headline '.repeat(i), site + pathname + '/story/' + i, i)).join('') +
    '</channel></rss>';
}

async function feed(page, mode) {
  const p = await page();
  let release, requests = 0;
  const gate = new Promise(resolve => { release = resolve; });
  await p.route(/^https:\/\//, async r => {
    const url = r.request().url();
    requests++;
    assert(!r.request().headers().referer);
    await gate;
    if (mode === 'offline' || (mode === 'partial' && !url.startsWith('https://www.nasa.gov/'))) return r.abort();
    let body = fixture(url);
    if (mode === 'bad') body = '<!DOCTYPE rss>' + body;
    if (mode === 'malformed') body = body.slice(0, -6);
    if (mode === 'oversize') body += '<!--' + 'é'.repeat(750000) + '-->';
    await r.fulfill({contentType:'application/xml', headers:{'access-control-allow-origin':'*'}, body});
  });
  await p.goto(origin + '/cyber-news/');
  const list = p.locator('.headlines li:not([hidden])');
  const status = p.locator('.feed-status');
  const refresh = p.locator('#refresh');
  const initial = await list.allTextContents();
  assert(initial.length);
  assert.equal(await refresh.getAttribute('aria-disabled'),'true');
  if (mode === 'focus') await list.first().locator('a').focus();
  if (mode === 'scroll') await p.evaluate(() => scrollTo(0, 180));
  if (mode === 'hover') await list.first().locator('a').hover();
  if (mode === 'filter') await p.click('.feed-tools button[value="Space"]');
  const before = await list.allTextContents();
  release();
  await p.waitForSelector('#refresh:not([aria-disabled])');
  assert.equal(requests,10);
  if (['offline', 'bad', 'malformed', 'oversize'].includes(mode)) {
    assert.deepEqual(await list.allTextContents(),initial);
    assert.match(await status.innerText(),/unavailable/);
  } else if (mode === 'partial') {
    assert.match(await status.innerText(),/1\/10 feeds/);
    assert(await p.locator('.headlines li[data-topic="Security"]').count());
  } else {
    if (mode !== 'fresh') {
      assert.deepEqual(await list.allTextContents(),before);
      assert.match(await status.innerText(),/Select Refresh/);
      if (mode === 'focus') assert(await list.first().locator('a').evaluate(e => document.activeElement === e));
      await refresh.focus();
      await p.keyboard.press('Enter');
      assert.equal(requests,10);
    }
    assert.match(await status.innerText(),/10\/10 feeds/);
    const urls = await p.locator('.headlines a').evaluateAll(as => as.map(a=>a.href));
    assert.equal(urls.length, new Set(urls).size);
    assert(urls.every(u => u.startsWith('https:') && !u.includes('#')));
    assert.doesNotMatch(await p.locator('.headlines').textContent(),/Duplicate|Future|Different site|LongLong|Bad date|Hidden direction|Giant URL|With credentials/);
    if (mode === 'fresh') {
      assert.equal(await list.count(),12);
      await p.locator('#more-news').focus();
      await p.keyboard.press('Enter');
      assert.equal(await list.count(),24);
      assert(await list.nth(12).locator('a').evaluate(a=>a===document.activeElement));
      for (const button of await p.locator('.feed-tools [aria-pressed]').all()) {
        const topic = await button.getAttribute('value');
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        assert(await list.count());
        if (topic !== 'All') assert((await list.evaluateAll(rows=>rows.map(li=>li.dataset.topic))).every(t=>t === topic));
      }
    }
  }
  assert.deepEqual(await p.evaluate(() => [document.cookie,localStorage.length,sessionStorage.length]),['',0,0]);
  console.log('feed',mode,await status.innerText());
  await p.close();
}

async function search(page) {
  const p = await page();
  await p.goto(origin+'/blog/');
  const input = p.getByRole('searchbox',{name:'Search stories and background guides'});
  assert.equal(await input.getAttribute('id'),'story-search');
  assert.equal(await input.getAttribute('name'),'stories');
  const stories = p.locator('.daily-edition article[data-beat]');
  const count = await stories.count();
  for (const button of await p.locator('.story-tools [aria-pressed]').all()) {
    const beat = await button.getAttribute('value');
    await button.click();
    const actual = await stories.evaluateAll(els => els.filter(el=>!el.hidden).map(el=>el.dataset.beat));
    assert(actual.length && (beat === 'all' ? actual.length === count : actual.every(v=>v===beat)));
  }
  await p.locator('.story-status button').click();
  assert(await input.evaluate(el=>document.activeElement===el));
  await input.fill('vOdaf uk');
  assert(await p.locator('article[data-beat]:visible').count());
  await input.fill('nonexistentterm837');
  assert.equal(await p.locator('.daily-edition article[data-beat]:visible').count(),0);
  assert.match(await p.locator('.story-status').innerText(),/No stories found/);
  await p.click('.story-status button');
  assert.equal(await p.locator('article[data-beat]:visible').count(),count);
  assert.equal(new URL(p.url()).search,'');
  console.log('search',count,'stories, topics, empty state, reset');
  await p.close();
}

async function stability(page, path) {
  const p = await page(412, 823);
  await p.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.shifts.push(e.value);
    }).observe({type:'layout-shift', buffered:true});
  });
  await p.route(/\.js\?v=/, async route => {
    if (!route.request().url().includes('/finish.js')) await delay(1050);
    await route.continue();
  });
  await p.goto(origin+path);
  await p.evaluate(()=>document.fonts.ready);
  await delay(250);
  // A single short navigation without input. Summing shifts is conservative.
  const total = await p.evaluate(()=>window.shifts.reduce((a,b)=>a+b,0));
  console.log('late script',path,total.toFixed(4));
  assert(total < 0.05, 'Unexpected movement at '+path);
  await p.close();
}

run(async page => {
  await search(page);
  for (const mode of ['fresh','focus','scroll','hover','filter','offline','bad','malformed','oversize','partial']) await feed(page, mode);
  if ((process.env.ENGINE || 'chromium') === 'chromium') {
    for (const path of ['/','/blog/','/cyber-news/','/skills/','/skills/coding-debugging/','/skills/frontend-design/',
        '/toolkit/diagrams/','/toolkit/database-migration/','/toolkit/api-security/',
        '/services/', '/services/aws-migration/', '/services/migration-readiness-review/',
        '/resources/', '/blog/ai-integration-evaluation.html', '/blog/cloud-migration-cost.html',
        '/toolkit/cloud-cost/', '/toolkit/cloud-cost/#guide-two', '/toolkit/cloud-cost/#guide-three',
        '/toolkit/', '/toolkit/architecture-lab/', '/toolkit/architecture-lab/#payment',
        '/toolkit/migration-simulator/', '/toolkit/ai-cost/', '/toolkit/ai-cost/#desk-2000', '/toolkit/agent-security/',
        '/toolkit/mvp-readiness/', '/toolkit/hosting-cost/', '/toolkit/startup-runway/',
        '/toolkit/system-design/', '/toolkit/post-quantum-readiness/',
        '/blog/ai-agent-development-cost.html', '/openvitals/']) {
      await stability(page, path);
    }
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
