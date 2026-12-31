(() => {
  const id = 'G-H5E20P6F2S';
  const origin = 'https://ranausman.dev';
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  const footer = document.querySelector('.footer-bottom, .note-footer, .case-footer');
  if (!footer || !canonical || document.querySelector('.analytics-settings')) return;

  // Render the controls on previews too, but never send preview or missing-page traffic.
  const live = location.origin === origin && canonical.startsWith(origin + '/');
  // Enhanced measurement reads these fields directly, even with a canonical page_location.
  // Blog filtering is local. Search terms in incoming URLs should stay private too.
  const searchURL = [...new URLSearchParams(location.search).keys()]
    .some(key => /^(q|s|search|query|keyword)$/i.test(key));
  const key = 'ru-x1-analytics-v1';
  const lifetime = 180 * 24 * 60 * 60;
  const off = 'ga-disable-' + id;
  const denied = {
    analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied'
  };
  let started = false;
  let enabled = false;

  function tag() { window.dataLayer.push(arguments); }

  function clearAnalyticsCookies() {
    try {
      const cookies = document.cookie.split('; ').map(cookie => cookie.split('=')[0]);
      for (const name of ['_ga', '_ga_' + id.slice(2)]) {
        if (!cookies.includes(name)) continue;
        document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax';
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=ranausman.dev; Secure; SameSite=Lax';
      }
    } catch { /* Browser settings can block cookie access. Measurement is already off. */ }
  }

  // Group the public canonical path only. Never use visitor-supplied URLs or tool inputs.
  function contentGroup(path) {
    if (path.startsWith('/services/')) return 'Consulting';
    if (path.startsWith('/toolkit/')) return 'Architecture Toolkit';
    if (path.startsWith('/resources/')) return 'Worksheets';
    if (path.startsWith('/case-studies/')) return 'Case studies';
    if (path.startsWith('/blog/topics/')) return 'Topic pages';
    if (path === '/blog/') return 'Blog index';
    if (/^\/blog\/\d{4}-\d{2}-\d{2}\//.test(path)) return 'Technology stories';
    if (path.startsWith('/blog/') || path.startsWith('/notes/')) return 'Engineering guides';
    if (path.startsWith('/cyber-news/')) return 'Cyber News';
    if (path.startsWith('/openvitals/')) return 'OpenVitals';
    return 'Portfolio';
  }

  const group = contentGroup(new URL(canonical).pathname);
  function measure(name, details) {
    if (enabled) tag('event', name, { content_group: group, ...details });
  }

  function setMeasurement(allow) {
    if (!live) return;
    if (!allow) {
      window[off] = true;
      if (enabled) tag('consent', 'update', denied);
      enabled = false;
      if (started || allow === false) clearAnalyticsCookies();
      return;
    }

    if (enabled || searchURL) return;
    enabled = true;
    window[off] = false;
    if (!started) {
      window.dataLayer = window.dataLayer || [];
      tag('consent', 'default', denied);
    }
    tag('consent', 'update', { ...denied, analytics_storage: 'granted' });
    if (started) return;
    started = true;
    // Set privacy fields before initialization, including for automatic events.
    const referrer = document.referrer && new URL(document.referrer);
    tag('set', {
      send_page_view: false,
      page_location: canonical,
      page_referrer: referrer ? referrer.origin + '/' : '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: lifetime,
      cookie_update: false,
      cookie_flags: 'SameSite=Lax;Secure'
    });
    // Suppress the initial automatic view before the library starts. Send one
    // categorized view per document, never a second one when consent is restored.
    tag('js', new Date());
    tag('config', id, { send_page_view: false, content_group: group });
    measure('page_view');
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  // Only known public destinations. Never include query strings, form values or email subjects.
  // An email click is intent, never a sent message or a confirmed lead.
  const services = new Set([
    '/services/migration-readiness-review/',
    '/services/software-architecture-consulting/', '/services/fractional-solution-architect/',
    '/services/legacy-modernization/', '/services/aws-migration/',
    '/services/ai-integration/', '/services/healthcare-software-architecture/'
  ]);
  const downloads = new Map([
    ['/resources/architecture-decision-record.md', 'adr_template_download'],
    ['/resources/software-due-diligence.md', 'worksheet_download'],
    ['/resources/engineering-handover.md', 'worksheet_download'],
    ['/resources/ai-pilot-review.md', 'worksheet_download'],
    ['/resources/migration-readiness.md', 'worksheet_download'],
    ['/resources/migration-review-example.md', 'review_sample_download'],
    ['/resources/credit-allocation-examples.json', 'example_download']
  ]);
  document.addEventListener('click', event => {
    if (!enabled) return;
    const a = event.target.closest('a[href]');
    if (!a) return;
    if (a.protocol === 'mailto:') measure('email_click');
    else if (a.protocol === 'tel:') measure('phone_click');
    else if (a.origin === origin) {
      if ((a.pathname === '/' && a.hash === '#contact') ||
          (a.pathname === location.pathname && services.has(a.pathname) && a.hash === '#enquire')) {
        measure('contact_click');
      } else if (a.pathname === '/assets/Usman_Iqbal_Resume.pdf') {
        // Opening the CV and explicitly requesting a download are separate actions.
        measure(a.hasAttribute('download') ? 'resume_download' : 'resume_view');
      } else if (a.hasAttribute('download') && downloads.has(a.pathname)) {
        measure(downloads.get(a.pathname), {
          file_name: a.pathname.split('/').pop(),
          link_url: origin + a.pathname
        });
      } else if (a.pathname === '/resources/' && a.pathname !== location.pathname) {
        measure('resources_click');
      } else if (a.pathname === '/services/' && a.pathname !== location.pathname) {
        measure('services_click');
      } else if (services.has(a.pathname) && a.hash === '#sample') {
        // A sample link has its own event, even when it crosses pages. Count each click once.
        measure('review_sample_click', { link_url: origin + a.pathname + '#sample' });
      } else if (services.has(a.pathname) && a.pathname !== location.pathname) {
        measure('service_click', { link_url: origin + a.pathname });
      } else if (a.pathname.startsWith('/toolkit/') && a.pathname !== location.pathname) {
        measure('toolkit_click');
      } else if (['/blog/', '/notes/', '/toolkit/', '/resources/', '/services/'].some(prefix => location.pathname.startsWith(prefix))) {
        if (a.pathname.startsWith('/case-studies/')) measure('case_study_click');
        else if (a.pathname === '/' && a.hash === '#services') measure('services_click');
        else if (a.pathname === '/' && ['#si-workflows', '#approach', '#work', '#experience', '#cybersecurity'].includes(a.hash)) {
          measure('portfolio_section_click');
        }
      }
    }
  });
  // Track explicit toolkit actions without collecting fields, notes, labels or file contents.
  if (location.pathname.startsWith('/toolkit/')) {
    document.addEventListener('ru:tool-download', () => {
      measure('toolkit_download');
    });
    document.addEventListener('ru:tool-copy', () => {
      measure('toolkit_copy');
    });
  }
  document.addEventListener('ru:email-copied', () => {
    measure('email_copy');
  });

  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.until > Date.now() && typeof saved.allow === 'boolean') return saved.allow;
    } catch { /* Storage can be unavailable in private browsing. */ }
    return navigator.globalPrivacyControl || navigator.doNotTrack === '1' ? false : null;
  }

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'analytics-settings';
  settings.textContent = 'Analytics settings';
  settings.setAttribute('aria-controls', 'analytics-choice');
  footer.append(settings);

  const panel = document.createElement('section');
  panel.id = 'analytics-choice';
  panel.className = 'analytics-panel';
  panel.setAttribute('aria-labelledby', 'analytics-heading');
  panel.innerHTML = '<div><h2 id="analytics-heading"></h2>' +
    '<p>Google Analytics uses optional cookies to measure visits, scrolling, link clicks, downloads and use of copy buttons. ' +
    '<a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses data</a></p></div>' +
    '<div class="analytics-actions"><button type="button" value="no">Decline</button>' +
    '<button type="button" value="yes">Allow</button></div>';
  document.body.append(panel);

  // Keep the first skip link and offer a second one for the non-modal choices.
  // They follow the footer in tab order, even when the panel is sticky.
  const jump = document.createElement('a');
  jump.className = 'skip analytics-jump';
  jump.href = '#analytics-choice';
  jump.textContent = 'Analytics choices';
  panel.tabIndex = -1;
  document.querySelector('.skip')?.after(jump);

  let choice = readChoice();
  function show(open) {
    panel.hidden = !open;
    jump.hidden = !open;
    settings.setAttribute('aria-expanded', String(open));
    panel.querySelector('h2').textContent = choice === null ? 'Allow analytics cookies?' :
      'Analytics cookies are ' + (choice ? 'on' : 'off');
  }
  function apply(value) {
    choice = value;
    show(choice === null);
    setMeasurement(choice);
  }

  settings.addEventListener('click', () => {
    show(true);
    panel.querySelector('button').focus();
  });
  // Only adjust keyboard stops behind the sticky panel. Fragment targets can
  // span several screens. The browser already aligns their start for us.
  document.addEventListener('focusin', event => {
    if (panel.hidden || panel.contains(event.target) || event.target.tabIndex < 0 ||
        !event.target.matches(':focus-visible') || getComputedStyle(panel).position !== 'sticky') return;
    const link = event.target.getBoundingClientRect();
    const bar = panel.getBoundingClientRect();
    if (link.bottom > bar.top && link.left < bar.right && link.right > bar.left) {
      const mast = document.querySelector('.mast').getBoundingClientRect();
      const top = Math.min(link.bottom - bar.top + 12, link.top - mast.bottom - 12);
      if (top > 0) window.scrollBy({top, behavior: 'instant'});
    }
  });
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    show(false);
    settings.focus();
  });
  for (const button of panel.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      const allow = button.value === 'yes';
      const restoreFocus = button.matches(':focus-visible');
      try {
        localStorage.setItem(key, JSON.stringify({ allow, until: Date.now() + lifetime * 1000 }));
      } catch { /* Keep the choice for this page only. */ }
      apply(allow);
      if (restoreFocus) settings.focus();
    });
  }
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(readChoice());
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) apply(readChoice());
  });
  apply(choice);
})();
