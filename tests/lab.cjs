'use strict';
// Configuration and downloads in an isolated localhost context. No outside services.
const assert = require('node:assert/strict');
const {run, origin, tab, download, delay} = require('./browser.cjs');
const decisions = require('../toolkit/lab/decisions.js');
const estimates = require('../toolkit/lab/estimates.js');
const {defaultValues,report} = require('../toolkit/lab/workbench.js');
const routes = {
  migration:'migration-simulator',ai:'ai-cost',agent:'agent-security',readiness:'mvp-readiness',
  capacity:'system-design',quantum:'post-quantum-readiness',hosting:'hosting-cost',runway:'startup-runway'
};
const tools = [...Object.values(routes),'architecture-lab'].map(s=>'/toolkit/'+s+'/');
const guides = ['ai-agent-development-cost','ai-built-mvp-production-readiness','software-agency-handover',
  'saas-migration-live-traffic','gpt-claude-self-hosted-ai','reduce-aws-costs','software-acquisition-technical-review',
  'on-device-health-app-architecture'].map(s=>'/blog/'+s+'.html');
// Poll from the test process. A JS-disabled page cannot reliably schedule an in-page wait loop.
async function focus(p,id) {
  for (let i=0;i<60;i++) {
    if (await p.evaluate(k=>document.activeElement.id===k,id)) return;
    await delay(30);
  }
  assert.equal(await p.evaluate(()=>document.activeElement.id),id,'Keyboard focus');
}
const activate = async (p,selector) => { await p.focus(selector);await p.keyboard.press('Enter'); };
async function exercise(p,key,url) {
  const model = estimates[key] || decisions[key];
  const prefix = '[data-model="'+key+'"] ';
  const box = p.locator(prefix.trim()), first='#'+key+'-'+model.fields[0].id;
  const save=box.locator('[data-save]');
  const read=async values=>{
    assert.equal(await box.locator('.lab-reading').innerText(),model.run(values).value,key);
    assert.ok(await save.isEnabled(),key);
    assert.deepEqual(await box.locator('input,select').evaluateAll(els=>els.map(el=>Number(el.value))),Object.values(values));
  };
  const defaults=defaultValues(model);
  await read(defaults);
  await activate(p,prefix+'.lab-before a');
  await focus(p,key+'-results');
  await p.keyboard.press(tab);
  assert.equal(await save.evaluate(el=>document.activeElement===el),true,key+' download after result');
  await activate(p,prefix+'.lab-output a');
  await focus(p,first.slice(1));
  for (const [i,[name,options]] of model.presets.entries()) {
    await box.locator('[data-preset="'+i+'"]').click();
    await read(defaultValues(model,options));
    assert.ok((await box.locator('[role=status]').textContent()).includes(name));
  }
  await box.locator('[data-reset]').click();
  const changed={...defaults};
  if (estimates[key]) {
    for (const f of model.fields) {
      const el=p.locator('#'+key+'-'+f.id);
      assert.equal(await el.evaluate(v=>v.labels[0].textContent),f.label);
      for (const value of ['',f.min-1,f.max+1,f.min+f.step/2]) {
        await el.fill(String(value));
        assert.equal(await el.getAttribute('aria-invalid'),'true',key+' '+f.id+' '+value);
        assert.ok(await save.isDisabled());
        assert.ok(await box.locator('.lab-data').isHidden());
        assert.ok(await p.locator('#'+key+'-'+f.id+'-error').isVisible());
      }
      for (const value of [f.max,f.min,f.initial]) {
        await el.fill(String(value));assert.ok(await save.isEnabled(),f.id+' '+value);
      }
    }
    const f=model.fields[0];
    changed[f.id]=f.initial+1;
    await p.fill(first,String(changed[f.id]));
  } else {
    for (const f of model.fields) {
      const input=box.getByRole('combobox',{name:f.label,exact:true});
      assert.equal(await input.count(),1);
      assert.ok((await input.boundingBox()).height>=44);
      for(const i of f.options.keys()) {
        await input.selectOption(String(i));
        assert.equal(await input.evaluate(el=>el.nextElementSibling.textContent),f.options[i]);
        changed[f.id]=i;
      }
    }
  }
  await read(changed);
  await activate(p,prefix+'[data-show]');
  await focus(p,key+'-results');
  const anchor=await box.locator('.lab-output').boundingBox();
  assert.ok(anchor.y>=-1&&anchor.y<p.viewportSize().height/2,key+' result is in view: '+anchor.y);
  const md=await download(p,prefix+'[data-save]','architecture-'+key+'.md');
  const target='https://ranausman.dev'+url+(routes[key]?'':'#'+key);
  assert.equal(md,report(model,changed,model.run(changed),target,await box.locator('.lab-scope').textContent()));
  if (key==='runway') assert.equal(md.match(/^\d+ \| /gm).length,37);
  await box.locator('[data-reset]').click();
  await read(defaults);
}

