// Search stays in this page. Never send a search term to a URL, store or analytics event.
(() => {
  'use strict';
  const main = document.querySelector('main.sk');
  const input = main.querySelector('#skill-search');
  const category = main.querySelector('#skill-filter');
  const list = main.querySelector('#skill-list');
  const feedback = main.querySelector('#skill-status');
  const reset = main.querySelector('#skill-reset');
  const browse = main.querySelector('#skill-default');
  const results = main.querySelector('#skill-results');
  const more = main.querySelector('#skill-more');
  const batch = 36;
  const readable = s => s.toLowerCase().replace(/c\+\+/g, 'cpp').replace(/c#/g, 'csharp')
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/\b(front|back) end\b/g, '$1end').replace(/\bweb app testing\b/g, 'webapp testing');
  const synonyms = {
    'next js': 'nextjs', 'node js': 'nodejs',
    'react js': 'react', 'ai cost': 'llm cost', 'user interface': 'ui',
    'pull request review': 'code review', 'search engine optimization': 'seo',
    'model context protocol': 'mcp', 'unit tests': 'unit test', 'machine learning': 'ml',
    'ms word': 'docx', 'powerpoint': 'pptx', 'excel workbook': 'xlsx',
    'debugging code': 'systematic debugging', 'meeting summary': 'meeting analyzer',
    'claude code skills': 'claude code'
  };
  const hints = {
    'frontend-design': 'website ui design layout frontend', 'seo-audit': 'technical seo audit search ranking',
    'api-breaking-change-detector': 'api changes csharp typescript javascript compatibility',
    'systematic-debugging': 'debug bug fix root cause', 'llm-cost-optimizer': 'ai pricing costs tokens budget',
    'webapp-testing': 'web app testing playwright browser', 'skill-creator': 'create a skill build skills',
    'mcp-builder': 'build a server tools', 'incident-postmortem': 'outage recovery incident timeline',
    'test-driven-development': 'tdd regression tests', 'brainstorming': 'plan ideas projects',
    'data-quality-auditor': 'csv missing values data', 'metric-contracts': 'dashboard metrics',
    'meeting-analyzer': 'meeting notes action items transcript', pdf: 'read extract documents',
    'startup-cfo': 'cash budget', 'api-design-reviewer': 'api contract review rest',
    'docx': 'word document', 'pptx': 'powerpoint slides presentation', 'xlsx': 'excel spreadsheet'
  };
  const searchable = (name, repo, task) =>
    readable([name, repo, task, Object.hasOwn(hints, name) ? hints[name] : ''].join(' '));
  const localRows = category ? [] : Array.from(list.children, el => ({
    el, text: searchable(el.querySelector('strong').textContent, el.querySelector('small').textContent,
      el.querySelector('.sk-task')?.textContent)
  }));
  let cache;
  let matches = [];
  let shown = 0;
  let sequence = 0;
  let timer;
  const total = size => size.toLocaleString('en-US') + (size === 1 ? ' file' : ' files');

  // Only previously pinned paths can be rendered. The downloaded data cannot set a host or scheme.
  function prepare({ groups, sources, files, examples }) {
    return files.map(([group, index, path, critical]) => {
      const [repo, ref] = sources[index];
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.includes('..') ||
          !/^[0-9a-f]{40}$/.test(ref) || !/^[\w.@-]+(?:\/[\w.@-]+)*$/.test(path) ||
          path.split('/').some(s => s === '.' || s === '..') || typeof groups[group] !== 'string') {
        throw new Error('Unrecognized source path');
      }
      const name = path.slice(path.lastIndexOf('/') + 1);
      const key = readable(name);
      const task = examples[repo + '/' + name] || '';
      return {group, repo, ref, path, name, key, label:groups[group], critical, task,
        text:searchable(name, repo, task)};
    });
  }

  function load() {
    // One fixed, same-origin catalog. No requests are made while browsing the category links.
    if (!cache) cache = fetch(main.dataset.catalog, {
      credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
      mode:'same-origin', integrity:main.dataset.integrity
    }).then(r => {
      if (!r.ok) throw new Error('Index unavailable');
      return r.json();
    }).then(prepare).catch(error => { cache = undefined; throw error; });
    return cache;
  }

  function row(entry) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = 'https://github.com/' + entry.repo + '/blob/' + entry.ref + '/' + entry.path + '/SKILL.md';
    a.rel = 'external noopener noreferrer';
    a.target = '_blank';
    const label = document.createElement('strong');
    label.textContent = entry.name;
    const from = document.createElement('small');
    from.textContent = entry.repo + ' · ' + entry.label;
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.className = 'sk-go';
    arrow.textContent = '↗';
    a.append(label, from, arrow);
    if (entry.task) {
      const task = document.createElement('span');
      task.className = 'sk-task';
      task.textContent = entry.task;
      a.append(task);
    }
    if (entry.critical) {
      const warning = document.createElement('span');
      warning.className = 'sk-warning';
      warning.textContent = 'Source label · critical';
      a.append(warning);
    }
    li.append(a);
    return li;
  }

  function appendBatch() {
    const items = matches.slice(shown, shown + batch).map(row);
    list.append(...items);
    shown += items.length;
    more.hidden = shown >= matches.length;
    feedback.textContent = matches.length ? (more.hidden ? total(shown) : 'Showing ' + shown + ' of ' + total(matches.length)) :
      'No matching skills. Try a shorter name or another category.';
    if (shown > batch) items[0].firstElementChild.focus();
  }

  async function search(focusFirst = false) {
    const current = ++sequence;
    const typed = input.value.trim();
    const filter = category?.value || '';
    const active = Boolean(typed || filter);
    reset.hidden = !active;
    const exact = readable(typed);
    // Accept a task, a pasted folder name, or a query like “frontend design skill for Claude Code”.
    const task = exact.replace(/^(?:claude code|codex|claude) (?:skills? for |skills? )?/, '')
      .replace(/ (?:skills? )?(?:for )?(?:claude code|codex|claude)$/, '')
      .replace(/ (?:skills?|skill md)$/, '').trim() || exact;
    const phrase = Object.hasOwn(synonyms, task) ? synonyms[task] : task;
    const words = [...new Set([exact, phrase])].filter(Boolean).map(q => q.split(' '));
    const include = text => !typed || words.some(terms => terms.every(t => text.includes(t)));
    const selectFirst = () => {
      if (focusFirst === true && document.activeElement === input) list.querySelector('li:not([hidden]) a')?.focus();
    };
    if (!category) {
      let size = 0;
      for (const { el, text } of localRows) {
        el.hidden = !include(text);
        if (!el.hidden) size++;
      }
      feedback.textContent = !active ? '' : size ? total(size) : 'No matches in this category. Try a shorter name.';
      selectFirst();
      return;
    }
    results.hidden = true;
    browse.hidden = false;
    if (!active) {
      list.replaceChildren();
      feedback.textContent = '';
      return;
    }
    feedback.textContent = 'Searching the directory…';
    let entries;
    try { entries = await load(); }
    catch {
      if (current === sequence) feedback.textContent = 'Search is unavailable. Browse the categories below or try again.';
      return;
    }
    if (current !== sequence) return;
    const repo = /\/skill\.md$/i.test(typed) ? '' :
      typed.match(/^(?:https:\/\/github\.com\/)?([\w.-]+\/[\w.-]+)\/?$/i)?.[1]?.toLowerCase();
    const scope = filter ? entries.filter(s => s.group === Number(filter)) : entries;
    const rank = s => !phrase || repo ? 0 : s.key === exact ? 0 : s.key === phrase ? 1 :
      s.key.startsWith(phrase) ? 2 : s.key.includes(phrase) ? 3 : include(s.key) ? 4 : 5;
    matches = scope.filter(s => repo ? s.repo.toLowerCase() === repo : include(s.text))
      .sort((a,b) => rank(a) - rank(b) || a.key.localeCompare(b.key, 'en'));
    // A broad subject can still lead to a category when no file name matches.
    if (!matches.length && !repo) matches = scope.filter(s => include(readable(s.label)));
    list.replaceChildren();
    shown = 0;
    browse.hidden = true;
    results.hidden = false;
    appendBatch();
    selectFirst();
  }

  function change(value) {
    clearTimeout(timer);
    input.value = value;
    if (category) category.value = '';
    input.focus();
    search();
  }
  reset.addEventListener('click', () => change(''));
  input.addEventListener('input', () => {
    ++sequence;
    clearTimeout(timer);
    timer = setTimeout(search, 90);
  });
  input.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && (input.value || category?.value)) {
      e.preventDefault();
      clearTimeout(timer);
      search(true);
    }
    if (e.key === 'Escape' && (input.value || category?.value)) {
      e.preventDefault();
      change('');
    }
  });
  category?.addEventListener('change', () => { clearTimeout(timer); search(); });
  more?.addEventListener('click', appendBatch);
  for (const button of main.querySelectorAll('[data-query]')) {
    button.addEventListener('click', () => change(button.dataset.query));
    button.disabled = false;
  }
  if (category) category.disabled = false;
  input.disabled = false;
  window.addEventListener('pageshow', () => {
    if (input.value || category?.value) search();
  });
})();
