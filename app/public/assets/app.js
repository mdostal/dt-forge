// Shared client interactions for DT Forge local workbench
(function () {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem('dt-forge-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    root.setAttribute('data-theme', savedTheme);
  }

  function currentTheme() {
    const attr = root.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  const themeBtn = document.getElementById('theme-toggle');
  function syncThemeBtn() {
    if (!themeBtn) return;
    const dark = currentTheme() === 'dark';
    themeBtn.textContent = dark ? 'Light mode' : 'Dark mode';
    themeBtn.setAttribute('aria-pressed', String(dark));
  }
  if (themeBtn) {
    syncThemeBtn();
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('dt-forge-theme', next);
      syncThemeBtn();
    });
  }

  // Page 1: BYOK Setup (/)
  const byokForm = document.getElementById('byok-form');
  if (byokForm) {
    const pill = document.getElementById('config-pill');
    const keyMeta = document.getElementById('key-meta');
    const keyInput = document.getElementById('key');
    const toggleVis = document.getElementById('toggle-key-vis');
    const resultBox = document.getElementById('result');
    const lanesWrap = document.getElementById('lanes-wrap');
    const saveBtn = document.getElementById('save');
    const testBtn = document.getElementById('test');

    function showResult(kind, text) {
      resultBox.hidden = false;
      resultBox.className = 'status-box ' + kind;
      resultBox.textContent = text;
    }

    async function refreshStatus() {
      try {
        const res = await fetch('/api/status');
        const data = await res.json();
        if (data.configured) {
          pill.className = 'badge ok';
          pill.textContent = 'Key configured';
          if (keyMeta) {
            keyMeta.textContent = `Stored in Portunus (${data.project} / ${data.keyName}). Enter a new token below only when replacing it.`;
          }
        } else {
          pill.className = 'badge warn';
          pill.textContent = 'No key configured';
          if (keyMeta) {
            keyMeta.textContent = 'No active Portunus reference yet. Paste your provider key or subscription token to store it locally.';
          }
        }
      } catch {
        pill.className = 'badge err';
        pill.textContent = 'Status unavailable';
      }
    }

    if (toggleVis && keyInput) {
      toggleVis.addEventListener('click', () => {
        const showing = keyInput.type === 'text';
        keyInput.type = showing ? 'password' : 'text';
        toggleVis.textContent = showing ? 'Show' : 'Hide';
        toggleVis.setAttribute('aria-pressed', String(!showing));
      });
    }

    byokForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const value = keyInput.value.trim();
      if (!value) {
        showResult('err', 'Enter an API key or subscription token before saving.');
        keyInput.focus();
        return;
      }
      saveBtn.disabled = true;
      try {
        const res = await fetch('/api/key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'save failed');
        keyInput.value = '';
        showResult('ok', 'Key saved via Portunus stdin pipe. Secret material is never written to disk by the shell.');
        await refreshStatus();
      } catch (err) {
        showResult('err', 'Could not save key: ' + err.message + '. Check that Portunus is installed locally and try again.');
      } finally {
        saveBtn.disabled = false;
      }
    });

    testBtn.addEventListener('click', async () => {
      testBtn.disabled = true;
      try {
        const res = await fetch('/api/test-call', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'test call failed');
        showResult('ok', `Heimdall reachable — ${data.laneCount} routing lane(s) reported.`);
        if (lanesWrap && Array.isArray(data.lanes)) {
          lanesWrap.hidden = false;
          lanesWrap.innerHTML = '<h3>Live Heimdall lane roster</h3><div class="table-wrap"><table><thead><tr><th>Lane ID</th><th>Status</th></tr></thead><tbody>' +
            data.lanes.map((l) => `<tr><td><code>${escapeHtml(l.lane_id)}</code></td><td><span class="badge ${l.status === 'healthy' ? 'ok' : 'warn'}">${escapeHtml(l.status)}</span></td></tr>`).join('') +
            '</tbody></table></div>';
        }
      } catch (err) {
        showResult('err', 'Heimdall test call failed: ' + err.message + '. Verify your key is configured and Heimdall is running.');
      } finally {
        testBtn.disabled = false;
      }
    });

    refreshStatus();
  }

  // Page 2: Shop-Floor Manifest (/models)
  const modelsRoot = document.getElementById('models-page');
  if (modelsRoot) {
    let allModels = [];
    let activeFilter = 'all';

    function renderModels() {
      const tbody = document.getElementById('models-tbody');
      const filtered = activeFilter === 'all' ? allModels : allModels.filter((m) => m.status === activeFilter);
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="5">No models match this filter. Reset the filter to view all entries.</td></tr>';
        return;
      }
      tbody.innerHTML = filtered.map((m) => {
        const badgeCls = m.status === 'printed' ? 'ok' : m.status === 'sliced' ? 'info' : m.status === 'in_raws' ? 'ember' : 'warn';
        const statusLabel = { to_pull: 'To pull', in_raws: 'In raws', sliced: 'Sliced', printed: 'Printed' }[m.status] || m.status;
        const licCls = m.gitTracked ? 'ok' : 'warn';
        const licLabel = m.gitTracked ? `${m.license} · tracked` : `${m.license} · git-ignored`;
        return `<tr>
          <td data-label="Model"><strong>${escapeHtml(m.title)}</strong></td>
          <td data-label="Category">${escapeHtml(m.category)}</td>
          <td data-label="License"><span class="badge ${licCls}">${escapeHtml(licLabel)}</span></td>
          <td data-label="Status"><span class="badge ${badgeCls}">${escapeHtml(statusLabel)}</span></td>
          <td data-label="Creator">${escapeHtml(m.creator)}</td>
        </tr>`;
      }).join('');
    }

    document.querySelectorAll('[data-status-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-status-filter');
        document.querySelectorAll('[data-status-filter]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        renderModels();
      });
    });

    fetch('/api/models')
      .then((r) => r.json())
      .then((data) => {
        allModels = data.models || [];
        document.getElementById('stat-total').textContent = String(data.counts.total);
        document.getElementById('stat-raws').textContent = String(data.counts.in_raws);
        document.getElementById('stat-sliced').textContent = String(data.counts.sliced);
        document.getElementById('stat-printed').textContent = String(data.counts.printed);
        renderModels();

        const logBody = document.getElementById('print-log-tbody');
        if (logBody && Array.isArray(data.printLog)) {
          logBody.innerHTML = data.printLog.map((r) => `<tr>
            <td data-label="Date"><code>${escapeHtml(r.date)}</code></td>
            <td data-label="Model"><strong>${escapeHtml(r.model)}</strong></td>
            <td data-label="Plate">${escapeHtml(r.plate)}</td>
            <td data-label="Settings">${escapeHtml(r.settings)}</td>
            <td data-label="Result"><span class="badge ok">${escapeHtml(r.result)}</span></td>
          </tr>`).join('');
        }

        const recBox = document.getElementById('reconcile-out');
        const recBtn = document.getElementById('run-reconcile');
        if (recBtn && recBox) {
          recBtn.addEventListener('click', () => {
            const ms = data.reconcile?.mismatches || [];
            recBox.hidden = false;
            if (!ms.length) {
              recBox.className = 'status-box ok';
              recBox.textContent = `Checked ${data.reconcile.checked} models. Manifest matches disk evidence.`;
            } else {
              recBox.className = 'status-box warn';
              recBox.textContent = `Checked ${data.reconcile.checked} models — ${ms.length} forward promotion ready: ` +
                ms.map((x) => `${x.title} (${x.from} → ${x.to}: ${x.reason})`).join('; ') +
                `. Apply locally with: ${data.reconcile.command}`;
            }
          });
        }
      })
      .catch(() => {
        const tbody = document.getElementById('models-tbody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="5">Unable to load manifest data. Refresh to retry.</td></tr>';
      });
  }

  // Page 3: Printer Link (/printer)
  const printerRoot = document.getElementById('printer-page');
  if (printerRoot) {
    async function loadPrinter() {
      const res = await fetch('/api/printer');
      const data = await res.json();
      document.getElementById('printer-name').textContent = data.printerName;
      document.getElementById('printer-state').textContent = data.status.state;
      document.getElementById('printer-job').textContent = data.status.jobName;
      document.getElementById('printer-progress-val').textContent = `${data.status.progressPercent}%`;
      document.getElementById('printer-progress-bar').style.width = `${data.status.progressPercent}%`;
      document.getElementById('printer-layers').textContent = `Layer ${data.status.layer} / ${data.status.totalLayers}`;
      document.getElementById('printer-temps').textContent = `Nozzle ${data.status.nozzleTempC}°C · Bed ${data.status.bedTempC}°C · ~${data.status.etaMinutes} min left`;
      document.getElementById('printer-endpoint').textContent = `${data.host} (${data.protocol})`;

      const amsGrid = document.getElementById('ams-grid');
      const trays = data.ams?.[0]?.trays || [];
      amsGrid.innerHTML = trays.map((t) => `<div class="ams-tray">
        <div class="swatch-row">
          <span class="filament-dot" style="background:${escapeHtml(t.color)}" aria-hidden="true"></span>
          <div><strong>Slot ${Number(t.trayId) + 1} · ${escapeHtml(t.label)}</strong><div class="hint">${escapeHtml(t.material)}</div></div>
        </div>
        <div class="progress-track" aria-label="Remaining filament ${t.remainPercent}%"><div class="progress-fill" style="width:${t.remainPercent}%"></div></div>
        <div class="hint"><code>${t.remainPercent}%</code> remaining</div>
      </div>`).join('');

      const stagedList = document.getElementById('staged-list');
      stagedList.innerHTML = (data.stagedFiles || []).map((f) =>
        `<li><code>${escapeHtml(f.remoteName)}</code> — ${escapeHtml(f.state)}</li>`
      ).join('');
    }

    const queueForm = document.getElementById('queue-form');
    const queueOut = document.getElementById('queue-result');
    queueForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const input = document.getElementById('gcode-file');
      try {
        const res = await fetch('/api/printer/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: input.value }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'queue failed');
        queueOut.hidden = false;
        queueOut.className = 'status-box ok';
        queueOut.textContent = `Staged ${data.remoteName} in mock queue. Walk to the Bambu X1C touchscreen to inspect the plate and start the print.`;
        input.value = '';
        await loadPrinter();
      } catch (err) {
        queueOut.hidden = false;
        queueOut.className = 'status-box err';
        queueOut.textContent = err.message;
      }
    });

    loadPrinter().catch(() => {
      document.getElementById('printer-job').textContent = 'Could not load mocked printer telemetry.';
    });
  }

  // Page 4: Knowledge Base (/knowledge)
  const kbRoot = document.getElementById('knowledge-page');
  if (kbRoot) {
    fetch('/api/knowledge')
      .then((r) => r.json())
      .then((data) => {
        const list = document.getElementById('kb-entries');
        list.innerHTML = (data.entries || []).map((e) => `<article class="card">
          <div class="page-head" style="margin-bottom:12px">
            <div>
              <div class="eyebrow">${escapeHtml(e.type)} · added ${escapeHtml(e.added)}</div>
              <h2>${escapeHtml(e.name)}</h2>
            </div>
            <span class="badge info">Status: ${escapeHtml(e.status)}</span>
          </div>
          <p>${escapeHtml(e.summary)}</p>
          <h3>Algorithms &amp; capabilities</h3>
          <ul>${(e.algorithms || []).map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
          <h3>Shop-floor integration notes</h3>
          <p class="lead">${escapeHtml(e.integrationNotes)}</p>
          <div class="btn-row" style="margin-top:16px">
            ${(e.sources || []).map((s) => `<a class="btn btn-secondary" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)}</a>`).join('')}
          </div>
        </article>`).join('');
      })
      .catch(() => {
        document.getElementById('kb-entries').innerHTML = '<div class="status-box err">Unable to load knowledge-base entries.</div>';
      });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
