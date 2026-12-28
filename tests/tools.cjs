'use strict';
const assert = require('node:assert/strict');
const { run, origin, download } = require('./browser.cjs');

const special = '<tag> #; & "Q"';
const text = (p, selector) => p.locator(selector).innerText();
const focus = (p, selector) => p.locator(selector).evaluate(el => el === document.activeElement);

async function open(p, route) {
  await p.goto(origin + '/toolkit/' + route);
  const decline = p.locator('.analytics-panel button[value=no]');
  if (await decline.isVisible()) await decline.click();
}
async function copy(p, selector, expected) {
  await p.evaluate(() => { window.copied = null; });
  await p.locator(selector).click();
  assert.equal(await p.evaluate(() => window.copied), expected);
}

async function adr(p) {
  await open(p, 'adr/#example');
  const preview = () => p.inputValue('#adr-preview');
  const example = await preview();
  assert.match(example, /Reserve shared stock at checkout/);
  assert.match(example, /2026-12-28/);
  await p.click('#adr-clear');
  assert.match(await preview(), /\[YYYY-MM-DD\]/);
  await p.click('#adr-undo');
  assert.equal(await preview(), example);
  assert(await focus(p,'#adr-title'));
  await p.fill('#adr-title', 'Test record & "choice"');
  await p.fill('#adr-options', 'First option\nSecond option');
  await p.selectOption('#adr-state', 'Superseded');
  await p.fill('#adr-date', '2028-02-29');
  await p.fill('#adr-context', special);
  const draft = await preview();
  for (const v of ['Superseded', '2028-02-29', '- First option\n- Second option', special]) assert(draft.includes(v));
  await p.click('#adr-example');
  await p.click('#adr-undo');
  assert.equal(await preview(), draft);
  const file = await download(p, '#adr-save', 'architecture-decision-record.md');
  assert.equal(file, draft);
  await copy(p, '#adr-copy', file);
  console.log('ADR example, undo, custom record, leap date, export and copy');
}

async function cost(p) {
  await open(p, 'cloud-cost/');
  const total = () => text(p,'#cost-total');
  const payback = () => text(p, '#cost-metrics div:last-child dd');
  assert.equal(await total(), 'USD 152,400');
  assert.equal(await payback(), 'Month 16');
  const file = await download(p, '#cost-save', 'cloud-migration-estimate.md');
  for (const v of ['USD 152,400', 'USD 8,400 more', 'USD 22,800', 'Month 16', 'USD 163,800']) assert(file.includes(v));
  await copy(p, '#cost-copy', file);
  for (const [id, value] of [['old',''],['move','-1'],['ops','0.5'],['old','100000000001'],['kept','12001'],['both','13'],['both','2.5']]) {
    await p.fill('#'+id, value);
    assert.equal(await p.getAttribute('#'+id, 'aria-invalid'), 'true');
    assert(await p.isHidden('#cost-save'));
    assert((await text(p, '#cost-error')).length);
    await p.click('#restore-cost');
  }
  for (const id of ['kept','old','cloud','ops','move','both']) await p.fill('#'+id, '0');
  assert.equal(await total(), 'USD 0');
  assert.equal(await payback(), 'Equal throughout');
  await p.fill('#cloud', '1');
  assert.equal(await payback(), 'No ongoing saving');
  await p.fill('#old', '2');
  assert.equal(await payback(), 'Month 1');
  await p.selectOption('#money','PKR');
  for (const id of ['old','cloud','ops','move','kept']) await p.fill('#'+id, '100000000000');
  await p.fill('#both','12');
  assert.equal(await total(), 'PKR 3,700,000,000,000');
  assert.match(await text(p,'#cost-delay'), /year two/);
  await p.fill('#kept','0');
  assert.equal(await total(), 'PKR 3,700,000,000,000');
  await p.click('#restore-cost');
  assert.equal(await total(),'USD 152,400');
  console.log('Cloud cost default, retained, zero, month limits, invalid inputs, high boundary, currency, export and copy');
}

