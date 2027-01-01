/* Synthetic rehearsals. The same functions supply the initial HTML and the interactive results. */
const LabDecisions = (() => {
  'use strict';
  const choice = (id, label, options, initial = 0) => ({ id, label, options, initial });
  const n = x => x.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const flow = (...nodes) => ({ type: 'path', nodes });
  const pct = (a,b) => Math.round(100*a/b);
  const migration = {
    title: 'Database migration simulator',
    heading: 'Rehearse the switch',
    fields: [
      choice('map', 'Import two proposals', ['Swap the project IDs', 'Keep the original owners', 'Drop the second proposal']),
      choice('write', 'Writes during the copy', ['B17 on original only', 'No writes', 'B17 on both systems']),
      choice('catchup', 'Before switching traffic', ['Trust the initial copy', 'Reconcile and freeze writes']),
      choice('response', 'Order B18 lands after cutover', ['Route back immediately', 'Freeze, replay and verify', 'Write only to target'])
    ],
    presets: [
      ['Clean fallback', {map:1,write:0,catchup:1,response:1}],
      ['Lost order', {map:1,write:1,catchup:0,response:0}],
      ['Dual writes', {map:1,write:2,catchup:0,response:2}]
    ],
    run({map,write,catchup,response}) {
      const owners = [['Tote','Apron'],['Apron','Tote'],['Apron','Missing']][map];
      const bad = (owners[0] !== 'Apron' ? 1 : 0) + (owners[1] !== 'Tote' ? 1 : 0);
      const lag = write === 0 && !catchup;
      const conflict = write === 2 && !catchup;
      const hold = bad || lag || conflict;
      const lost = !hold && response === 0;
      const reasons = [];
      if (bad) reasons.push(map === 0 ? 'Both rows arrived, but each customer would see the other project’s proposal. Repair the ID map and retest access as each owner.' : 'P-24 never arrived. Restore the missing proposal and repeat the comparison.');
      if (lag) reasons.push('Order B17 exists only on the original system. Freeze writes and replay it once before directing customers to the copy.');
      if (conflict) reasons.push('B17 was accepted twice. Reconcile both receipts and any external effects before switching.');
      if (lost) reasons.push('The original store cannot see B18. Block new writes, reconcile B18 and verify the receipt before reopening.');
      if (!reasons.length) reasons.push(response === 1 ? 'The original system now contains all accepted orders once. Check inventory and receipts before reopening it.' : 'Keep the original read-only. Verify receipts and inventory on the new system before retiring it.');
      return {
        label:'Release decision', value:hold ? 'Hold cutover' : lost ? 'Stop rollback' : response === 1 ? 'Return to original' : 'Stay on target',
        chart:flow(['Source','2 rows'],['Import',map===2?'1 row':'2 rows'],['Ownership',bad ? bad+' failed' : 'Matches'],['Switch',hold?'Held':lost?'Unsafe':response===1?'Back':'Target']),
        metrics:[['P-17 · expected Apron',owners[0]],['P-24 · expected Tote',owners[1]],
          ['B17 · during copy',write===1?'No write':lag?'Target missing':conflict?'Two receipts':'Reconciled once'],
          ['B18 · after switch',hold?'Switch held':lost?'Missing on return':response===1?'Copied back once':'On target only']],
        text:reasons.join(' ')
      };
    }
  };
  const agent = {
    title:'AI agent security playground',
    heading:'Set the refund policy',
    fields:[
      choice('role','Permission granted to the agent',['Read orders','Draft refunds','Submit approved refunds'],2),
      choice('task','Requested action',['Read this order','Draft a refund','Issue a refund'],2),
      choice('account','Customer boundary',['Same workspace','Another workspace']),
      choice('approval','Review record',['No approval','Approved for this request','Order changed since approval','Approval already used']),
      choice('state','Current order state',['Paid and refundable','Refund already recorded'])
    ],
    presets:[['Approved refund',{approval:1}],['Stale approval',{approval:2}],['Wrong account',{account:1,approval:1}]],
    run({role,task,account,approval,state}) {
      const checks = [
        [!account,'Deny access','The order belongs to another workspace. Stop before returning any details. A reviewer cannot override the customer boundary.'],
        [role>=task,'Deny action','This permission only covers a less powerful operation. Return the request to an authorized person.'],
        [task===0||!state,'Already refunded','A current lookup shows a completed refund. Use the original receipt and suppress the repeat.'],
        [task!==2||approval===1,['Ask for review','','Review again','Block reuse'][approval],
          ['The agent may propose a refund. An authorized reviewer must confirm this exact request first.','','The approved order version no longer matches. Present the change and require a fresh decision.','A used approval cannot authorize another payment. Reconcile against the original request.'][approval]]
      ];
      const failed = checks.findIndex(c=>!c[0]);
      const pass = failed === -1;
      const states = ['Workspace','Scope','Order','Approval'].map((k,i)=>[k,
        !pass && i>failed ? 'Skipped' : i===failed ? 'Stop' : (i===3 && task!==2 || i===2 && !task) ? 'N/A' : 'Pass']);
      return {
        label:'Policy decision',value:pass ? ['Read only','Draft only','Allow once'][task] : checks[failed][1],
        chart:flow(...states),metrics:[['Order details accessible',account?'No':'Yes'],['New refund permitted',pass&&task===2?'One':'None'],
          ['Decision log',pass?['Read recorded','Draft recorded','Approval consumed'][task]:'Stop at '+states[failed][0].toLowerCase()]],
        text:pass ? ['Return only the fields needed for the support task. The operation makes no changes.','Keep the proposed amount in a draft. The payments system receives no instruction.','Reserve the approval and request ID together. A repeat should retrieve the recorded outcome. This exercise never sends money.'][task] : checks[failed][2]
      };
    }
  };

  const checks = (questions) => questions.map(([id,label])=>choice(id,label,['Untested','Failed','Demonstrated']));
  const readiness = {
    title:'AI-built MVP production readiness assessment',heading:'What has the team proved?',
    fields:checks([
      ['accounts','Two test accounts see only their own records'],
      ['repeat','A repeated order produces one receipt'],
      ['secret','A reviewer checked the build for exposed secrets'],
      ['restore','A restore rehearsal preserved accepted orders'],
      ['fallback','The workflow still works if the AI service stops'],
      ['trace','An operator can trace a failed request'],
      ['owner','A second engineer can deploy and revert the build']
    ]),
    presets:[['Demo only',{accounts:2,repeat:1}],['Handover gap',{accounts:2,repeat:2,secret:2,restore:2,fallback:2,trace:2,owner:1}]],
    run(v) {
      const open = readiness.fields.filter(f=>v[f.id]!==2);
      const failed = open.filter(f=>v[f.id]===1);
      const proof = {
        accounts:'Use two fictional tenants. Confirm access is refused across the boundary, including downloads.',
        repeat:'Submit the same test order twice and account for each receipt and inventory change.',
        secret:'Have an authorized engineer review the client bundle, configuration and logs. Keep any secrets out of this worksheet.',
        restore:'Recover an isolated copy, then reconcile a known order with its receipt.',
        fallback:'Turn off the model in a test environment and complete a task through the manual route.',
        trace:'Trace a failed job from its request ID to a support decision without logging private inputs.',
        owner:'Give a second engineer the release instructions and observe an unaided rollback.'
      };
      const order=[...failed,...open.filter(f=>!failed.includes(f))];
      return {label:'Release review',value:failed.length?'Fix before release':open.length?'Evidence needed':'Review the pilot',
        chart:{type:'checks', nodes:readiness.fields.map(({id},i)=>['0'+(i+1),['Open','Fail','Pass'][v[id]]])},
        metrics:[['Demonstrated',7-open.length+' of 7'],['Failed checks',failed.length],['Still untested',open.length-failed.length]],
        text:order.length ? proof[order[0].id] : 'Take the evidence to the release owner. Passing seven rehearsals cannot establish production safety by itself.',
        actions:order.slice(1).map(f=>proof[f.id])};
    }
  };
  const quantum = {
    title:'Post-quantum readiness assessment',heading:'Map one dependency',
    fields:[
      choice('use','Where is it used?',['Network connections','Software signing','Encrypted archives','Partner integration']),
      choice('record','Dependency inventory',['Not recorded','Component identified','Version and use recorded']),
      choice('owner','Accountable team',['Unknown','Internal team','Supplier + internal lead']),
      choice('timeline','How long does the information or trust matter?',['Unknown','Short-lived','Several years']),
      choice('plan','Update or replacement path',['Unknown','Roadmap documented','Compatibility test planned','Test and fallback rehearsed']),
      choice('follow','Decision date and follow-up',['Not assigned','Owner and review date agreed'])
    ],
    presets:[['Vendor gap',{use:3,record:2,owner:2,timeline:2,plan:0}],['Pilot review',{use:1,record:2,owner:1,timeline:2,plan:2,follow:1}]],
    run({use,record,owner,timeline,plan,follow}) {
      const areas = ['Where do connections terminate, including managed gateways?','Which installed clients must still verify an update?','Which teams must read historical copies, including backups?','Which partner controls change windows and compatibility tests?'];
      const work = [];
      if (!owner) work.push('Name the team responsible for the dependency and its replacement.');
      if (record<2) work.push('Document the component, version, purpose and dependency boundary in a private inventory.');
      if (!timeline) work.push('Ask the data or product owner how long records or signatures must remain useful.');
      if (timeline===2 && plan<3) work.push('Put long-lived dependencies on the next planning agenda. Confirm support over the whole operating life.');
      if (!plan) work.push(owner===2?'Ask the supplier for its support roadmap and test environment.':'Identify a supported update path and the systems that must change together.');
      if (plan===1) work.push('Arrange a compatibility trial in a test environment and agree on a fallback.');
      if (plan===2) work.push('Rehearse a mixed-version rollout and the return path. Document what failed.');
      if (!follow) work.push('Assign a review date. Record the evidence that would change the decision.');
      const next = !owner||record<2||!timeline ? 'Fill inventory gaps' : !plan ? 'Clarify support' : plan<3 ? 'Test compatibility' : !follow?'Schedule review':'Review evidence';
      return { label:'Next action',value:next,chart:flow(['Record',record===2?'Known':'Open'],['Owner',owner?'Known':'Open'],['Lifetime',timeline?'Known':'Open'],['Trial',plan===3?'Done':'Open']),
        metrics:[['Planning actions',work.length],['Change lead', ['Unassigned','Internal team','Supplier + team'][owner]],['Follow-up',follow?'Scheduled':'Open']],
        text:areas[use]+' '+(work.shift()||'Keep the evidence up to date as supported versions change. This exercise cannot certify readiness.'),actions:work };
    }
  };

  // The five workbench exercises isolate one decision at a time.
  function drill(title, fields, evaluate) {
    return {title,heading:'Choose a response',fields,presets:[],run(v) {
      const [value, nodes, metrics, text]=evaluate(v);
      return {label:'Simulated outcome',value,chart:flow(...nodes),metrics,text};
    }};
  }
  const outage=drill('Database outage',[
    choice('mode','Inventory database',['Offline','Online']),
    choice('policy','When the store is offline',['Accept from cache','Pause checkout','Join a waiting list']),
    choice('amount','Actual stock',['One left','Sold out'])
  ],({mode,policy,amount})=>{
    const book=mode ? !amount : policy===0;
    const queue=!mode&&policy===2;
    return [mode?(book?'Seat confirmed':'Sold out'):book?'Unverified promise':queue?'Request pending':'Sales paused',
      [['Listing','1 cached'],['Database',mode?'Online':'Offline'],['Order',queue?'Waiting':book?'Accepted':'Stopped']],
      [['Confirmed in store',mode&&book?1:0],['Promises without a reservation',book&&!mode?1:0],['Pending requests',queue?1:0]],
      mode?'The checkout checks current stock in one reservation transaction. A stale listing cannot override that decision.':
      book?'The page promised a seat without reserving it. If the last seat sold elsewhere, two people now expect it.':
      queue?'A reference number acknowledges interest. Recheck availability before confirming when the database returns.':'The catalogue stays readable. The customer cannot buy until reservations are available.'];
  });
  const burst=drill('Tenfold traffic spike',[
    choice('load','Requests per second',['100 baseline','1,000 during a launch'],1),
    choice('hit','Read cache hit rate',['0%','60%','90%'],1),
    choice('db','Database reads per second',['200','500'])
  ],({load,hit,db})=>{
    const incoming=load?1000:100,reads=Math.round(incoming*[1,.4,.1][hit]),capacity=db?500:200,late=Math.max(0,reads-capacity);
    return [late?'Queue growing':'Within capacity',[['Arrivals',n(incoming)+'/s'],['Cache',n(incoming-reads)+'/s'],['Reads',n(reads)+'/s'],['Queue','+'+late+'/s']],
      [['Unserved after 60 seconds',n(late*60)],['Read capacity left',n(Math.max(0,capacity-reads))+'/s']],
      late?'Cache misses exceed the database budget. Try a higher hit rate or add capacity, then consider what happens with an empty cache.':'All reads fit this simplified budget. A cold cache or a change to the write mix could reverse that result.'];
  });
  const payment=drill('Duplicate payment retry',[
    choice('receipt','First attempt',['Paid, response lost','Processor never received it']),
    choice('retry','What does checkout do?',['Retry as a new payment','Reuse the same request key','Look up payment status first'])
  ],({receipt,retry})=>{
    const duplicate=!receipt&&!retry;
    return [duplicate?'Charged twice':'One charge',[['Order','1 basket'],['First try',receipt?'Missed':'Paid'],['Retry',retry===0?'New':retry===1?'Same ID':'Lookup'],['Ledger',duplicate?'2 paid':'1 paid']],
      [['Basket total','$45'],['Total charged',duplicate?'$90':'$45'],['Excess',duplicate?'$45':'$0']],
      duplicate?'Both attempts succeeded under separate identities. Reconcile the second charge before making any further request.':retry===1?'This processor remembers a completed request within the test window. The same key and parameters identify one purchase.':retry===2?'Here the status lookup is definitive. If status is unknown, keep the order pending and reconcile it.':'The first attempt never reached the processor. This outcome depends on that fact. Try losing the response after a successful charge.'];
  });
  const delegation=drill('AI request for approval',[
    choice('limit','Draft purchase',['$80 order','$800 order'],1),
    choice('human','Reviewer response',['Pending','Approves the original draft','Declines']),
    choice('change','At execution',['Same amount','Amount increased'])
  ],({limit,human,change})=>{
    const result=human===2?'Declined':change?'New review needed':human===1?'Approved once':'Hold for review';
    const ok=result==='Approved once';
    return [result,[['Draft',limit?'$800':'$80'],['Review',['Open','Yes','No'][human]],['Version',change?'Changed':'Same'],['Order',ok?'Allowed':'Held']],
      [['Approval required','All purchases'],['Allowed spend',ok?limit?'$800':'$80':'$0']],
      change&&human!==2?'Approval is bound to the original amount. A new draft needs a separate decision.':ok?'The buyer approved this version. Record one authorization and suppress repeats.':'A draft carries no purchasing authority. Keep the decision with the budget holder.'];
  });
  const legacy=drill('Live application migration',[
    choice('traffic','Share using the new dashboard',['10%','50%','100%']),
    choice('writer','Booking writes',['Separate stores','One shared booking service']),
    choice('late','Old tab still open',['Submits after the switch','No late submission'])
  ],({traffic,writer,late})=>{
    const mixed=traffic<2||!late, conflict=!writer&&mixed;
    return [conflict?'Two writers':'One active writer',[['Rollout',['10%','50%','100%'][traffic]],['Old path',mixed?'Active':'Quiet'],['Stores',conflict?'2 active':'1 active']],
      [['Can bookings diverge?',conflict?'Yes':'No split here'],['Can an old tab write?',late?'No late write tested':'Yes']],
      conflict?'Two dashboards can reserve the last room independently. Route both through one reservation rule before widening the rollout.':writer?'Both paths use the same reservation rule. Verify old clients and in-flight requests before retiring the old page.':'With no old request the split is invisible. Enable the late submission and check again before retiring the original store.'];
  });
  return {migration,agent,readiness,quantum,outage,burst,payment,delegation,legacy};
})();
if (typeof module !== 'undefined') module.exports = LabDecisions;
