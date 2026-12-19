(function () {
  const root = document.documentElement;
  const saved = localStorage.getItem('dt-forge-site-theme');
  if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);

  function currentTheme() {
    const attr = root.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  const themeBtn = document.getElementById('theme-toggle');
  function syncTheme() {
    if (!themeBtn) return;
    const dark = currentTheme() === 'dark';
    themeBtn.textContent = dark ? 'Light mode' : 'Dark mode';
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  // The dostal-tools motion kit (28 KB) loads when the page is idle, or sooner when the theme button is
  // hovered or focused. A click that beats it still changes the theme, just without the wipe.
  let kit = null;
  const loadKit = () => import('./motion-kit.js').then((m) => { kit = m; return m; }, () => null);
  window.addEventListener('load', () => (window.requestIdleCallback || ((fn) => setTimeout(fn, 1500)))(() => loadKit()));
  const reduced = () => root.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (themeBtn) {
    syncTheme();
    ['pointerenter', 'focus', 'touchstart'].forEach((type) => themeBtn.addEventListener(type, loadKit, { once: true, passive: true }));
    themeBtn.addEventListener('click', (event) => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      const apply = () => {
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('dt-forge-site-theme', next); } catch (e) { /* private mode */ }
        syncTheme();
      };
      // The new theme spreads from the button (the kit's themeWipe); under reduced motion it just changes.
      if (kit) kit.themeWipe(apply, { from: event }); else apply();
    });
  }

  // Scroll reveals: only what starts below the first screen waits, so nothing on screen ever blinks out.
  if ('IntersectionObserver' in window && !reduced()) {
    const items = Array.from(document.querySelectorAll('.section-head, .cap-card, .arch-step, .preview-shell'))
      .filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        entry.target.classList.add('rv-in');
        setTimeout(() => entry.target.classList.remove('rv-wait', 'rv-in'), 900);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => {
      const sibs = Array.from(el.parentElement.children).filter((c) => items.includes(c));
      el.style.setProperty('--rv-i', String(Math.min(sibs.indexOf(el), 5)));
      el.classList.add('rv-wait');
      io.observe(el);
    });
  }

  // Interactive preview tabs
  const tabs = Array.from(document.querySelectorAll('[data-preview-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-preview-panel]'));
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const id = tab.getAttribute('data-preview-tab');
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      panels.forEach((p) => { p.hidden = p.getAttribute('data-preview-panel') !== id; });
    });
  });

  // Quickstart snippet tabs
  const qTabs = Array.from(document.querySelectorAll('[data-qs-tab]'));
  const qCode = document.getElementById('qs-code');
  const SNIPPETS = {
    app: `# Clone and run the zero-dependency BYOK workbench locally
git clone https://github.com/mdostal/dt-forge.git
cd dt-forge/app
DT_FORGE_MOCK=1 npm start
# Open http://localhost:4173`,
    manifest: `# Check MODELS.md status against raws/, sliced/, and print-log.md
python3 scripts/reconcile_models.py

# Apply forward-only status promotions (⬜ -> ✅ -> 🎚️ -> 🖨️)
python3 scripts/reconcile_models.py --apply`,
    printer: `# Store Bambu X1C LAN credentials in Portunus (never in repo files)
printf '%s' '192.0.2.42'      | portunus drop dt-forge-printer-host        dt-forge-printer-host        --project dt-forge --backend local --stdin
printf '%s' '00M09A000000000' | portunus drop dt-forge-printer-serial      dt-forge-printer-serial      --project dt-forge --backend local --stdin
printf '%s' '12345678'        | portunus drop dt-forge-printer-access-code dt-forge-printer-access-code --project dt-forge --backend local --stdin

# Run unit tests (read-only status/AMS + safe file staging, no real hardware call)
cd printer && npm test`,
  };
  let activeSnippet = 'app';
  qTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSnippet = btn.getAttribute('data-qs-tab');
      qTabs.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      if (qCode) qCode.textContent = SNIPPETS[activeSnippet];
    });
  });

  const copyBtn = document.getElementById('copy-qs');
  if (copyBtn && qCode) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(qCode.textContent);
        // The kit's check draws itself beside the word (already drawn under reduced motion).
        const k = kit || await loadKit();
        if (k) {
          const tick = k.checkmark();
          copyBtn.replaceChildren(tick, ' Copied');
          k.drawCheck(tick);
        } else copyBtn.textContent = 'Copied';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1800);
      } catch {
        copyBtn.textContent = 'Select & copy';
      }
    });
  }
})();