async function compareGuide(p,url) {
  await p.goto(origin+url);
  const example=p.locator('.note-example');
  const before=await example.locator('tbody').innerText();
  assert.ok(await example.locator('.reading .initial').isVisible());
  await p.focus('#view-first');
  await p.keyboard.press('ArrowRight');
  assert.ok(await p.isChecked('#view-alternate'),url);
  assert.ok(await example.locator('.reading .alternate').isVisible());
  assert.ok(await example.locator('.reading .initial').isHidden());
  assert.notEqual(before,await example.locator('tbody').innerText());
  await p.keyboard.press('ArrowLeft');
  assert.equal(await example.locator('tbody').innerText(),before);
}
async function vitals(p) {
  await p.goto(origin+'/openvitals/#signal');
  // Wait for native fragment navigation before pressing Tab. It can run just after load.
  await focus(p,'signal');
  await p.keyboard.press(tab);
  await focus(p,'ov-steady');
  for (const [id,desc,line] of [['steady','clear','wave'],['motion','motion','shift'],['light','light','drop']]) {
    if (id!=='steady') await p.keyboard.press('ArrowRight');
    await focus(p,'ov-'+id);
    assert.ok(await p.isChecked('#ov-'+id),id);
    assert.ok(await p.isVisible('#ov-'+desc+'-result'));
    assert.equal(await p.locator('.ov-response span:visible').count(),1);
    assert.ok(await p.isVisible('.ov-'+id+'-path'));
    assert.ok(await p.isVisible('.ov-'+line));
    assert.equal(await p.locator('.ov-'+line).evaluate(n=>getComputedStyle(n).animationName),'none');
  }
  await activate(p,'.ov-map-link');
  await focus(p,'pipeline');
  for(const item of await p.locator('#pipeline details').all()){
    const start=await item.evaluate(n=>n.open);
    await item.locator('summary').press('Enter');
    assert.equal(await item.evaluate(n=>n.open),!start);
    await item.locator('summary').press('Space');
    assert.equal(await item.evaluate(n=>n.open),start);
  }
  assert.ok(await p.isVisible('.ov-light-path'));
}
run(async make=>{
  const p=await make(Number(process.env.WIDTH)||390,900);
  const remote=[];
  p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==origin)remote.push(req.url());});
  await p.goto(origin+'/toolkit/');
  await p.click('#analytics-choice button[value=no]');
  assert.equal(await p.locator('main .kit-card').count(),15);
  const stored=()=>p.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie]));
  const baseline=await stored();
  for (const url of tools) {
    await p.goto(origin+url);
    const keys=await p.locator('[data-model]').evaluateAll(els=>els.map(el=>el.dataset.model));
    assert.equal(keys.length,url.endsWith('/architecture-lab/')?5:1);
    for (const key of keys) {
      if (!routes[key]) {
        await activate(p,'.lab-tabs [href="#'+key+'"]');
        await focus(p,key);
      }
      await exercise(p,key,url);
    }
    assert.equal(await stored(),baseline,url+' changed stored data');
  }
  await p.selectOption('#payment-retry','1');
  await p.selectOption('#delegation-human','1');
  assert.equal(await p.locator('#payment .lab-reading').textContent(),'One charge');
  assert.equal(await p.locator('#delegation .lab-reading').textContent(),'Approved once');
  for(const url of guides) await compareGuide(p,url);
  // The article and calculator describe the same two fictional budgets.
  for (const [cases,saving] of [[4000,'$8,112'],[2000,'−$1,392']]) {
    await p.goto(origin+guides[0]);
    if (cases===2000) await p.check('#view-alternate');
    const link=p.locator('.guide-cost-action a:visible');
    assert.equal(await link.getAttribute('href'),'/toolkit/ai-cost/#desk-'+cases);
    await link.press('Enter');
    await p.waitForURL(origin+'/toolkit/ai-cost/#desk-'+cases);
    assert.equal(await p.inputValue('#ai-tasks'),String(cases));
    assert.equal(await p.locator('.lab-reading').innerText(),saving);
    assert.equal(await p.locator('[data-preset][aria-current=true]').count(),1);
    await p.fill('#ai-tasks','2311');
    assert.equal(await p.locator('[data-preset][aria-current=true]').count(),0);
    assert.ok(!p.url().includes('2311'));
  }
  await p.goto(origin+guides[0]);
  await activate(p,'.author a');
  await p.waitForURL(origin+'/blog/#editorial');
  await focus(p,'editorial');
  await vitals(p);
  assert.deepEqual(remote,[]);
  assert.equal(await stored(),baseline);
  await p.close();

  const plain=await make(320,680,{javaScriptEnabled:false});
  for(const url of tools) {
    await plain.goto(origin+url);
    for(const box of await plain.locator('[data-model]').all()){
      assert.ok(await box.locator('[data-save]').isDisabled());
      assert.ok(await box.locator('select,input').first().isDisabled());
      assert.ok(await box.locator('.lab-reading').isVisible());
      assert.ok(await box.locator('.lab-status span:first-child').isVisible());
      assert.ok((await box.locator('.lab-meaning').innerText()).length>20);
    }
  }
  for (const url of guides) await compareGuide(plain,url);
  await vitals(plain);
  await plain.close();
  // Head and navigation may have loaded even if one dependency failed.
  for (const [url,file] of [['/toolkit/architecture-lab/','decisions'],['/toolkit/ai-cost/','workbench'],
                            ['/toolkit/startup-runway/','estimates'],['/toolkit/agent-security/','toolkit']]) {
    const partial=await make();
    let blocked=false;
    await partial.route('**/'+file+'.js*',r=>{blocked=true;return r.abort('blockedbyclient');});
    await partial.goto(origin+url);
    assert.ok(blocked);
    assert.ok(await partial.locator('[data-switch]').isVisible());
    assert.ok(await partial.locator('.lab-status span:first-child').first().isVisible());
    assert.ok(await partial.locator('.lab-reading').first().isVisible());
    assert.ok(await partial.locator('[data-save]').first().isDisabled());
    await partial.locator('.lab-before a').first().press('Enter');
    assert.ok(await partial.locator('.lab-output').first().evaluate(el=>document.activeElement===el));
    await partial.close();
  }
  console.log('Eight tools, five rehearsals and 13 Markdown exports passed. Inputs, boundaries, presets, reset, keyboard, local state, static fallbacks, eight article comparisons and OpenVitals passed.');
}).catch(error=>{console.error(error);process.exitCode=1;});
