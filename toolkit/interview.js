(() => {
  if (!window.RUKit) return;
  const el = id => document.getElementById('practice-' + id);
  const keys = ['total', 'rate', 'time'];
  const checks = Array.from(el('rubric').querySelectorAll('input'));
  const scenarios = {
    replay: {
      values: [8, 12, 30],
      labels: ['Recordings', 'Minutes per job', 'Deadline in minutes'],
      brief: el('brief').textContent,
      twist: el('twist').textContent,
      question: el('question').textContent,
      limit: el('limit').textContent,
      approach: el('approach').textContent,
      trade: el('trade').textContent,
      criteria: ['Define when a replay is ready for a viewer.', 'Account for whole jobs per worker before the deadline.', 'Show how a retry avoids publishing the same replay twice.', 'Name a metric that distinguishes slow processing from a long queue.']
    },
    tickets: {
      values: [3000, 30, 15],
      labels: ['Requests', 'Requests per worker per second', 'Deadline in seconds'],
      brief: 'A venue releases the final 100 seats. Each request needs a confirmed hold or a refusal before the deadline. A worker can decide multiple requests per second. How do you stop two fans from claiming the same seat?',
      twist: 'All workers lose the first 5 seconds to startup.',
      question: 'The hold succeeds but the response never reaches the fan. What should a retry return after the hold expires?',
      limit: 'All requests are waiting at the start. The rate includes both holds and refusals. The estimate assumes no retries or shared bottleneck. A busy seat can force workers to wait on one another.',
      approach: 'Give each attempt a stable ID. Have one inventory owner reserve an available seat and record the outcome in the same transaction. On retry, return the existing outcome and current hold state. An expired hold requires a new attempt.',
      trade: 'More capacity at the front door can increase contention at the last seat. Compare lock waits and the time to return a refusal under a burst aimed at one section.',
      criteria: ['State how long a hold lasts and what counts as a response.', 'Calculate decisions per second, including refusals.', 'Demonstrate a single winner for two simultaneous claims.', 'Walk through a lost reply and a retry after expiry.']
    },
    orders: {
      values: [2400, 50, 30],
      labels: ['Queued updates', 'Updates per worker per second', 'Catch-up seconds'],
      brief: 'A warehouse reconnects after an outage. It has a backlog of order changes, some arriving out of sequence. No new orders arrive during catch-up. How do you keep a cancelled order off the truck?',
      twist: 'One extra delivery arrives for every four queued updates. Round the extra count up.',
      question: 'What if the very last cancellation never enters the queue? Decide when a shipment must wait for a fresh check.',
      limit: 'All deliveries are available at the start. Duplicate checks cost the same as ordinary updates. Workers can divide the work evenly. A single busy order or an API limit can reduce throughput.',
      approach: 'Track the last applied revision for each order. Fetch current state when revisions jump. Before dispatch, have the system that owns the order authorize shipment against its current state. Hold the shipment when authorization is uncertain.',
      trade: 'A fresh authorization adds a dependency at dispatch. Measure how many parcels wait during an outage and define a recovery process for each unresolved authorization.',
      criteria: ['Separate delivered messages from distinct order changes.', 'Budget work for duplicate deliveries.', 'Show why a late update cannot undo a cancellation.', 'Explain what stops dispatch when the final event is missing.']
    }
  };
  const memory = {};
  const fmt = n => n.toLocaleString('en-US');
  const units = (n, label) => fmt(n) + ' ' + label + (n === 1 ? '' : 's');
  const workers = n => units(n, 'worker');
  let current, worksheet;
  function capacity(total, rate, deadline, changed) {
    if (current === 'replay') {
      const slots = Math.floor(deadline / rate);
      if (!slots) return ['Deadline out of reach', 'One recording takes ' + units(rate, 'minute') + '. The deadline is ' + units(deadline, 'minute') + '. Shorten the job or extend the deadline before adding workers.'];
      const live = Math.ceil(total / slots);
      return [workers(live + Number(changed)), fmt(deadline) + ' ÷ ' + fmt(rate) + ' leaves ' + fmt(slots) + ' whole ' + (slots === 1 ? 'job' : 'jobs') + ' per worker. Round ' + fmt(total) + ' ÷ ' + fmt(slots) + ' up to get ' + workers(live) + '.' + (changed ? ' Add one worker to cover the outage.' : '')];
    }
    const startup = current === 'tickets' && changed ? 5 : 0;
    const duplicates = current === 'orders' && changed ? Math.ceil(total / 4) : 0;
    const available = deadline - startup;
    if (available <= 0) return ['No time to serve requests', 'Startup takes the entire window or longer. Start workers before opening sales, or negotiate a later deadline.'];
    const perWorker = rate * available;
    const work = total + duplicates;
    const prefix = duplicates ? units(total, 'update') + ' plus ' + fmt(duplicates) + ' repeated ' + (duplicates === 1 ? 'delivery. ' : 'deliveries. ') : startup ? 'Startup leaves ' + units(available, 'second') + '. ' : '';
    return [workers(Math.ceil(work / perWorker)), prefix + 'Each worker can handle ' + fmt(rate) + ' × ' + fmt(available) + ' = ' + units(perWorker, 'attempt') + '. Divide ' + fmt(work) + ' by ' + fmt(perWorker) + ' and round up.'];
  }
  function refresh() {
    const data = scenarios[current];
    const values = keys.map(key => el(key).value);
    const changed = el('change').checked;
    const checked = checks.map(box => box.checked);
    const notes = el('notes').value;
    memory[current] = {values, changed, checked, notes};
    for (const key of keys) {
      if (el(key).validity.valid) el(key).removeAttribute('aria-invalid');
      else el(key).setAttribute('aria-invalid', 'true');
    }
    const valid = keys.every(key => el(key).validity.valid);
    const [result, explanation] = valid ? capacity(...values.map(Number), changed) : ['Check your inputs', 'The estimate needs all three values.'];
    el('round').textContent = changed ? 'With the extra constraint' : 'Minimum capacity';
    el('error').textContent = valid ? '' : 'Use whole numbers from 1 to 1,000,000 in all three fields.';
    if (el('math').textContent !== result) el('math').textContent = result;
    if (el('equation').textContent !== explanation) el('equation').textContent = explanation;
    el('save').disabled = el('copy').disabled = !valid;
    el('status').textContent = '';
    worksheet = [
      '# ' + el('topic').selectedOptions[0].textContent, data.brief,
      data.labels.map((label, i) => '- ' + label + ' — ' + values[i]).join('\n'),
      changed ? 'Extra constraint — ' + data.twist : 'Base case',
      '## ' + result, explanation, data.limit, data.question,
      '## My approach', notes.trim() ? notes.split(/\r?\n/).map(line => '    ' + line).join('\n') : 'Sketch the request path, the first failure and a way to recover.',
      '## Self-review', data.criteria.map((line, i) => '- [' + (checked[i] ? 'x' : ' ') + '] ' + line).join('\n'),
      '## One possible design', data.approach, data.trade
    ].join('\n\n') + '\n';
  }
  function switchTopic() {
    current = el('topic').value;
    const data = scenarios[current];
    const state = memory[current] || {values: data.values, checked: [], notes: '', changed: false};
    ['brief', 'twist', 'question', 'limit', 'approach', 'trade'].forEach(key => { el(key).textContent = data[key]; });
    keys.forEach((key, i) => {
      el(key + '-label').textContent = data.labels[i];
      el(key).value = state.values[i];
    });
    checks.forEach((box, i) => {
      box.checked = !!state.checked[i];
      box.nextElementSibling.textContent = data.criteria[i];
    });
    el('change').checked = state.changed;
    el('notes').value = state.notes;
    el('model').open = false;
    refresh();
  }
  el('topic').addEventListener('change', switchTopic);
  keys.forEach(key => el(key).addEventListener('input', refresh));
  el('notes').addEventListener('input', refresh);
  [...checks, el('change')].forEach(node => node.addEventListener('change', refresh));
  el('defaults').addEventListener('click', () => {
    keys.forEach((key, i) => { el(key).value = scenarios[current].values[i]; });
    el('change').checked = false;
    refresh();
  });
  el('save').addEventListener('click', () => RUKit.download('design-' + current + '.md', worksheet, 'text/markdown'));
  el('copy').addEventListener('click', () => RUKit.copy(worksheet, el('status')));
  [el('topic'), ...keys.map(el)].forEach(field => { field.disabled = false; });
  el('curve').hidden = el('sheet').hidden = false;
  switchTopic();
})();