async function interview(p) {
  await open(p, 'interview/');
  const result = () => text(p, '#practice-math');
  const topic = name => p.selectOption('#practice-topic', name);
  const toggle = () => p.click('#practice-change');
  const time = v => p.fill('#practice-time', v);
  const save = async name => {
    const file = await download(p, '#practice-save', 'design-' + name + '.md');
    assert(file.includes('## ' + await result()));
    assert(file.includes(await text(p, '#practice-equation')));
    await copy(p, '#practice-copy', file);
    return file;
  };
  assert.equal(await result(), '4 workers');
  await toggle();
  assert.equal(await result(), '5 workers');
  await time('10');
  assert.equal(await result(), 'Deadline out of reach');
  await save('replay');
  await time('12');
  assert.equal(await result(), '9 workers');
  await p.fill('#practice-notes', 'Rehearsal\n' + special);
  await p.check('#practice-item-a');
  for (const value of ['0','-1','1.5','1000001','']) {
    await time(value);
    assert.equal(await result(), 'Check your inputs');
    assert(await p.isDisabled('#practice-save'));
    assert(await p.isDisabled('#practice-copy'));
    assert.equal(await p.getAttribute('#practice-time','aria-invalid'), 'true');
  }
  await time('1000000');
  assert.equal(await result(), '2 workers');
  await p.click('#practice-defaults');
  assert.equal(await result(), '4 workers');
  await topic('tickets');
  assert.equal(await result(), '7 workers');
  await toggle();
  assert.equal(await result(), '10 workers');
  await time('5');
  assert.equal(await result(), 'No time to serve requests');
  await time('6');
  assert.equal(await result(), '100 workers');
  await save('tickets');
  await topic('orders');
  assert.equal(await result(), '2 workers');
  await toggle();
  assert.match(await text(p, '#practice-equation'), /600 repeated deliveries/);
  await p.fill('#practice-total','5');
  await p.fill('#practice-rate','1');
  await time('1');
  assert.equal(await result(), '7 workers');
  await save('orders');
  await topic('replay');
  assert(await p.isChecked('#practice-item-a'));
  const file = await save('replay');
  assert(file.includes('    '+special));
  assert(file.includes('- [x] '));
  console.log('Interview three scenarios, constraints, invalid and boundary values, memory, four exports and copies');
}

async function decision(p) {
  await open(p, 'decision/');
  const set = (field, value) => p.selectOption('#split-' + field, value);
  const answer = () => text(p, '#split-title');
  assert(await p.isHidden('#split-save'));
  await p.click('#split-example');
  assert.equal(await answer(), 'Keep one release and test capacity');
  await p.click('#split-clear');
  assert(await p.isHidden('#split-save'));
  await set('pressure','none');
  assert.equal(await answer(), 'Keep a modular monolith');
  await set('pressure','failure');
  assert.equal(await answer(), 'Test a smaller change first');
  await set('trial','no');
  assert.equal(await answer(), 'Keep a modular monolith');
  await set('trial','yes');
  assert.equal(await answer(), 'Verify the boundary first');
  for (const key of ['writes','atomic','version','owner']) {
    await set(key,'no');
    assert.equal(await answer(), 'Keep the module together for now');
    await set(key,'yes');
  }
  assert.equal(await answer(), 'Pilot one independent service');
  const file = await download(p, '#split-save','service-boundary-review.md');
  assert(file.includes(await answer()));
  assert(file.includes(await text(p,'#split-test')));
  assert.equal(file.match(/— Ready/g)?.length, 4);
  await copy(p,'#split-copy',file);
  await set('pressure','delay');
  assert.match(await text(p,'#split-test'),/release and rollback/);
  await set('atomic','no');
  const blocked = await download(p, '#split-save','service-boundary-review.md');
  assert(blocked.includes('Separate commits — Blocked'));
  console.log('Boundary decision presets, small changes, blockers, pilot, two exports and copy');
}

