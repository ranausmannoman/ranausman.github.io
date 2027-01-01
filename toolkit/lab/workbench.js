/* Static examples use these same renderers. Only fixed, public examples can be linked. Never store visitor inputs. */
const Workbench = (() => {
  'use strict';
  const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const number = v => v.toLocaleString('en-US',{maximumFractionDigits:2});
  function figure(chart) {
    if (chart.type === 'spark') {
      const all = [...chart.values,...chart.compare,0];
      const lo = Math.min(...all), hi = Math.max(...all);
      const y = v => (105-(v-lo)/(hi-lo||1)*96).toFixed(2);
      const points = v => v.map((val,i)=>(i*10)+','+y(val)).join(' ');
      return '<div class="lab-plot"><div class="lab-key">Cash · <b>Plan</b> / <span>Base without hire or funding</span></div>' +
        '<svg aria-hidden="true" viewBox="-3 0 366 113" fill="none" stroke-width="2.5"><path stroke="var(--ink-3)" stroke-width="1" d="M0 '+y(0)+'h360"/>'+
        '<polyline stroke="var(--ink-2)" stroke-dasharray="4 4" points="'+points(chart.compare)+'"/>'+
        '<polyline stroke="var(--accent)" points="'+points(chart.values)+'"/></svg>'+
        '<div class="lab-scale"><span>Start</span><span>12</span><span>24</span><span>36 mo</span></div></div>';
    }
    if (chart.type === 'bars') {
      const max = Math.max(1,...chart.items.map(a=>a[1]));
      return '<div class="lab-bars"><div class="lab-key">'+escape(chart.unit)+'</div>'+chart.items.map(([k,v])=>
        '<div><span>'+escape(k)+'</span><svg viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="9" fill="var(--line)"/>'+
        '<rect width="'+(100*v/max).toFixed(3)+'" height="9" fill="currentColor"/></svg><b>'+number(v)+'</b></div>').join('')+'</div>';
    }
    return '<ol class="lab-path '+chart.type+'" role="list">'+chart.nodes.map(([name,state])=>
      '<li><span>'+escape(name)+'</span><i aria-hidden="true"></i><b>'+escape(state)+'</b></li>').join('')+'</ol>';
  }
  function result(r) {
    return '<p class="lab-key">'+escape(r.label)+'</p><h3 class="lab-reading">'+escape(r.value)+'</h3>'+figure(r.chart)+
      '<p class="lab-meaning">'+escape(r.text)+'</p><dl class="lab-metrics">'+r.metrics.map(([k,v])=>'<div><dt>'+escape(k)+'</dt><dd>'+escape(v)+'</dd></div>').join('')+'</dl>'+
      (r.actions?.length?'<ul class="lab-details">'+r.actions.map(a=>'<li>'+escape(a)+'</li>').join('')+'</ul>':'');
  }
  function defaultValues(model,overrides={}) {
    return Object.fromEntries(model.fields.map(f=>[f.id,overrides[f.id]??f.initial]));
  }
  function report(model,v,r,url,scope) {
    const lines=['# '+model.title,'',scope,'',url,'','## Inputs','',
      ...model.fields.map(f=>'- '+f.label+' — '+(f.options ? f.options[v[f.id]] : v[f.id])),
      '','## '+r.label,'',r.value,'',r.text,''];
    if (r.chart.nodes) lines.push(r.chart.nodes.map(a=>a.join(' · ')).join(' → '),'');
    if (r.chart.items) lines.push(r.chart.unit,'',...r.chart.items.map(([k,a])=>'- '+k+' — '+number(a)),'');
    lines.push(...r.metrics.map(a=>'- '+a.join(' — ')),'',...(r.chart.type==='spark'?[]:r.actions||[]).map(a=>'- '+a),'');
    if (r.chart.type==='spark') {
      lines.push('## Projected balances (USD)','','Month | Plan | Without hire or funding','---|---:|---:',
        ...r.chart.values.map((a,i)=>[i,a.toFixed(2),r.chart.compare[i].toFixed(2)].join(' | ')),'');
    }
    lines.push('See the linked exercise for assumptions and limits. This is an illustrative scenario.','');
    return lines.join('\n')+'\n';
  }
  function bind(box, model) {
    const key=box.dataset.model;
    const inputs=model.fields.map(f=>box.querySelector('#'+key+'-'+f.id));
    const display=box.querySelector('.lab-data');
    const alert=box.querySelector('.lab-message');
    const save=box.querySelector('[data-save]');
    const output=box.querySelector('.lab-output');
    let current, last;
    const presets=[...box.querySelectorAll('[data-preset]')];
    function update(message='',active=null) {
      for (const button of presets) {
        if (button===active) button.setAttribute('aria-current','true');
        else button.removeAttribute('aria-current');
      }
      const errors=[],values={};
      model.fields.forEach((f,i)=>{
        const input=inputs[i];
        const val=Number(input.value);
        const invalid=input.value==='' || !Number.isFinite(val) || !input.validity.valid ||
          (f.options ? !Number.isInteger(val)||!f.options[val] : val<f.min || val>f.max ||
            Math.abs(Math.round(val/f.step)-val/f.step)>.00001);
        if (f.options) input.nextElementSibling.textContent=f.options[val]||'Select an option';
        const help=box.querySelector('#'+input.id+'-error');
        input.setAttribute('aria-invalid',String(invalid));
        help.hidden=!invalid;
        if(invalid) errors.push(f.label);
        values[f.id]=val;
      });
      const invalid=errors.length>0;
      save.disabled=invalid;
      display.hidden=invalid;
      box.querySelector('.lab-invalid').hidden=!invalid;
      if (invalid) {
        alert.textContent='Check '+errors.join(', ')+'. Results paused.';
        current=null;
        return;
      }
      current=values;
      last=model.run(values);
      // Only fixed strings from the model and validated numbers enter the renderer.
      display.innerHTML=result(last);
      alert.textContent=message+last.label+' · '+last.value+'.';
    }
    function load(overrides,text,button) {
      const values=defaultValues(model,overrides);
      model.fields.forEach((f,i)=>{inputs[i].value=String(values[f.id]);});
      update(text,button);
    }
    for (const input of inputs) {
      input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>update());
    }
    function selectExample(b) {
      const [name,options]=model.presets[Number(b.dataset.preset)];
      load(options,name+' example loaded. ',b);
    }
    for(const b of presets) b.addEventListener('click',()=>selectExample(b));
    box.querySelector('[data-reset]').addEventListener('click',()=>load({},'Example restored. '));
    save.addEventListener('click',()=>{
      if(!current) return;
      const url=document.querySelector('link[rel=canonical]').href+(box.dataset.section?'#'+key:'');
      const text=report(model,current,last,url,box.querySelector('.lab-scope').textContent);
      window.RUKit.download('architecture-'+key+'.md',text,'text/markdown;charset=utf-8');
      alert.textContent='Markdown download requested.';
    });
    box.querySelector('[data-show]').addEventListener('click',()=>{
      output.focus({preventScroll:true});
      output.scrollIntoView({block:'start',behavior:'instant'});
    });
    box.querySelector('fieldset').disabled=false;
    const example=presets.find(b=>b.id && '#'+b.id===location.hash);
    if (example) selectExample(example);
    else update();
    box.querySelector('[data-reset]').disabled=false;
    box.querySelector('[data-show]').disabled=false;
    box.classList.add('is-ready');
    window.addEventListener('pageshow',e=>{if(e.persisted) update();});
  }
  if (typeof document !== 'undefined' && window.RUKit) {
    const models = {...(typeof LabDecisions==='undefined'?{}:LabDecisions),...(typeof LabEstimates==='undefined'?{}:LabEstimates)};
    for(const box of document.querySelectorAll('[data-model]')) if(models[box.dataset.model]) bind(box,models[box.dataset.model]);
  }
  return {result,defaultValues,report};
})();
if(typeof module !== 'undefined') module.exports=Workbench;
