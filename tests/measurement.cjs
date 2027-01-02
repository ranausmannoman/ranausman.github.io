'use strict';
// No account, external requests or live conversions. Intercept the production
// origin in a disposable context and serve only this checkout's local files.
const assert = require('node:assert/strict');
const { run, origin } = require('./browser.cjs');
const site = 'https://ranausman.dev';
const id = 'G-H5E20P6F2S';
const tagURL = 'https://www.googletagmanager.com/gtag/js?id='+id;

run(async open => {
  const p = await open(1024,800);
  const external = [];
  let loads = 0;
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === site) {
      // Use the local server for every single site request, even after redirects.
      const response = await p.request.get(origin+url.pathname, {maxRedirects:0});
      assert(response.ok(),url.pathname);
      return route.fulfill({response});
    }
    if (url.href === tagURL) {
      loads++;
      return route.fulfill({contentType:'application/javascript',body:'window.mockTagLoaded=true;'});
    }
    external.push(url.origin);
    await route.abort();
  });
  await p.addInitScript(() => {
    // Capture control activations without navigating to mail, downloads or tel links.
    document.addEventListener('click', e => {
      if (e.target.closest('a')) e.preventDefault();
    }, true);
    Object.defineProperty(navigator,'doNotTrack',{value:'0'});
    Object.defineProperty(navigator,'globalPrivacyControl',{value:false});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async () => {}}});
  });
  const calls = () => p.evaluate(() => (window.dataLayer||[]).map(a => Array.from(a)));
  const events = async () => (await calls()).filter(a => a[0]==='event');
  const activate = sel => p.locator(sel).first().evaluate(a => a.click());
  const check = async (sel,expected,payload) => {
    const before = (await events()).length;
    await activate(sel);
    const after = await events();
    const config = (await calls()).find(c => c[0] === 'config');
    const expectedEvents = expected ? [['event',expected,{content_group:config[2].content_group,...payload}]] : [];
    assert.deepEqual(after.slice(before),expectedEvents,sel);
  };
  const allow = '#analytics-choice button[value=yes]';
  const deny = '#analytics-choice button[value=no]';
  const settings = '.analytics-settings';
  const review = '/services/migration-readiness-review/';
  const sample = '/resources/migration-review-example.md';
  const group = async expected => {
    const values = (await calls()).find(c => c[0] === 'config' && c[1] === id)[2];
    assert.equal(values.content_group,expected);
    assert.equal(values.send_page_view,false);
    assert.equal((await calls()).find(c=>c[0]==='set')[1].send_page_view,false);
    assert.deepEqual((await events()).filter(c=>c[1]==='page_view'),[['event','page_view',{content_group:expected}]]);
  };
  await p.goto(site+'/services/?campaign=sentinel');
  const service = '.arch-directory a';
  await check(service,null);
  await check('.review-feature a',null);
  await p.click(deny);
  await check(service,null);
  assert.equal(loads,0);
  assert.deepEqual(await calls(),[]);
  await p.click(settings);
  await p.click(allow);
  await p.waitForFunction(() => window.mockTagLoaded);
  assert.equal(loads,1);
  const init = await calls();
  assert.equal(init.filter(c => c[0] === 'config' && c[1] === id).length,1);
  assert.equal(init.find(c => c[0] === 'set')[1].page_location,site+'/services/');
  assert(!JSON.stringify(init).includes('sentinel'));
  assert.equal(init[0][2].analytics_storage,'denied');
  assert.equal(init[1][2].analytics_storage,'granted');
  assert.equal(init[1][2].ad_storage,'denied');
  await group('Consulting');
  await check('.review-feature a','service_click',{link_url:site+review});
  for (const url of await p.locator(service).evaluateAll(links => links.map(a=>a.pathname))) {
    await check('.arch-directory a[href="'+url+'"]','service_click',{link_url:site+url});
  }
  await check('.navigator a[href="/resources/"]','resources_click');
  await p.goto(site+review+'?source=sentinel');
  await group('Consulting');
  await check('.arch-actions a[href="#sample"]','review_sample_click',{link_url:site+review+'#sample'});
  await check('#sample a[download]','review_sample_download',{file_name:sample.split('/').pop(),link_url:site+sample});
  await check('.note-heading .primary','contact_click');
  await check('#enquire .primary','email_click');
  assert(!JSON.stringify(await calls()).includes('sentinel'));
  await p.goto(site+'/toolkit/database-migration/');
  await group('Architecture Toolkit');
  await p.fill('#review-scope','private-scope-sentinel');
  await check('.consulting-prompt a','review_sample_click',{link_url:site+review+'#sample'});
  await check('.kit-enquiry','email_click');
  assert(!JSON.stringify(await calls()).includes('sentinel'));
  await p.click(settings);
  await p.click(deny);
  await check('.consulting-prompt a',null);
  await p.click(settings);
  await p.click(allow);
  await group('Architecture Toolkit');
  await p.click(settings);
  await p.click(deny);
  await p.goto(site+review);
  await check('#sample a[download]',null);
  await check('#enquire .primary',null);
  assert.deepEqual(await calls(),[]);
  await p.click(settings);
  await p.click(allow);
  await p.waitForFunction(() => window.mockTagLoaded);
  // Only the action is measured. Calculator inputs and the contents of exports stay local.
  await p.goto(site+'/toolkit/architecture-lab/#payment');
  await group('Architecture Toolkit');
  await check('.lab-links a[href^="/toolkit/system-design/"]','toolkit_click');
  await check('#payment [data-save]','toolkit_download');
  await check('#payment [data-reset]',null);
  await p.goto(site+'/toolkit/ai-cost/');
  await group('Architecture Toolkit');
  await p.fill('#ai-tasks','7654321');
  await check('[data-save]','toolkit_download');
  await check('.kit-enquiry','service_click',{link_url:site+'/services/ai-integration/'});
  assert.doesNotMatch(JSON.stringify(await calls()),/7654321|architecture-ai|\.md|model attempts/);
  await p.click(settings);
  await p.click(deny);
  await check('[data-save]',null);
  await check('.kit-enquiry',null);
  await p.goto(site+'/blog/ai-agent-development-cost.html');
  await check('.note-copy .primary',null);
  await p.click(settings);
  await p.click(allow);
  await group('Engineering guides');
  await check('.further a[href="/toolkit/ai-cost/"]','toolkit_click');
  await check('.note-copy .primary','email_click');
  await p.goto(site+'/openvitals/');
  await group('OpenVitals');
  await check('label[for=ov-motion]',null);
  await check('.ov-map-link',null);
  await p.goto(site+'/services/aws-migration/');
  await check('.note-heading .primary','contact_click');
  await check('#enquire .primary','email_click');
  await check('#experience a','case_study_click');
  await check('.further a[href^="/toolkit/cloud-cost/"]','toolkit_click');
  await p.locator('.copy-email').click();
  await p.waitForFunction(() => window.dataLayer.some(c => c[1] === 'email_copy'));
  assert.equal((await events()).filter(c=>c[1]==='email_copy').length,1);
  await p.goto(site+'/resources/');
  await group('Worksheets');
  for (const file of await p.locator('main a[download]').evaluateAll(links => links.map(a=>a.pathname))) {
    await check('main a[href="'+file+'"]',file.endsWith('/architecture-decision-record.md') ? 'adr_template_download' : 'worksheet_download',
      {file_name:file.split('/').pop(),link_url:site+file});
  }
  await check('.navigator a[href="/services/"]','services_click');
  await p.goto(site+'/blog/verify-ai-generated-code.html');
  await group('Engineering guides');
  const example = '/resources/credit-allocation-examples.json';
  await check('a[download]','example_download',{file_name:example.split('/').pop(),link_url:site+example});
  await p.goto(site+'/toolkit/cloud-cost/#guide-three');
  await p.fill('#old','7654321');
  await check('.consulting-prompt a','review_sample_click',{link_url:site+'/services/aws-migration/#sample'});
  await check('#cost-copy','toolkit_copy');
  await check('.kit-enquiry','email_click');
  const serialized = JSON.stringify(await calls());
  for (const value of ['7654321','#guide-three','estimate.md','mailto:', 'usman@', 'subject=', 'generate_lead']) {
    assert(!serialized.includes(value),value);
  }
  await p.click(settings);
  await p.click(deny);
  assert.equal(await p.evaluate(key => window['ga-disable-'+key],id),true);
  await check('.kit-enquiry',null);
  const before = loads;
  await p.goto(site+'/resources/');
  await check('a[download]',null);
  assert.equal(loads,before);
  await p.click(settings);
  await p.click(allow);
  await p.waitForFunction(() => window.mockTagLoaded);
  await p.goto(site+'/skills/');
  await p.waitForFunction(() => window.mockTagLoaded);
  const beforeSearch = await calls();
  await p.fill('#skill-search','private search example 721');
  await p.getByText(/No matching skills/).waitFor();
  assert.deepEqual(await calls(),beforeSearch);
  assert.equal(p.url(),site+'/skills/');
  await p.goto(site+'/services/?q=sentinel');
  await check(service,null);
  assert.deepEqual(await calls(),[]);
  assert.equal(loads,before+2);
  assert.deepEqual(external,[]);
  await p.close();
  console.log('Intercepted tag only. Consent, withdrawal, search privacy, groups, service links, sample actions, contact intent, downloads and tool actions passed.');
}).catch(e => { console.error(e); process.exitCode=1; });
