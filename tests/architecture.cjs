'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, origin, download, tab } = require('./browser.cjs');

const articles = ['software-technical-due-diligence', 'when-to-hire-a-solution-architect',
  'migration-recovery-plan', 'ai-integration-evaluation', 'production-release-checklist'];
const tools = ['cloud-cost','database-migration','adr','api-security','decision','diagrams','interview'];
const address = 'usman@ranausman.dev';
const review = '/services/migration-readiness-review/';
const paths = selector => selector.evaluateAll(links => links.map(link => link.pathname));

async function enquiry(p, selector) {
  const dest = new URL(await p.locator(selector).getAttribute('href'));
  assert.equal(dest.protocol, 'mailto:');
  assert.equal(dest.pathname, address);
  assert.deepEqual([...dest.searchParams.keys()], ['subject']);
  assert(dest.searchParams.get('subject').length > 5);
  return dest.searchParams.get('subject');
}

async function services(p) {
  await p.goto(origin);
  const links = await paths(p.locator('#services .service a'));
  assert.equal(new Set(links).size, 6);
  assert.deepEqual(await paths(p.locator('#services .review-feature a')), [review]);
  assert.equal(await p.locator('.hero-copy a[href="'+review+'"]').count(), 1);
  await p.goto(origin+'/services/');
  assert.deepEqual(await paths(p.locator('.review-feature a')), [review]);
  assert.deepEqual(await paths(p.locator('.arch-directory a')), links);
  const listed = await p.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)
    ['@graph'].find(t => t['@type'] === 'ItemList').itemListElement.map(item => new URL(item.url).pathname));
  assert.deepEqual(listed, [review,...links]);
  for (const link of listed) {
    await p.goto(origin+link);
    const service = await p.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)
      ['@graph'].find(t => t['@type'] === 'Service'));
    assert.equal(service.name, (await p.locator('h1').textContent()).trim());
    assert.equal(service.provider.name, 'Rana Usman');
    assert.equal(service.url, 'https://ranausman.dev'+link);
    const cases = await paths(p.locator('#experience a[href^="/case-studies/"]'));
    if (link === review) {
      assert.deepEqual(cases, ['/case-studies/makers-row.html','/case-studies/guestay.html']);
    } else assert.equal(cases.length, 1);
    await p.locator('.note-heading a[href="#sample"]').focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.activeElement.id === 'sample');
    assert.match(await p.locator('#sample').innerText(), /sample/i);
    if (link === review) {
      const file = 'migration-review-example.md';
      const memo = await download(p,'#sample a[download]',file);
      assert.equal(memo,fs.readFileSync(path.join(__dirname,'..','resources',file),'utf8'));
      for (const text of ['Fictional','P-17 | Apron | Tote','P-24 | Tote | Apron','Hold the switch']) assert(memo.includes(text));
    }
    await p.locator('.note-heading .primary').focus();
    await p.keyboard.press('Enter');
    await p.waitForURL('**/#enquire');
    await p.waitForFunction(() => document.activeElement.id === 'enquire');
    await p.keyboard.press(tab);
    assert(await p.locator('#enquire .primary').evaluate(a => a === document.activeElement));
    assert.equal(await enquiry(p,'#enquire .primary'), service.name);
    await p.locator('.copy-email').click();
    assert.equal(await p.evaluate(() => window.copied),address);
  }
  console.log('Seven services, sample decisions, schema, keyboard focus, email subjects and local clipboard');
}

async function overlapLimit(p) {
  await p.goto(origin+'/blog/cloud-migration-cost.html');
  await p.click('#overlap a[href="/toolkit/cloud-cost/#guide-two"]');
  await p.waitForURL('**/cloud-cost/#guide-two');
  assert.equal(await p.inputValue('#both'),'2');
  assert.equal(await p.innerText('#cost-total'),'USD 51,200');
  const summary = await download(p,'#cost-save','cloud-migration-estimate.md');
  for (const field of ['USD 3,200 more','Month 15','Overlap limit within the old annual budget — 1 month']) {
    assert(summary.includes(field),field);
  }
  const output = p.locator('#cost-metrics div').filter({hasText:'Overlap limit'}).locator('dd');
  // Exact equality with staying, one dollar over, no affordable move and retained costs.
  for (const [move,expected] of [[6400,'2 months'],[6401,'1 month'],[14400,'0 months'],
    [14401,'Over budget even at 0 months']]) {
    await p.fill('#move',String(move));
    assert.equal(await output.innerText(),expected);
  }
  await p.fill('#move','0');
  await p.fill('#cloud','0');
  await p.fill('#kept','1000');
  assert.equal(await output.innerText(),'12 months');
  await p.fill('#kept','4000');
  assert.equal(await output.innerText(),'No bill to retire');
  await p.fill('#ops','1');
  assert.equal(await output.innerText(),'Over budget even at 0 months');
  await p.click('#guide-two');
  assert.equal(await output.innerText(),'1 month');
  console.log('Overlap limit, retained costs, equality, over-budget and two-month export');
}

async function openSample(p) {
  for (const [url,selector,value,target] of [
    ['/toolkit/database-migration/','#review-scope','Synthetic rehearsal',review],
    ['/toolkit/cloud-cost/','#old','12345','/services/aws-migration/']
  ]) {
    await p.goto(origin+url);
    await p.fill(selector,value);
    const a=p.locator('.consulting-prompt a');
    assert.equal(await a.getAttribute('rel'),'noopener');
    assert.equal(await a.getAttribute('target'),'_blank');
    assert.equal(await a.getAttribute('href'),target+'#sample');
    await a.focus();
    const [sample] = await Promise.all([p.waitForEvent('popup'),p.keyboard.press('Enter')]);
    await sample.waitForURL(origin+target+'#sample');
    await sample.locator('#sample').waitFor({state:'visible'});
    assert(await sample.evaluate(()=>!window.opener));
    await sample.close();
    assert.equal(await p.inputValue(selector),value);
  }
  console.log('Review samples open independently and preserve unfinished tool inputs');
}

