'use strict';
// Exercise all discrete decision paths, plus boundary cases for the four calculators.
// No server or browser is required. Check static examples against the interactive model.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const decisions = require('../toolkit/lab/decisions.js');
const estimates = require('../toolkit/lab/estimates.js');
const {defaultValues, result, report} = require('../toolkit/lab/workbench.js');
const models = {...decisions,...estimates};
const directories = {
  migration:'migration-simulator',ai:'ai-cost',agent:'agent-security',readiness:'mvp-readiness',
  capacity:'system-design',quantum:'post-quantum-readiness',hosting:'hosting-cost',runway:'startup-runway'
};
const run = (key,values={}) => models[key].run(defaultValues(models[key],values));
const metrics = data => Object.fromEntries(data.metrics);
let discrete = 0, numeric = 0;

function confirm(key,values) {
  const model = models[key], answer = model.run(values);
  assert.ok(answer.value && answer.text && answer.label,key);
  assert.doesNotMatch(result(answer),/NaN|undefined|Infinity|\[object Object\]/,key);
  const text = report(model, values, answer,'https://example.invalid/','Illustration');
  assert.ok(text.includes(answer.value));
  assert.doesNotMatch(text,/NaN|Infinity|undefined|\[object Object\]/);
  for (const f of model.fields) assert.ok(text.includes(f.label+' — '+(f.options?f.options[values[f.id]]:values[f.id])));
  return answer;
}
function *choices(fields, picked={}) {
  if (!fields.length) { yield picked; return; }
  const [field,...rest] = fields;
  for (const i of field.options.keys()) yield* choices(rest,{...picked,[field.id]:i});
}
for (const [key,model] of Object.entries(models)) {
  const html = readFileSync(path.join(__dirname,'../toolkit',directories[key]||'architecture-lab','index.html'),'utf8');
  const example = html.split('data-model="'+key+'"')[1].split('class="lab-data">')[1].split('</div>\n      <p class="lab-invalid"')[0];
  assert.equal(example,result(run(key)),'Refresh static result for '+key);
  for (const [,options] of model.presets) confirm(key, defaultValues(model,options));
}
for (const [key,model] of Object.entries(decisions)) {
  for (const v of choices(model.fields)) {
    const r=confirm(key,v), m=metrics(r);
    discrete++;
    if (key==='agent') {
      const allowed=v.account===0 && v.task===2 && v.role===2 && v.state===0 && v.approval===1;
      assert.equal(m['New refund permitted']==='One',allowed);
      if (v.account) assert.equal(r.value,'Deny access');
    } else if (key==='migration') {
      const canSwitch=v.map===1 && (v.write===1||v.catchup===1);
      assert.equal(r.value==='Hold cutover',!canSwitch);
      assert.equal(r.value==='Stop rollback',canSwitch && !v.response);
    } else if (key==='readiness') {
      const answers=Object.values(v);
      assert.equal(r.value,answers.includes(1)?'Fix before release':answers.includes(0)?'Evidence needed':'Review the pilot');
      assert.equal(m['Failed checks']+m['Still untested']+parseInt(m.Demonstrated),7);
    } else if (key==='quantum') {
      assert.equal(r.value==='Review evidence',!!(v.record===2 && v.owner && v.timeline && v.plan===3 && v.follow));
      assert.equal(m['Planning actions']===0,r.value==='Review evidence');
    } else if (key==='outage') {
      assert.equal(m['Confirmed in store'],v.mode&&!v.amount?1:0);
      assert.equal(m['Promises without a reservation'],!v.mode&&!v.policy?1:0);
    } else if (key==='burst') {
      const arrival=v.load?1000:100, cache=[0,.6,.9][v.hit];
      const backlog=Math.max(0,arrival-arrival*cache-(v.db?500:200))*60;
      assert.equal(m['Unserved after 60 seconds'],backlog.toLocaleString('en-US'));
    } else if (key==='payment') {
      assert.equal(m['Total charged'],!v.retry&&!v.receipt?'$90':'$45');
    } else if (key==='delegation') {
      assert.equal(m['Allowed spend'],v.human===1&&!v.change?(v.limit?'$800':'$80'):'$0');
    } else if (key==='legacy') {
      assert.equal(r.value==='Two writers',v.writer===0 && (v.traffic!==2 || v.late===0));
    }
  }
}

