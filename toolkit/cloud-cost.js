(() => {
  if (!window.RUKit) return;
  const get = id => document.getElementById(id);
  const inputs = [...get('cost-model').querySelectorAll('input')];
  const currency = get('money');
  let summary = '';
  function update() {
    summary = '';
    get('cost-status').textContent = '';
    inputs.forEach(field => field.removeAttribute('aria-invalid'));
    const [old, cloud, ops, kept, move, both] = inputs.map(field => field.valueAsNumber);
    const bad = inputs.find(field => !field.validity.valid || !Number.isSafeInteger(field.valueAsNumber));
    let hint = '';
    if (bad) {
      bad.setAttribute('aria-invalid', 'true');
      hint = bad.id === 'both' ? 'Use 0 to 12 whole months.' : 'Enter a whole amount between 0 and 100 billion for each cost.';
    } else if (kept > old) {
      get('kept').setAttribute('aria-invalid', 'true');
      hint = 'The part of your current cost that stays cannot exceed the current monthly total.';
    }
    get('cost-error').textContent = hint;
    get('balance').hidden = !!hint;
    get('cost-empty').hidden = !hint;
    if (hint) get('cost-empty').textContent = 'Correct the highlighted inputs for a comparison.';
    if (hint) return;
    const money = n => currency.value + ' ' + n.toLocaleString('en-US');
    const ongoing = cloud + ops + kept;
    const overlap = (old - kept) * both;
    const total = 12 * ongoing + move + overlap;
    const delta = total - 12 * old;
    const saving = old - ongoing;
    const month = saving > 0 ? Math.max(1, Math.ceil((move + overlap) / saving)) : null;
    // Compare with staying for 12 months. Only bills that can end add overlap.
    const headroom = 12 * saving - move;
    const retiring = old - kept;
    const limit = retiring ? Math.min(12, Math.floor(headroom / retiring)) : 12;
    const allowance = headroom < 0 ? 'Over budget even at 0 months'
      : retiring === 0 ? 'No bill to retire'
      : limit + (limit === 1 ? ' month' : ' months');
    const rows = [
      ['Stay for a year', money(old * 12)], ['New running cost per month', money(ongoing)],
      ['Overlap above retained costs', money(overlap)], ['One-time work', money(move)],
      [saving >= 0 ? 'Monthly saving after cutover' : 'Monthly increase after cutover', money(Math.abs(saving))],
      ['Overlap limit within the old annual budget', allowance],
      ['Break-even', month ? 'Month ' + month.toLocaleString('en-US') : saving === 0 && !overlap && !move ? 'Equal throughout' : 'No ongoing saving']
    ];
    const change = delta ? money(Math.abs(delta)) + (delta > 0 ? ' more' : ' less') + ' than staying for a year.' : 'Both options cost the same in year one.';
    const delay = both === 12 ? 'Both systems already run for all twelve months. Another month of overlap affects year two.' : 'One more month adds ' + money(old - kept) + ' to year one. That brings the total to ' + money(total + old - kept) + '.';
    get('cost-total').textContent = money(total);
    get('cost-diff').textContent = change;
    get('cost-delay').textContent = delay;
    get('cost-metrics').replaceChildren(...rows.map(([key, value]) => {
      const row = document.createElement('div'), label = document.createElement('dt'), item = document.createElement('dd');
      label.textContent = key;
      item.textContent = value;
      row.append(label, item);
      return row;
    }));
    summary = ['# Cloud migration estimate', '', 'Year one with migration — ' + money(total), change, '', '## Inputs', '',
      ...inputs.map(field => '- ' + field.closest('label').textContent.trim() + ' — ' + (field.id === 'both' ? both : money(field.valueAsNumber))),
      '', '## Comparison', '', ...rows.map(row => '- ' + row.join(' — ')), '', delay, '',
      'Flat monthly costs from first cloud billing. Retained costs are counted once. Excludes financing and taxes.'].join('\n');
  }
  // Fixed, public guide examples. Never read or write a visitor's budget in the URL.
  const examples = new Map([['guide-one', 1], ['guide-two', 2], ['guide-three', 3]]);
  const scenario = get('scenario-status');
  function loadGuide(months) {
    const budget = { old: 4000, cloud: 2800, ops: 0, kept: 0, move: 9600, both: months };
    inputs.forEach(field => { field.value = budget[field.id]; });
    currency.value = 'USD';
    scenario.textContent = 'Guide example loaded with ' + months + (months === 1 ? ' month' : ' months') + ' of overlap.';
    update();
  }
  examples.forEach((months, id) => get(id).addEventListener('click', () => loadGuide(months)));
  get('cost-model').addEventListener('input', () => {
    scenario.textContent = 'Custom estimate. Your changes stay in this tab.';
    update();
  });
  currency.addEventListener('change', update);
  get('restore-cost').addEventListener('click', () => {
    inputs.forEach(input => { input.value = input.defaultValue; });
    currency.selectedIndex = 0;
    scenario.textContent = 'Standard example restored at $12,000 a month.';
    update();
  });
  get('cost-save').addEventListener('click', () => summary && RUKit.download('cloud-migration-estimate.md', summary, 'text/markdown'));
  get('cost-copy').addEventListener('click', () => summary && RUKit.copy(summary, get('cost-status')));
  const months = examples.get(location.hash.slice(1));
  if (months) loadGuide(months);
  else update();
  for (const control of document.querySelectorAll('#cost-model [disabled]')) control.disabled = false;
})();
