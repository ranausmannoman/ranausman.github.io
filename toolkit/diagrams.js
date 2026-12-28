(() => {
  'use strict';
  const get = id => document.getElementById('dg-' + id);
  const studio = document.getElementById('diagram-studio');
  if (!studio || !window.RUKit) return;

  // Each edge lists the sender, receiver, visible caption, path and caption position.
  const patterns = {
    jobs: {
      nodes: [['Producer', 'Reports API', 'api'], ['Queue', 'Export queue', 'queue'],
        ['Worker', 'File builder', 'worker'], ['Storage', 'File store', 'store']],
      edges: [[0, 1, 'Submit', 'M202 67H284', 246, 53], [1, 2, 'Deliver', 'M384 118V200', 384, 163],
        [2, 3, 'Save', 'M290 257H208', 246, 243]]
    },
    events: {
      nodes: [['Publisher', 'Checkout', 'api'], ['Topic', 'Order events', 'topic'],
        ['Subscriber', 'Fulfillment', 'worker'], ['Subscriber', 'Email service', 'mail']],
      edges: [[0, 1, 'Publish', 'M202 67H284', 246, 53], [1, 2, 'Deliver', 'M384 118V200', 384, 177],
        [1, 3, 'Deliver', 'M384 144H108V200', 108, 177]]
    },
    cache: {
      nodes: [['Client', 'Storefront', 'client'], ['Service', 'Catalog API', 'api'],
        ['Cache', 'Product cache', 'queue'], ['Database', 'Product DB', 'store']],
      edges: [[0, 1, 'Read', 'M202 67H284', 246, 53], [1, 2, 'Check', 'M343 118V200', 343, 167],
        [1, 3, 'On miss', 'M343 136H108V200', 108, 167], [1, 2, 'Fill¹', 'M428 118V200', 428, 167]],
      note: '¹ Fill after a successful database read.'
    }
  };
  const symbols = {
    api: 'M8 4L1 12L8 20M16 4L23 12L16 20M14 2L10 22',
    queue: 'M2 3H22V9H2ZM2 15H22V21H2ZM6 6H8M6 18H8',
    worker: 'M5 5H19V19H5ZM9 1V5M15 1V5M9 19V23M15 19V23M1 9H5M1 15H5M19 9H23M19 15H23M10 10H14V14H10Z',
    store: 'M3 6C3 1 21 1 21 6S3 11 3 6V18C3 23 21 23 21 18V6M3 12C3 17 21 17 21 12',
    topic: 'M3 9H9V15H3ZM16 2H22V8H16ZM16 16H22V22H16ZM9 12H12V5H16M12 12V19H16',
    client: 'M2 4H22V20H2ZM2 10H22M6 7H7',
    mail: 'M2 5H22V19H2ZM2 6L12 14L22 6'
  };
  const drafts = {};
  const letters = ['A', 'B', 'C', 'D'];
  const ns = 'http://www.w3.org/2000/svg';
  const art = get('art'), pattern = get('pattern'), code = get('code'), message = get('message');
  const current = () => patterns[pattern.value];
  const label = i => drafts[pattern.value][i].trim() || current().nodes[i][1];

  function add(parent, tag, attrs, content) {
    const el = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (content != null) el.textContent = content;
    if (parent) parent.append(el);
    return el;
  }

  // Keep the file self-contained. Only preset paths and palette values become attributes.
  function render() {
    const {nodes, edges, note} = current();
    const theme = getComputedStyle(document.documentElement);
    const color = key => theme.getPropertyValue('--' + key).trim();
    const accent = color('accent'), ink = color('ink'), paper = color('surface');
    const title = pattern.selectedOptions[0].textContent;
    const desc = edges.map(([from, to, action]) => label(from) + ' → ' + label(to) + ' (' + action + ').').join(' ');
    const svg = add(null, 'svg', {viewBox: '0 0 492 ' + (note ? 358 : 324), width: 984,
      height: note ? 716 : 648, role: 'img', 'aria-labelledby': 'dg-svg-title dg-svg-desc',
      'font-family': 'Arial, Helvetica, sans-serif', 'text-anchor': 'middle'});
    add(svg, 'title', {id:'dg-svg-title'}, title);
    add(svg, 'desc', {id:'dg-svg-desc'}, desc + (note ? ' ' + note : ''));
    const defs = add(svg, 'defs', {});
    const arrow = add(defs, 'marker', {id:'dg-arrow', markerWidth: 6, markerHeight: 6, refX:4, refY:3, orient:'auto'});
    add(arrow, 'path', {d:'M0 0L5 3L0 6Z',fill:accent});
    const dots = add(defs, 'pattern', {id:'dg-dots', patternUnits:'userSpaceOnUse', width:16, height:16});
    add(dots, 'circle', {cx:8, cy:8, r:1, fill:ink, opacity:'.15'});
    add(svg, 'rect', {width:'100%', height:'100%', fill:paper});
    add(svg, 'rect', {width:'100%', height:'100%', fill:'url(#dg-dots)'});
    for (const [, , action, d, x, y] of edges) {
      add(svg, 'path', {d, fill:'none', stroke:accent, 'stroke-width':2.3, 'marker-end':'url(#dg-arrow)'});
      add(svg, 'rect', {x:x-38, y:y-16, width:76, height:22, fill:paper});
      add(svg, 'text', {x, y, 'font-size':16, fill:accent}, action);
    }
    if (note) add(svg,'text',{x:246,y:338,fill:ink,'font-size':16},note);
    art.replaceChildren(svg);
    nodes.forEach(([role, , icon], i) => {
      const x = [14,290,290,14][i], y = i < 2 ? 16 : 206;
      const group = add(svg, 'g', {transform:'translate(' + x + ' ' + y + ')'});
      add(group, 'rect', {width:188, height:102, rx:7, fill:color('surface-2'), stroke:color('ink-3'), 'stroke-width':1.5});
      add(group, 'path', {d:symbols[icon], transform:'translate(13 12)', fill:'none', stroke:accent,
        'stroke-width':2, 'stroke-linecap':'round', 'stroke-linejoin':'round'});
      add(group, 'text', {x:173,y:29, 'font-size':15,'text-anchor':'end', fill:color('ink-2')}, letters[i] + ' · ' + role);
      const text = add(group,'text',{x:94,y:74,fill:ink,'font-size':20,'font-weight':600});
      const value = label(i);
      text.textContent = value;
      if (text.getComputedTextLength() <= 166) return;
      // Prefer the word boundary closest to the middle, then fit very long identifiers.
      const chars = Array.from(value);
      const mid = chars.length / 2;
      let split = Math.ceil(mid);
      for (let offset = 0; offset < Math.ceil(mid * .6); offset++) {
        const left = Math.floor(mid)-offset, right = Math.ceil(mid)+offset;
        if (chars[left] === ' ') { split=left; break; }
        if (chars[right] === ' ') { split=right; break; }
      }
      text.textContent = '';
      [chars.slice(0,split),chars.slice(split)].forEach((line, n) => {
        const span = add(text,'tspan',{x:94,y:61+n*23},line.join('').trim());
        if (span.getComputedTextLength() > 166) {
          span.setAttribute('textLength', '166');
          span.setAttribute('lengthAdjust','spacingAndGlyphs');
        }
      });
    });
    // Mermaid supports decimal entities inside quoted labels.
    const escape = value => value.replace(/[^\p{L}\p{N} ._-]/gu, c => '#' + c.codePointAt(0) + ';');
    const lines = nodes.map((node,i) => '  ' + letters[i] + '["' + escape(label(i)) + '"]');
    for (const [a,b,action] of edges) {
      const caption = action === 'Fill¹' ? 'Fill after database read' : action;
      lines.push('  ' + letters[a] + ' -->|' + caption + '| ' + letters[b]);
    }
    code.value = ['flowchart TD',...lines].join('\n');
  }
  function build() {
    const key = pattern.value;
    const {nodes} = current();
    drafts[key] ||= nodes.map(([,name]) => name);
    get('title').textContent = pattern.selectedOptions[0].textContent;
    document.querySelectorAll('#dg-guide [data-diagram]').forEach(el => el.hidden = el.dataset.diagram !== key);
    get('fields').replaceChildren(...nodes.map(([role, name], i) => {
      const label = document.createElement('label');
      label.className = 'kit-field';
      const row = document.createElement('span');
      const badge = document.createElement('b');
      badge.textContent = letters[i];
      row.append(badge, role);
      const field = document.createElement('input');
      field.type = 'text';
      field.autocomplete = 'off';
      field.spellcheck = false;
      field.maxLength = 24;
      field.placeholder = name;
      field.value = drafts[key][i];
      field.addEventListener('input', () => {
        drafts[key][i] = field.value.replace(/[\u0000-\u001F\uFFFE\uFFFF]/g,'').replace(/[\uD800-\uDFFF]/gu,'�');
        message.textContent = '';
        render();
      });
      label.append(row,field);
      return label;
    }));
    message.textContent = '';
    render();
  }
  pattern.addEventListener('change', build);
  get('restore').addEventListener('click', () => {
    delete drafts[pattern.value];
    build();
    message.textContent = 'Original labels restored.';
  });
  get('save').addEventListener('click', () => {
    const file = new XMLSerializer().serializeToString(art.firstElementChild);
    window.RUKit.download('architecture-' + pattern.value + '.svg', file, 'image/svg+xml');
    message.textContent = 'SVG download requested.';
  });
  get('copy').addEventListener('click', async () => {
    if (await window.RUKit.copy(code.value, message) === false) {
      get('source').open = true;
      code.focus();
      code.select();
      message.textContent = 'Copy the selected Mermaid source with your device’s copy command.';
    }
  });
  new MutationObserver(render).observe(document.documentElement, {attributes:true,attributeFilter:['data-finish']});
  studio.hidden = false;
  build();
})();