async function examples(p) {
  for (const article of articles) {
    await p.goto(origin+'/blog/'+article+'.html');
    const selected = () => p.locator('.example-data').innerText();
    const before = await selected();
    await p.locator('.choices input').first().focus();
    await p.keyboard.press('ArrowRight');
    assert(await p.locator('input[value="alternate"]').isChecked());
    assert.notEqual(await selected(), before);
    assert.equal(await p.locator('.reading span:visible').count(), 1);
    await p.keyboard.press('ArrowLeft');
    assert.equal(await selected(),before);
    assert.equal(await p.locator('main .further a[href^="/services/"]').count(),1);
  }
  console.log('Five native keyboard comparisons');
}

async function cloud(p, months) {
  await p.goto(origin+'/blog/cloud-migration-cost.html');
  await p.locator('.choices input').first().focus();
  await p.keyboard.press(months === 3 ? 'ArrowRight' : 'Home');
  const link = p.locator('.guide-cost-action a:visible');
  const fragment = months === 3 ? '#guide-three' : '#guide-one';
  assert.equal(await link.getAttribute('href'),'/toolkit/cloud-cost/'+fragment);
  await link.focus();
  await p.keyboard.press('Enter');
  await p.waitForURL('**/cloud-cost/'+fragment);
  await p.locator('#cost-total').waitFor();
  const total = months === 3 ? 'USD 55,200' : 'USD 47,200';
  const payback = months === 3 ? 'Month 18' : 'Month 12';
  const inputs = await p.locator('#cost-model input').evaluateAll(list => list.map(field => field.valueAsNumber));
  assert.deepEqual(inputs,[4000,2800,0,0,9600,months]);
  assert.equal(await p.locator('#cost-total').innerText(),total);
  await p.locator('.cost-skip').click();
  await p.waitForFunction(() => document.activeElement.id === 'cost-results');
  const md = await download(p,'#cost-save','cloud-migration-estimate.md');
  for (const field of [total,payback,'USD 4,000','USD 9,600',months === 3 ? 'USD 7,200 more' : 'USD 800 less']) {
    assert(md.includes(field),field);
  }
  await p.locator('#restore-cost').click();
  assert.equal(await p.locator('#cost-total').innerText(),'USD 152,400');
  await p.locator('#money').selectOption('EUR');
  await p.locator('#move').fill('-1');
  assert(!await p.locator('#balance').isVisible());
  await p.locator(fragment).click();
  assert.equal(await p.locator('#cost-total').innerText(),total);
  assert.equal(await p.locator('[aria-invalid="true"]').count(),0);
  assert.equal(await p.locator('#money').inputValue(),'USD');
  console.log('Guide to calculator, overlap in months',months,'— totals, payback, export, reset and correction');
}

run(async open => {
  const p = await open(Number(process.env.WIDTH || 390),844);
  await p.addInitScript(() => {
    localStorage.setItem('ru-x1-analytics-v1',JSON.stringify({allow:false,until:Date.now()+3600000}));
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value => { window.copied = value; }}});
  });
  await services(p);
  await p.goto(origin+'/resources/');
  const downloads = await paths(p.locator('main a[download]'));
  assert.equal(new Set(downloads).size,5);
  for (const resource of downloads) {
    assert.match(resource,/^\/resources\/[a-z-]+\.md$/);
    const content = await download(p,'main a[href="'+resource+'"]',path.basename(resource));
    assert.equal(content,fs.readFileSync(path.join(__dirname,'..',resource),'utf8'));
  }
  console.log('Five Markdown downloads match local files');
  const subjects = new Set();
  for (const tool of tools) {
    await p.goto(origin+'/toolkit/'+tool+'/');
    subjects.add(await enquiry(p,'.kit-enquiry'));
    assert.equal(await p.locator('.kit-next a[href^="/services/"]').count(),1);
  }
  assert.equal(subjects.size,7);
  console.log('Seven distinct toolkit email subjects and service paths');
  await examples(p);
  await openSample(p);
  await overlapLimit(p);
  for (const months of [1,3]) await cloud(p,months);
  // A fragment change within an open calculator must preserve the reader's work.
  await p.goto(origin+'/toolkit/cloud-cost/#unrecognized');
  assert.equal(await p.locator('#cost-total').innerText(),'USD 55,200');
  // A fresh document containing an unknown fragment must start at the standard budget.
  await p.goto(origin+'/blog/cloud-migration-cost.html');
  await p.goto(origin+'/toolkit/cloud-cost/#unrecognized');
  assert.equal(await p.locator('#cost-total').innerText(),'USD 152,400');
  await p.close();
  const plain = await open(320,720,{javaScriptEnabled:false});
  await examples(plain);
  await plain.goto(origin+'/toolkit/cloud-cost/#guide-three');
  assert(await plain.locator('#guide-three').isDisabled());
  assert.match(await plain.locator('.kit-copy').innerText(),/\$47,200.*\$55,200/s);
  await plain.goto(origin+'/services/aws-migration/');
  await enquiry(plain,'#enquire .primary');
  assert(!await plain.locator('.copy-email').isVisible());
  await plain.goto(origin+review+'#sample');
  assert(await plain.isVisible('#sample a[download]'));
  assert.equal(await enquiry(plain,'#enquire .primary'),'Migration readiness review');
  await plain.close();
  console.log('No-JS guides, cloud fallback and contact path');
}).catch(e => { console.error(e); process.exitCode=1; });
