'use strict';
// Use a disposable local context. Real third-party requests and pop-ups are unnecessary.
const assert = require('node:assert/strict');
const { run, origin } = require('./browser.cjs');
const catalog = require('../skills/catalog.json');
const home = origin + '/skills/';
const isCatalog = url => new URL(url).pathname === '/skills/catalog.json';

run(async page => {
  const p = await page();
  const requests = [];
  p.on('request', r => requests.push(r.url()));
  await p.goto(home);
  assert(!requests.some(isCatalog), 'Avoid downloading the full directory on landing');
  const search = p.getByRole('searchbox',{name:'Search all agent skills'});
  const options = p.getByRole('combobox',{name:'Filter by category'});
  const status = p.locator('#skill-status');
  const links = p.locator('#skill-list a');
  const paths = await p.locator('.sk-categories a').evaluateAll(rows => rows.map(row => row.href));
  assert.equal(paths.length, catalog.groups.length);
  for (const [query,first] of [
    ['frontend-design','frontend-design'], ['front end design','frontend-design'],
    ['claude code frontend design skill','frontend-design'], ['seo audit','seo-audit'],
    ['MCP BUILDER','mcp-builder'], ['webapp testing for Codex','webapp-testing'],
    ['systematic_debugging','systematic-debugging'], ['spreadsheet xlsx','xlsx'],
    ['karpathy guidelines','karpathy-guidelines'], ['write-frontend-tests','write-frontend-tests'],
    ['compare model choices','llm-cost-optimizer']
  ]) {
    await search.fill(query);
    await search.press('Enter');
    await p.waitForFunction(name => document.activeElement?.querySelector('strong')?.textContent === name,first);
    const href = await links.first().getAttribute('href');
    assert(href.endsWith('/'+first+'/SKILL.md'),href);
    assert.match(href,/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[a-f0-9]{40}\//);
    assert.equal(await links.first().getAttribute('target'),'_blank');
  }
  assert.match(await links.first().locator('.sk-task').textContent(), /Compare model choices/);
  // Source warnings should remain visible for a direct search as well as on the static page.
  const flagged = catalog.files.find(file => file[3]);
  const [owner, ref] = catalog.sources[flagged[1]];
  const flaggedURL = 'https://github.com/'+owner+'/blob/'+ref+'/'+flagged[2]+'/SKILL.md';
  await search.fill(flagged[2].split('/').pop());
  const warning = p.locator('#skill-list a[href="'+flaggedURL+'"] .sk-warning');
  await warning.waitFor();
  assert.match(await warning.textContent(),/critical/);
  await search.fill('anthropics/skills');
  await p.waitForFunction(() => document.querySelector('#skill-list a small')?.textContent.startsWith('anthropics/skills'));
  await search.press('Escape');
  await p.locator('#skill-default').waitFor();
  for (let i=0;i<catalog.groups.length;i++) {
    const expected = catalog.files.filter(row => row[0] === i).length;
    await options.selectOption(String(i));
    await p.waitForFunction(n => document.querySelector('#skill-status').textContent.endsWith(n+' files'),expected.toLocaleString('en-US'));
    assert.equal(await links.count(),Math.min(36,expected));
    assert((await p.locator('#skill-list small').allTextContents()).every(v=>v.endsWith(' · '+catalog.groups[i])));
  }
  await p.locator('#skill-more').focus();
  await p.keyboard.press('Enter');
  assert.equal(await links.count(),72);
  assert(await links.nth(36).evaluate(a=>a === document.activeElement));
  await search.fill('nothing "<tag> #; & 91621');
  await p.getByText(/No matching skills/).waitFor();
  assert.equal(await links.count(),0);
  assert.equal(await p.locator('tag').count(),0);
  await p.getByRole('link',{name:/Browse categories/}).click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'categories');
  await p.locator('#skill-reset').click();
  assert(await search.evaluate(el=>el === document.activeElement));
  assert.equal(await options.inputValue(),'');
  assert.equal(await status.textContent(),'');
  assert.equal(requests.filter(isCatalog).length,1);
  assert(requests.every(u=>u.startsWith(origin+'/')&&!u.includes('91621')));
  assert.deepEqual(await p.evaluate(()=>[document.cookie,localStorage.length,sessionStorage.length,location.search]),['',0,0,'']);
  await p.close();
  console.log('Keyboard, exact names, task searches, all filters, empty states, batching, privacy');

  for (const mode of ['unavailable','integrity','late','blocked-script','no-js']) {
    const q = await page(320,700,{javaScriptEnabled:mode!=='no-js'});
    let release;
    const ready = new Promise(resolve => { release = resolve; });
    if (mode === 'blocked-script') await q.route('**/skills/directory.js*', r=>r.abort());
    await q.route('**/skills/catalog.json*',async r=>{
      if (mode === 'late') { await ready; return r.continue(); }
      if (mode === 'integrity') return r.fulfill({json:{...catalog,changed:true}});
      return r.abort();
    });
    await q.goto(home);
    if (['blocked-script','no-js'].includes(mode)) {
      assert(await q.locator('#skill-search').isDisabled());
    } else {
      const request = q.waitForRequest(r=>isCatalog(r.url()));
      await q.fill('#skill-search','html');
      await request;
      if (mode === 'late') {
        await q.fill('#skill-search','systematic-debugging');
        release();
        await q.waitForFunction(()=>document.querySelector('#skill-list strong')?.textContent==='systematic-debugging');
        await q.locator('#skill-reset').click();
      } else {
        await q.getByText(/Search is unavailable/).waitFor();
        assert.equal(await q.locator('#skill-list a').count(),0);
      }
    }
    assert.equal(await q.locator('.sk-categories a:visible').count(),paths.length);
    assert(await q.locator('.sk-feature').first().isVisible());
    await q.goto(paths[0]);
    assert.equal(await q.locator('#skill-list a').count(),catalog.files.filter(row=>row[0]===0).length);
    assert(await q.locator('#skill-list a').first().isVisible());
    await q.close();
    console.log('Direct links preserved:',mode);
  }

  const category = await page(390,844);
  for (const [i,url] of paths.entries()) {
    await category.goto(url);
    const rows = category.locator('#skill-list li');
    const count = catalog.files.filter(row=>row[0]===i).length;
    assert.equal(await rows.count(),count);
    const files = await rows.evaluateAll(items => items.map(li => {
      const link = li.firstElementChild;
      return [link.href,link.querySelector('strong').textContent,link.querySelector('small').textContent,
        !!link.querySelector('.sk-warning'),link.querySelector('.sk-task')?.textContent || ''];
    }));
    const expected = new Map(catalog.files.filter(row=>row[0]===i).map(([,index,path,flag])=>{
      const [repo, revision] = catalog.sources[index];
      const name = path.split('/').pop();
      return ['https://github.com/'+repo+'/blob/'+revision+'/'+path+'/SKILL.md',
        [name,repo,!!flag,catalog.examples[repo+'/'+name] || '']];
    }));
    for (const [url,...details] of files) {
      assert.deepEqual(details,expected.get(url),url);
      expected.delete(url);
    }
    assert.equal(expected.size,0);
    const input = category.getByRole('searchbox');
    const name = await rows.first().locator('strong').textContent();
    await input.fill(name);
    await input.press('Enter');
    await category.waitForFunction(()=>document.activeElement?.matches('#skill-list a'));
    assert(await rows.first().isVisible());
    await input.fill('noresult7619');
    await category.getByText(/No matches in this category/).waitFor();
    await input.press('Escape');
    assert.equal(await category.locator('#skill-list li:not([hidden])').count(),count);
    await category.locator('a[href="#related"]').focus();
    await category.keyboard.press('Enter');
    assert.equal(await category.evaluate(()=>document.activeElement.id),'related');
  }
  await category.close();
  console.log('All category counts, original files, local filters, keyboard focus and list bypass');
}).catch(e=>{console.error(e);process.exitCode=1;});
