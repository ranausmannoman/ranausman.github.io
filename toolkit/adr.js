(() => {
  if (!window.RUKit) return;
  const get = id => document.getElementById('adr-' + id);
  const root = get('fields');
  const fields = [...root.querySelectorAll('input, select, textarea')];
  const example = [
    'Reserve shared stock at checkout', 'Accepted', '2026-12-28', 'Checkout lead, store manager and inventory engineer',
    'The website and the sales desk sell from the same shelf. Neither can confirm an item twice. Both can pause during an outage.',
    'Reread the stock count. Both buyers can still see the last item.\nSplit the shelf by channel. A unit assigned to the desk cannot be sold online.\nReserve centrally. Both channels must wait for the inventory service.',
    'Require a five-minute hold from the inventory service before promising a sale. Check and reserve in one atomic operation. Either channel can claim the last unit.',
    'A cached count may be stale. Staff must check the outcome of an unanswered request before offering the item to anyone else.',
    'Start with one unit and submit two distinct requests together. Expect one hold and one refusal. If two orders are confirmed, stop sales and reconcile holds, orders and shelf stock before reopening.',
    'Review the assumption that both channels can wait before opening an offline market stall.'
  ];
  let previous;
  function render() {
    const value = name => get(name).value.trim() || '[' + get(name).placeholder + ']';
    const headings = {context:'Context and constraints', options:'Options considered', reason:'Decision and rationale', cost:'Consequences', test:'Failure test and recovery', trigger:'Review trigger'};
    const lines = ['# ' + value('title'), '', '- Status — ' + value('state'), '- Date — ' + (get('date').value || '[YYYY-MM-DD]'), '- People — ' + value('team')];
    for (const [key, label] of Object.entries(headings)) {
      const data = value(key);
      lines.push('', '## ' + label, '', key === 'options' ? data.split(/\n+/).map(v => '- ' + v).join('\n') : data);
    }
    get('preview').value = lines.join('\n') + '\n';
    get('status').textContent = '';
  }
  function replace(values, message, save = true) {
    previous = save ? fields.map(f => f.value) : null;
    get('undo').hidden = !previous;
    fields.forEach((field, i) => { field.value = values[i]; });
    render();
    get('status').textContent = message;
  }
  const blank = fields.map(f => f.value);
  get('example').addEventListener('click', () => replace(example, 'Example loaded. You can undo this change.'));
  get('clear').addEventListener('click', () => replace(blank, 'Fields cleared. You can undo this change.'));
  get('undo').addEventListener('click', () => {
    if (previous) replace(previous, 'Previous values restored.', false);
    get('title').focus();
  });
  root.addEventListener('input', render);
  root.addEventListener('change', render);
  get('copy').addEventListener('click', () => RUKit.copy(get('preview').value, get('status')));
  get('save').addEventListener('click', () => RUKit.download('architecture-decision-record.md', get('preview').value, 'text/markdown'));
  if (location.hash === '#example') {
    replace(example, 'Sample decision loaded. Choose Clear fields to start your own.', false);
  } else {
    render();
  }
  for (const control of document.querySelectorAll('#example [disabled]')) control.disabled = false;
})();