async function checklist(p, name) {
  await open(p, name + '/');
  const steps = p.locator('.review-step');
  assert.equal(await steps.count(), 10);
  const count = () => text(p, '.review-count');
  const scope = 'Synthetic rehearsal';
  await p.fill('#review-scope', scope);
  await p.selectOption('#review-result-01','checked');
  await p.fill('#review-note-01','  ');
  assert.match(await count(), /^0 verified/);
  await p.click('[data-jump]');
  assert(await focus(p,'#review-note-01'));
  await p.selectOption('#review-result-01','blocked');
  assert.match(await text(p,'.review-state'),/Hold for review/);
  const exportReview = () => download(p, '[data-export] >> nth=0', name+'-review-'+new Date().toISOString().slice(0,10)+'.md');
  assert((await exportReview()).includes('**Blocked**'));
  let excluded = 0;
  for (let i = 0; i < 10; i++) {
    const step = steps.nth(i);
    const optional = await step.locator('option[value=excluded]').count();
    if (optional) excluded++;
    await step.locator('select').selectOption(optional ? 'excluded' : 'checked');
    if (optional) assert.equal(await step.getAttribute('data-status'), 'Missing reason');
    await step.locator('textarea').fill('Test '+i+'\n'+special);
  }
  assert(excluded > 0 && excluded < 10);
  assert.equal(await count(), (10-excluded)+' verified · '+excluded+' excluded · 0 open');
  assert(await p.isDisabled('[data-jump]'));
  assert.equal(await p.locator('progress').evaluate(el => el.value), 10);
  await p.click('[data-clear]');
  await p.keyboard.press('Escape');
  assert(await focus(p, '[data-clear]'));
  const file = await exportReview();
  for (const v of [await count(),scope,'    '+special,'**Excluded**','**Verified**']) assert(file.includes(v));
  assert.equal(file.match(/Evidence or next action/g)?.length, 10);
  await p.click('[data-clear]');
  await p.click('[data-confirm]');
  assert.equal(await p.inputValue('#review-scope'),'');
  assert.equal(await count(), '0 verified · 0 excluded · 10 open');
  assert.equal(await p.inputValue('#review-note-01'),'');
  console.log(name, '10 checks, blocked and complete exports, exclusions, jump, reset and cancel');
}

async function diagrams(p) {
  await open(p,'diagrams/');
  const code = () => p.inputValue('#dg-code');
  const labels = ['A & "quotes"', special, 'Queue 42', 'Store'];
  const initial = await code();
  const patterns = {jobs:3, events:3, cache:4};
  for (const [pattern, edges] of Object.entries(patterns)) {
    await p.selectOption('#dg-pattern',pattern);
    for (let i = 0; i < labels.length; i++) await p.locator('#dg-fields input').nth(i).fill(labels[i]);
    const flow = await code();
    assert.equal(flow.match(/-->/g)?.length, edges);
    assert.equal(flow.match(/\["/g)?.length, 4);
    assert(flow.includes('#60;tag#62; #35;#59; #38; #34;Q#34;'));
    await copy(p,'#dg-copy',flow);
    const file = await download(p, '#dg-save', 'architecture-'+pattern+'.svg');
    const svg = await p.evaluate(data => {
      const doc = new DOMParser().parseFromString(data,'image/svg+xml');
      return {
        nodes: doc.querySelectorAll('svg > g').length,
        edges: doc.querySelectorAll('path[marker-end]').length,
        labels: doc.querySelector('desc')?.textContent,
        forbidden: doc.querySelectorAll('parsererror,script,foreignObject,image,tag').length
      };
    }, file);
    assert.equal(svg.nodes, 4);
    assert.equal(svg.edges, edges);
    assert.equal(svg.forbidden, 0);
    for (const label of labels) assert(svg.labels.includes(label));
    assert.equal(await p.locator('#dg-guide [data-diagram]:visible').count(),1);
  }
  await p.selectOption('#dg-pattern','jobs');
  assert.equal(await p.inputValue('#dg-node-b'), special);
  await p.fill('#dg-node-a','W'.repeat(40));
  assert.equal((await p.inputValue('#dg-node-a')).length,24);
  await p.fill('#dg-node-a','    ');
  assert((await code()).includes('Reports API'));
  await p.click('#dg-restore');
  assert.equal(await code(), initial);
  await p.evaluate(() => { window.deny = true; });
  await p.click('#dg-copy');
  await p.waitForSelector('#dg-code:focus');
  assert.equal(await p.locator('#dg-code').evaluate(el => el.value.substring(el.selectionStart,el.selectionEnd)), initial);
  console.log('Three diagrams, SVG and Mermaid, punctuation, saved labels, max length, restoration and clipboard denial');
}

run(async page => {
  const p = await page(Number(process.env.WIDTH || 390), 844);
  await p.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{ value: { writeText: async value => {
      if (window.deny) throw Error('Test denied');
      window.copied = value;
    }}});
  });
  for (const check of [adr, cost, interview, decision, 'api-security', 'database-migration', diagrams]) {
    if (typeof check === 'string') await checklist(p, check);
    else await check(p);
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
