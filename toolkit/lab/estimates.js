/* All monetary inputs are illustrative USD amounts. Estimates use the same workload on each path. */
const LabEstimates = (() => {
  'use strict';
  const num = (id,label,initial,max=10000000,min=0,step=1) => ({id,label,initial,min,max,step});
  const cash = (id,label,initial,max) => num(id,label,initial,max,0,.01);
  const pct = (id,label,initial) => num(id,label+' (%)',initial,100,0,.1);
  const fmt = (v,d=2) => v.toLocaleString('en-US',{maximumFractionDigits:d});
  const usd = (v,d=2) => {
    const amount = Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(v)?0:2,maximumFractionDigits:d});
    return (v<0 && !/^0(?:[.]0+)?$/.test(amount)?'−':'')+'$'+amount;
  };
  const fixed = x => Math.round(x * 100) / 100;
  const bars = (unit,items) => ({type:'bars',unit,items});
  const supportDesk = {labour:24,manual:2,review:.75,context:5000,answer:1000,
    gIn:2,gOut:10,cIn:2,cOut:10,overhead:308,setup:7200};
  const ai = {
    title:'AI cost and ROI calculator',heading:'Model a month of work',
    fields:[
      num('tasks','Cases per month',10000,10000000,1),
      cash('labour','Staff cost per hour ($)',30,100000),
      num('manual','Manual minutes per case',4,1440,.1,.1),
      num('review','Review minutes per case',1,1440,0,.01),
      pct('rework','Cases also needing manual work',10),
      num('context','Input tokens per attempt',3000,10000000),
      num('answer','Output tokens per attempt',600,10000000),
      pct('retry','Requests with one extra attempt',20),
      cash('overhead','Shared monthly AI operations ($)',300),
      cash('setup','One-time integration ($)',6000),
      num('gIn','GPT input ($/million)',3,10000,0,.0001),
      num('gOut','GPT output ($/million)',12,10000,0,.0001),
      num('cIn','Claude input ($/million)',3,10000,0,.0001),
      num('cOut','Claude output ($/million)',12,10000,0,.0001),
      cash('local','Self-hosted monthly infrastructure ($)',800),
      cash('ops','Extra self-hosting labour ($/month)',400)
    ],
    presets:[
      ['Desk · 4,000',{...supportDesk,tasks:4000},'desk-4000'],
      ['Desk · 2,000',{...supportDesk,tasks:2000},'desk-2000'],
      ['Heavy review',{review:3,rework:30}],
      ['High volume',{tasks:150000}],['Small pilot',{tasks:500,setup:1000}]
    ],
    run(v) {
      const attempts=v.tasks*(1+v.retry/100);
      const bill=(i,o)=>attempts*(v.context*i+v.answer*o)/1000000;
      const manual=v.tasks*v.manual*v.labour/60;
      const people=v.tasks*(v.review+v.manual*v.rework/100)*v.labour/60;
      const base=people+v.overhead;
      const plans=[['GPT',bill(v.gIn,v.gOut)],['Claude',bill(v.cIn,v.cOut)],['Self-hosted',v.local+v.ops]];
      const monthly=plans.map(([k,c])=>[k,base+c]);
      const total=monthly.map(([k,c])=>[k,fixed(c*12+v.setup)]);
      const best=Math.min(...total.map(r=>r[1]));
      const names=total.filter(r=>r[1]===best).map(r=>r[0]).join(' / ');
      const delta=fixed(fixed(manual*12)-best);
      const annualReturn=best ? fmt(100*delta/best,1)+'%' : 'No cost basis';
      return {label:'Year-one difference vs manual work',value:usd(fixed(delta)),
        chart:bars('Year one · USD',[['Manual',manual*12],...total]),
        metrics:[['Expected model attempts / month',fmt(attempts)],['Manual baseline / month',usd(manual)],
          ['Review + fallback / month',usd(people)], ...plans.map(([k,c])=>[k+' · runtime + dedicated ops',usd(c)]),
          ...monthly.map(([k,c])=>[k+' · all-in per resolved case',usd((c+v.setup/12)/v.tasks,4)]),
          ['Lowest modeled AI cost',names],['Year-one ROI at lowest AI cost',annualReturn]],
        text:(fixed(delta)>0?'The modeled value of staff time released exceeds the added costs.':fixed(delta)<0?'Manual work costs less in this example.':'Year-one costs match in this example.')+
          ' All paths must finish the same cases to the same standard. Use actual price quotes and test whether the team can put the released time to use.',
        actions:total.map(([k,c])=>k+' year one '+usd(c)+' · ROI '+(c?fmt(100*(fixed(manual*12)-c)/c,1)+'%':'unavailable for a zero-cost plan'))};
    }
  };
  const capacity = {
    title:'System design capacity simulator',heading:'Model the traffic spike',
    fields:[
      num('rate','Normal requests / second',200,1000000,1),
      num('surge','Peak multiplier',10,100,1,.1),
      num('seconds','Peak duration (seconds)',60,86400,1),
      pct('writes','Requests that write',20),pct('hits','Read cache hit rate',80),
      num('nodes','API instances',4,100000),
      num('speed','Requests / second per instance',600,1000000),
      num('db','Database operations / second',500,10000000),
      num('buffer','Queue capacity (requests)',20000,1000000000)
    ],
    presets:[['Cold cache',{hits:0}],['More DB capacity',{db:1200}],['Worker outage',{nodes:0}]],
    run({rate,surge,seconds,writes,hits,nodes,speed,db,buffer}){
      // One FIFO waits in front of the system. Requests are a continuous, fixed mix.
      // Keep the tenths-of-percent inputs in integer units until after
      // capacity comparisons. A full queue at the boundary is not overflow.
      const peakTenths=rate*Math.round(surge*10);
      const peak=peakTenths/10;
      const dbShare=1000000-(1000-Math.round(writes*10))*Math.round(hits*10);
      const api=nodes*speed;
      const dbLimited=dbShare>0 && api*dbShare>=db*1000000;
      const denominator=dbLimited?dbShare:1;
      const throughput=dbLimited?db*1000000:api;
      const cap=throughput/denominator;
      const overflowRate=Math.max(0,peakTenths*denominator-throughput*10);
      const excess=overflowRate*seconds/(10*denominator);
      const queued=Math.min(buffer,excess);
      const dropped=Math.max(0,excess-queued);
      const headroom=throughput-rate*denominator;
      const bottleneck=!dbLimited?'API':api*dbShare===db*1000000?'API and database':'Database';
      const work=dropped?buffer*denominator*10:overflowRate*seconds;
      const drain=!queued?'No backlog':headroom<=0?'Cannot drain':fmt(Math.ceil(work/(headroom*10)))+' s';
      return {label:'At the end of the spike',value:dropped>0?'Queue overflow':queued?'Requests waiting':'Demand served',
        chart:bars('Requests per second',[['Normal',rate],['Peak',peak],['Served',Math.min(cap,peak)]]),
        metrics:[['Peak database demand',fmt(peakTenths*dbShare/10000000)+' ops/s'],['Maximum throughput',fmt(cap)+' req/s'],['Limiting resource',bottleneck],
          ['Queued requests',fmt(queued)],['Rejected requests',fmt(dropped)],['Drain time after spike',drain]],
        text:(dropped?'Rejected work needs an explicit retry or rejection policy. ':'')+
          (headroom<0?'Even normal traffic exceeds capacity.':headroom===0?'There is no spare capacity to clear a backlog.':queued?'Spare capacity after the peak clears the queue. Try a longer peak before committing to the buffer.':'Demand fits this average service rate. Test cache misses and latency with a real workload.')};
    }
  };
  const runway = {
    title:'Startup runway simulator',heading:'Plan the next 36 months',
    fields:[
      cash('cash','Opening cash ($)',150000,1000000000),
      cash('income','Monthly collections ($)',12000),
      cash('fixed','Payroll and overhead ($/month)',21000),
      cash('infra','Infrastructure ($/month)',3000),
      num('growth','Monthly change in collections (%)',0,25,-100,.1),
      cash('hire','Added payroll ($/month)',6000),
      num('start','First month of added payroll',4,36,1),
      cash('round','One-off funding ($)',50000,1000000000),
      num('receipt','Month funds arrive',8,36,1)
    ],
    presets:[['No funding',{round:0}],['Delay hiring',{start:12}],['Collections fall',{growth:-5}]],
    run(v){
      const cents=d=>Math.round(d*100);
      function project(hire,round) {
        let balance=cents(v.cash);
        const values=[balance/100];
        for(let m=1;m<=36;m++){
          // A negative close is a shortfall. Later cash cannot undo a missed obligation.
          if(m===v.receipt) balance+=cents(round);
          balance+=cents(v.income*(1+v.growth/100)**(m-1));
          balance-=cents(v.fixed)+cents(v.infra)+(m>=v.start?cents(hire):0);
          values.push(balance/100);
        }
        const gap=values.findIndex(x=>x<0);
        return {values,gap,months:gap===-1?'36+ months':(gap-1)+(gap===2?' month':' months')};
      }
      const plan=project(v.hire,v.round),base=project(0,0),without=project(v.hire,0);
      const gap=plan.gap;
      const low=Math.min(...plan.values);
      return {label:'Full months without a cash shortfall',value:plan.months,
        chart:{type:'spark',unit:'Month-end cash · USD',values:plan.values,compare:base.values},
        metrics:[['No new hire or funding',base.months],['Hiring without funding',without.months],
          ['First shortfall',gap===-1?'None through month 36':'Month '+gap+' · '+usd(-plan.values[gap])],
          ['Month 12 balance',usd(plan.values[12])],['Lowest balance incl. opening',usd(low)]],
        text:(gap!==-1 && v.receipt>gap && v.round?'Funding arrives after the first shortfall. ':'')+
          (gap!==-1?'Negative balances show unmet cash needs. Later recovery assumes those bills could be covered.':'All 36 month-end balances are nonnegative. Test late receipts and a month of higher costs before relying on this scenario.'),
        actions:['Month-end cash for months 1–36, including any shortfalls',...Array.from({length:6},(_,i)=>
          'Months '+(i*6+1)+'–'+(i*6+6)+' · '+plan.values.slice(1+i*6,7+i*6).map(x=>usd(x)).join(' / '))]};
    }
  };
  const hosting = {
    title:'Cloud vs self-hosting cost calculator',heading:'Compare equivalent capacity',
    fields:[
      num('months','Comparison period (months)',36,60,1),
      cash('wage','Operations cost per hour ($)',55,100000),
      cash('cloud','Cloud compute and storage ($/month)',2100),
      cash('traffic','Cloud traffic and support ($/month)',400),
      num('managed','Cloud staff hours / month',10,100000,0,.1),
      cash('start','Cloud setup ($)',2000),
      cash('hardware','Hardware purchase and setup ($)',24000),
      cash('rack','Hosting, power and network ($/month)',700),
      cash('service','Licences, backup and spares ($/month)',280),
      num('team','Self-hosted staff hours / month',25,100000,0,.1),
      cash('refresh','One replacement purchase ($)',0),
      num('when','Replacement month',36,60,1)
    ],
    presets:[['More on-call time',{team:55}],['Short contract',{months:12}],['Hardware refresh',{refresh:18000,when:30}]],
    run(v){
      const cloud=v.cloud+v.traffic+v.managed*v.wage;
      const rack=v.rack+v.service+v.team*v.wage;
      const total=fixed(v.start+cloud*v.months);
      const local=fixed(v.hardware+rack*v.months+(v.when<=v.months?v.refresh:0));
      const delta=fixed(total-local);
      let cross=0;
      for(let m=1;m<=v.months;m++){
        if(fixed(v.hardware+rack*m+(v.when<=m?v.refresh:0)) < fixed(v.start+cloud*m)) {if(!cross)cross=m;}
        else cross=0;
      }
      return {label:delta===0?'Difference at month '+v.months:(delta>0?'Self-hosting':'Cloud')+' costs less over '+v.months+(v.months===1?' month':' months'),value:usd(Math.abs(delta)),
        chart:bars('Total spend · USD',[['Cloud',total],['Self-hosted',local]]),
        metrics:[['Cloud recurring / month',usd(cloud)],['Self-hosted recurring / month',usd(rack)],
          ['Cloud total',usd(total)],['Self-hosted total',usd(local)],
          ['Self-hosting stays cheaper through period end from',cross?'Month '+cross:'No such month']],
        text:'The comparison includes staff time and '+(v.refresh&&v.when<=v.months?'a hardware replacement in month '+v.when:'no replacement charge in this period')+
          '. Check redundancy, response times and restore tests before treating the two bids as equivalent.'};
    }
  };
  return {ai,capacity,runway,hosting};
})();
if (typeof module !== 'undefined') module.exports = LabEstimates;
