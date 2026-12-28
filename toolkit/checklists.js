(() => {
  'use strict';
  if (!window.RUKit) return;
  const root = document.querySelector('[data-review]');
  if (!root) return;
  const scope = root.querySelector('.review-scope');
  const live = root.querySelector('.review-live');
  const count = live.querySelector('.review-count');
  const state = live.querySelector('.review-state');
  const meter = live.querySelector('progress');
  const jump = root.querySelector('[data-jump]');
  const reset = root.querySelector('[data-clear]');
  const confirmPanel = root.querySelector('.review-reset');
  const cancel = confirmPanel.querySelector('[data-cancel]');
  const checks = [...root.querySelectorAll('.review-step')].map(step => ({
    step,
    title: step.querySelector('h3').textContent,
    code: step.querySelector('.kit-tag').textContent,
    prompt: step.querySelector('.review-prompt'),
    result: step.querySelector('select'),
    note: step.querySelector('textarea')
  }));
  const instructions = {
    checked: 'Record the evidence before counting this check.',
    excluded: 'Explain why this check does not apply.',
    blocked: 'Record the problem, owner and next step.'
  };
  function evaluate(check) {
    const value = check.result.value;
    const evidence = check.note.value.trim();
    if (value === 'blocked') return 'Blocked';
    if (value === 'open') return 'Pending';
    if (!evidence) return value === 'excluded' ? 'Missing reason' : 'Missing evidence';
    return value === 'excluded' ? 'Excluded' : 'Verified';
  }
  function update() {
    let verified = 0, excluded = 0, blocked = 0;
    for (const check of checks) {
      const status = evaluate(check);
      if (status === 'Verified') verified++;
      if (status === 'Excluded') excluded++;
      if (status === 'Blocked') blocked++;
      const hint = check.note.value.trim() ? '' : instructions[check.result.value] || '';
      if (check.prompt.textContent !== hint) check.prompt.textContent = hint;
      check.step.dataset.status = status;
    }
    const closed = verified + excluded;
    const open = checks.length - closed;
    const summary = verified + ' verified · ' + excluded + ' excluded · ' + open + ' open';
    const decision = blocked ? 'Hold for review. ' + blocked + (blocked === 1 ? ' open check is blocked.' : ' open checks are blocked.')
      : open ? 'Review incomplete. Resolve the open checks.'
      : 'Record complete. The release owner still needs to review it.';
    if (count.textContent !== summary) count.textContent = summary;
    if (state.textContent !== decision) state.textContent = decision;
    if (meter.value !== closed) meter.value = closed;
    jump.disabled = !open;
  }
  // Indent free text as literal blocks so a Markdown viewer never treats a note as markup.
  function literal(text) {
    return (text.trim() || 'No entry').split(/\r?\n/).map(line => '    ' + line).join('\n');
  }
  function download() {
    update();
    const date = new Date().toISOString().slice(0, 10);
    const lines = [
      '# ' + root.dataset.title, '', 'Exported on ' + date + ' UTC', '', '## Scope', '', literal(scope.value), '',
      '## Progress', '', count.textContent, '', state.textContent, '',
      'Review the evidence, exclusions and remaining risks with the release owner. This record is not a release approval.', ''
    ];
    for (const check of checks) {
      const status = evaluate(check);
      lines.push('## ' + check.code + ' — ' + check.title, '',
        '**' + status + '**', '', check.step.querySelector('h3 + p').textContent, '',
        'Evidence or next action', '', literal(check.note.value), '');
    }
    window.RUKit.download(root.dataset.review + '-review-' + date + '.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }
  function closeReset() {
    confirmPanel.hidden = true;
    reset.focus();
  }
  jump.addEventListener('click', () => {
    const next = checks.find(check => !['Verified', 'Excluded'].includes(evaluate(check)));
    if (!next) return;
    const field = ['Missing evidence', 'Missing reason'].includes(evaluate(next)) ? next.note : next.result;
    field.focus({ preventScroll: true });
    next.step.scrollIntoView({ block: 'center' });
  });
  reset.addEventListener('click', () => {
    confirmPanel.hidden = false;
    cancel.focus();
  });
  cancel.addEventListener('click', closeReset);
  confirmPanel.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeReset();
  });
  confirmPanel.querySelector('[data-confirm]').addEventListener('click', () => {
    scope.value = '';
    for (const check of checks) {
      check.result.value = 'open';
      check.note.value = '';
    }
    update();
    closeReset();
  });
  root.addEventListener('input', () => {
    confirmPanel.hidden = true;
    update();
  });
  root.addEventListener('change', update);
  window.addEventListener('pageshow', update);
  root.querySelectorAll('[data-export]').forEach(button => button.addEventListener('click', download));
  update();
  live.hidden = false;
  for (const group of root.querySelectorAll('[data-review-actions]')) group.hidden = false;
})();
