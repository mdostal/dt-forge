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
  if (themeBtn) {
    syncTheme();
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('dt-forge-site-theme', next);
      syncTheme();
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
        copyBtn.textContent = 'Copied';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1800);
      } catch {
        copyBtn.textContent = 'Select & copy';
      }
    });
  }
})();