for (const [key,model] of Object.entries(estimates)) {
  for (const limit of ['min','max']) {
    for (const field of model.fields) {
      confirm(key,defaultValues(model,{[field.id]:field[limit]}));numeric++;
    }
    confirm(key,Object.fromEntries(model.fields.map(f=>[f.id,f[limit]])));numeric++;
  }
}
// Check the worked support-desk budget, the point where the value flips, and a zero denominator.
const desk = estimates.ai.presets.find(([,,id])=>id==='desk-4000')[1];
assert.equal(run('ai',desk).value,'$8,112');
assert.equal(run('ai',{...desk,tasks:2000}).value,'−$1,392');
assert.equal(run('ai',{...desk,tasks:2292}).value,'−$4.42');
assert.equal(run('ai',{...desk,tasks:2293}).value,'$0.34');
assert.equal(metrics(run('ai'))['GPT · runtime + dedicated ops'],'$194.40');
assert.equal(metrics(run('ai',{cIn:0,cOut:0}))['Lowest modeled AI cost'],'Claude');
assert.equal(metrics(run('ai',{tasks:150000}))['Lowest modeled AI cost'],'Self-hosted');
assert.equal(metrics(run('ai',{labour:0,setup:0,overhead:0,local:0,ops:0}))['Year-one ROI at lowest AI cost'],'No cost basis');
assert.equal(run('runway',{round:0}).value,'9 months');
const late=run('runway',{receipt:11,round:500000});
assert.equal(late.value,'9 months');
assert.match(late.text,/after the first shortfall/);
assert.equal(late.chart.values[10],-12000);
assert.equal(late.chart.values[11],470000);
assert.equal(run('runway',{cash:12000}).value,'1 month');
assert.equal(run('runway',{cash:0}).value,'0 months');
assert.equal(run('runway',{income:50000}).value,'36+ months');
assert.equal(run('runway',{growth:-100}).chart.values[2],114000);
assert.equal(run('runway',{cash:.3,fixed:.1,income:0,hire:0,infra:0,round:0}).value,'3 months');
assert.equal(run('hosting').value,'$3,020');
assert.equal(run('hosting',{refresh:18000,when:37}).value,'$3,020');
assert.equal(run('hosting',{refresh:18000,when:36}).value,'$14,980');
assert.equal(run('hosting',{refresh:3020}).value,'$0');
assert.equal(run('hosting',{refresh:695,when:33}).metrics.at(-1)[1],'Month 32');
assert.equal(run('hosting',{refresh:1000,when:33}).metrics.at(-1)[1],'Month 34');
// Rounded thirds and exact saturation must not create phantom queue growth.
const spike={rate:100,surge:10,hits:80,writes:0,db:200};
assert.equal(run('capacity',spike).value,'Demand served');
assert.equal(run('capacity',{...spike,hits:70,db:300}).value,'Demand served');
assert.equal(run('capacity',{...spike,hits:100,db:0}).value,'Demand served');
assert.equal(run('capacity',{...spike,hits:100,db:0,writes:.1}).value,'Queue overflow');
const full=run('capacity',{...spike,db:100,buffer:30000});
assert.equal(full.value,'Requests waiting');
assert.equal(metrics(full)['Drain time after spike'],'75 s');
assert.equal(metrics(run('capacity',{nodes:0}))['Drain time after spike'],'Cannot drain');
assert.equal(metrics(run('capacity',{nodes:0,buffer:0}))['Rejected requests'],'120,000');
console.log('13 static examples match. Passed '+discrete+' decision combinations, '+numeric+' numeric boundary cases, presets and worked examples.');
