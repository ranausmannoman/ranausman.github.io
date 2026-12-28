(() => {
  if (!window.RUKit) return;
  const get = id => document.getElementById('split-' + id);
  const checks = [
    ['writes', 'Write ownership', 'Trace a full day of writes, including scheduled imports. Route changes through one module and verify that no other code still writes directly to its records.'],
    ['atomic', 'Separate commits', 'Pause after the first commit in a test environment. Can a customer see an impossible state? Keep the transaction together until you can finish or undo the work safely.'],
    ['version', 'Independent rollback', 'Run the current caller against the previous module version, then reverse the pair. Check both the response and the stored result.'],
    ['owner', 'Operational ownership', 'Give the proposed service owner an alert from a rehearsal. Time how long it takes to identify the fault, restore service and reconcile any unfinished work.']
  ];
  const fields = ['pressure', 'trial', ...checks.map(([key]) => key)];
  const shortTest = {
    delay: 'Give the module a separate test suite and a release switch. Over the next three fixes, measure the time from approval to production and record what still blocked each release.',
    failure: 'Put the failing work in a separate worker pool with a concurrency limit. In a rehearsal, stop that pool and compare errors on the unaffected path with a normal run.',
    slow: 'Measure time waiting and time running separately. Replay the same batch with twice the workers. If one job exceeds the deadline even on an idle worker, profile that job first.'
  };
  const start = [get('title').textContent, get('reason').textContent, get('test').textContent];

  function advice(values) {
    const {pressure, trial} = values;
    if (!pressure) return start;
    if (pressure === 'none' || trial === 'no') return [
      'Keep a modular monolith',
      trial === 'no' ? 'The smaller change met your target. You already have a working baseline.' : 'There is no recurring cost to weigh against a separate deployment and another on-call responsibility.',
      'Choose a trigger for reopening the decision. For example, log the next three releases and agree how much delay from unrelated work would justify a review.'
    ];
    if (pressure === 'slow') return [
      'Keep one release and test capacity',
      trial === 'yes' ? 'The first fix missed the target. A growing queue alone cannot tell you whether the delay comes from processing time, a shared resource or too few workers.' : 'The queue can run in a separate process while the code still ships together.',
      shortTest.slow
    ];
    if (!trial) return [
      'Test a smaller change first',
      'A new service adds another deployment and another place where a request can fail. Check whether one change inside the application removes the recurring cost.',
      shortTest[pressure]
    ];
    const blocker = checks.find(([key]) => values[key] === 'no') || checks.find(([key]) => !values[key]);
    if (blocker) return [
      values[blocker[0]] ? 'Keep the module together for now' : 'Verify the boundary first',
      'The original problem survived a smaller change. ' + blocker[1] + ' still needs attention before this module can run independently.',
      blocker[2]
    ];
    return [
      'Pilot one independent service',
      'The problem persisted after a smaller change and all four checks passed. Limit the trial to one module and keep a tested route back.',
      pressure === 'delay'
        ? 'Rehearse a release and rollback with the existing caller. Compare approval-to-release time and recovery time with the last three fixes. Stop if either version requires changing the caller.'
        : 'In a rehearsal, take the pilot service offline during a representative load. Compare unrelated request failures with the previous incident. Stop if failures still spread or any accepted work is lost.'
    ];
  }

  const status = get('status');
  const state = key => ({yes: 'Ready', no: 'Blocked'})[get(key).value] || 'Open';
  const answer = key => get(key).value ? get(key).selectedOptions[0].textContent : 'Open';
  let markdown;
  function update() {
    const values = Object.fromEntries(fields.map(key => [key, get(key).value]));
    const [title, reason, test] = advice(values);
    get('title').textContent = title;
    get('reason').textContent = reason;
    get('test').textContent = test;
    const count = fields.filter(key => values[key]).length;
    get('count').textContent = 'Decision brief · ' + count + ' of 6 answered';
    get('export').hidden = count === 0;
    get('list').replaceChildren(...checks.map(([key, label]) => {
      const row = document.createElement('li');
      const flag = document.createElement('span');
      flag.textContent = state(key);
      row.append(label, flag);
      return row;
    }));
    markdown = ['# ' + title, reason, '## Next experiment', test, '## Review notes',
      fields.map(key => '- ' + get(key).parentElement.firstChild.textContent.trim() + ' ' + answer(key)).join('\n'),
      '## Checks before a pilot',
      checks.map(([key, label, experiment]) => '- ' + label + ' — ' + state(key) + (values[key] === 'yes' ? '' : '. ' + experiment)).join('\n'),
      '## Decision owner and review date', 'Record the baseline, the result of the experiment and when to revisit it.'
    ].join('\n\n') + '\n';
    status.textContent = '';
  }
  function apply(inputs) {
    fields.forEach((key, i) => { get(key).value = inputs[i] || ''; });
    update();
  }
  fields.forEach(key => {
    get(key).disabled = false;
    get(key).addEventListener('change', update);
  });
  get('example').addEventListener('click', () => apply(['slow', '', 'yes', 'yes', 'yes', 'yes']));
  get('clear').addEventListener('click', () => apply([]));
  get('save').addEventListener('click', () => RUKit.download('service-boundary-review.md', markdown, 'text/markdown'));
  get('copy').addEventListener('click', () => RUKit.copy(markdown, status));
  get('presets').hidden = get('gates').hidden = false;
  update();
})();
