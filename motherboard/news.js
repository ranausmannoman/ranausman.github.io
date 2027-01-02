(() => {
  // Only read the publisher's title, link and publication time. No remote HTML or media.
  const feeds = [
    ['Security', 'The Record', 'https://therecord.media/feed'],
    ['Security', 'Dark Reading', 'https://www.darkreading.com/rss.xml'],
    ['Security', 'WIRED', 'https://www.wired.com/feed/category/security/latest/rss'],
    ['AI', 'WIRED', 'https://www.wired.com/feed/tag/ai/latest/rss'],
    ['AI', 'Google', 'https://blog.google/innovation-and-ai/technology/ai/rss/'],
    ['Rights', 'EFF', 'https://www.eff.org/rss/updates.xml'],
    ['Space', 'NASA', 'https://www.nasa.gov/blogs/spacestation/feed/'],
    ['Quantum', 'The Quantum Insider', 'https://thequantuminsider.com/feed/'],
    ['Robotics', 'NVIDIA', 'https://blogs.nvidia.com/blog/category/robotics/feed/'],
    ['Tech', 'WIRED', 'https://www.wired.com/feed/category/business/latest/rss']
  ];
  const headlineList = document.querySelector('.headlines');
  const tools = document.querySelector('.feed-tools');
  const filters = tools.querySelectorAll('[aria-pressed]');
  const status = document.querySelector('.feed-status');
  const refresh = document.querySelector('#refresh');
  const more = document.querySelector('#more-news');
  const dateFormat = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
  const batchSize = 12;
  let limit = batchSize;
  let selected = 'All';
  let summary = status.textContent;
  let lastCheck = 0;
  let pending = null;

  // Cap decoded bytes as they arrive, even for compressed or chunked feeds.
  // Content-Length can be absent and may only describe the compressed size.
  async function feedText(response) {
    const reader = response.body?.getReader();
    if (!reader) return '';
    const decoder = new TextDecoder();
    let remaining = 1500000;
    let text = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return text + decoder.decode();
        remaining -= value.byteLength;
        if (remaining < 0) {
          await reader.cancel();
          return '';
        }
        text += decoder.decode(value, { stream: true });
      }
    } finally {
      reader.releaseLock();
    }
  }

  async function readFeed([topic, source, url], manual) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        cache: manual ? 'reload' : 'default', signal: controller.signal
      });
      if (!response.ok) {
        controller.abort();
        return [];
      }
      const raw = await feedText(response);
      if (!raw || /<!DOCTYPE|<!ENTITY/i.test(raw)) return [];
      const doc = new DOMParser().parseFromString(raw, 'application/xml');
      if (doc.querySelector('parsererror')) return [];
      const items = [];
      for (const entry of doc.querySelectorAll('channel > item')) {
        const field = tag => entry.querySelector(tag)?.textContent.trim() || '';
        const title = field('title').replace(/\s+/g, ' ');
        const published = Date.parse(field('pubDate'));
        if (!title || title.length > 260 || /[\u202A-\u202E\u2066-\u2069]/.test(title) ||
            !Number.isFinite(published) || published > Date.now()) continue;
        let target;
        const href = field('link');
        if (href.length > 4096) continue;
        try { target = new URL(href); } catch { continue; }
        if (target.protocol !== 'https:' || target.origin !== new URL(url).origin || target.username || target.password) continue;
        target.hash = '';
        items.push({topic, source, title, published, href: target.href});
      }
      return items.sort((a,b) => b.published - a.published).slice(0, 6);
    } catch {
      return [];
    } finally {
      clearTimeout(timeout);
    }
  }

  function render(story) {
    const item = document.createElement('li');
    item.dataset.topic = story.topic;
    const link = document.createElement('a');
    link.href = story.href;
    link.rel = 'external noreferrer';
    const time = document.createElement('time');
    time.dateTime = new Date(story.published).toISOString();
    time.textContent = dateFormat.format(story.published);
    link.append(time);
    for (const [name, text] of [['beat',story.topic],['headline',story.title],['source',story.source]]) {
      const label = document.createElement('span');
      label.className = name;
      label.textContent = text;
      link.append(label);
    }
    const arrow = document.createElement('span');
    arrow.className = 'ui-arrow arrow-up-right';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    link.lastElementChild.append(arrow);
    item.append(link);
    return item;
  }

  function filterStories() {
    let count = 0;
    for (const item of headlineList.children) {
      const match = selected === 'All' || selected === item.dataset.topic;
      item.hidden = !match || ++count > limit;
    }
    more.hidden = count <= limit;
    status.textContent = pending ? 'Headlines ready. Select Refresh to update.'
      : count ? summary : 'No headlines for this topic. Try another or refresh.';
  }

  function showPending() {
    headlineList.replaceChildren(...pending.nodes);
    summary = pending.summary;
    pending = null;
    filterStories();
  }

  async function update(manual = false) {
    if (refresh.getAttribute('aria-disabled') === 'true') return;
    if (manual && pending) return showPending();
    // Keep keyboard focus on the button while the publishers respond.
    refresh.setAttribute('aria-disabled', 'true');
    status.textContent = 'Checking publisher feeds…';
    const results = await Promise.all(feeds.map(feed => readFeed(feed, manual)));
    lastCheck = Date.now();
    const seen = new Set();
    const stories = results.flat().filter(story => {
      if (seen.has(story.href)) return false;
      seen.add(story.href);
      return true;
    }).sort((a,b) => b.published - a.published);
    if (stories.length) {
      const nodes = stories.map(render);
      // Retain dated links for any unavailable topic, including when a feed is down.
      const topics = new Set(stories.map(story => story.topic));
      const older = Array.from(headlineList.children).filter(item => !topics.has(item.dataset.topic) && !seen.has(item.firstElementChild.href));
      nodes.push(...older);
      nodes.sort((a,b) => Date.parse(b.querySelector('time').dateTime) - Date.parse(a.querySelector('time').dateTime));
      const reached = results.filter(list => list.length).length;
      const time = new Date(lastCheck).toISOString().slice(11,16);
      pending = {nodes, summary: 'Checked ' + time + ' UTC · ' + reached + '/' + feeds.length + ' feeds' +
        (reached < feeds.length ? '. Saved links may appear.' : '')};
    } else {
      summary = 'Feeds unavailable. Showing saved headlines.';
    }
    refresh.removeAttribute('aria-disabled');
    // Read current DOM state only. Never replace a link under a reader's
    // pointer or keyboard focus. Keep just the new list in this document.
    const hold = document.hidden || headlineList.matches(':hover, :active, :focus-within') ||
      more.matches(':focus, :hover') || refresh.getBoundingClientRect().bottom < 0 ||
      (!manual && (scrollY > 0 || selected !== 'All' || limit > batchSize));
    if (pending && !hold) return showPending();
    filterStories();
  }

  tools.hidden = false;
  filters.forEach(button => button.addEventListener('click', () => {
    selected = button.value;
    filters.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    limit = batchSize;
    filterStories();
  }));
  more.addEventListener('click', () => {
    const firstNew = headlineList.querySelector('li[hidden]' + (selected === 'All' ? '' : '[data-topic="' + selected + '"]'));
    limit += batchSize;
    filterStories();
    firstNew?.querySelector('a').focus({preventScroll:true});
  });
  refresh.addEventListener('click', () => update(true));
  const checkDue = () => {
    if (!pending && !document.hidden && Date.now() - lastCheck >= 3600000 && !headlineList.contains(document.activeElement)) update();
  };
  document.addEventListener('visibilitychange', checkDue);
  setInterval(checkDue, 3600000);
  update();
})();
