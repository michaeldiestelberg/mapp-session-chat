async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  if (!res.ok) throw new Error((await res.json()).error || res.statusText);
  return res.json();
}

const statusEl = document.getElementById('status');
const metaEl = document.getElementById('meta');
const gridEl = document.getElementById('grid');
const importGridEl = document.getElementById('importGrid');
const importMetaEl = document.getElementById('importMeta');
const errorEl = document.getElementById('error');
const connStatusEl = document.getElementById('connStatus');
const connMetaEl = document.getElementById('connMeta');
const connLogsEl = document.getElementById('connLogs');

function renderSummary(summary) {
  statusEl.textContent = summary.capturing ? 'Capturing…' : 'Stopped';
  metaEl.textContent = `Total events: ${summary.total} | Sessions: ${summary.sessions.length}`;
  gridEl.innerHTML = '';
  for (const s of summary.sessions) {
    const card = document.createElement('div');
    card.className = 'card';
    const href = `/session.html?id=${encodeURIComponent(s.sessionId)}`;
    const dlHref = `/api/sessions/${encodeURIComponent(s.sessionId)}/export`;
    card.innerHTML = `
      <div class="card-header">
        <a href="${href}" class="card-title" title="${s.sessionId}"><strong>${s.sessionId}</strong></a>
        <a href="${dlHref}" class="icon-link" title="Download JSON" aria-label="Download JSON">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 3v10.586l3.293-3.293 1.414 1.414L12 17.414l-4.707-4.707 1.414-1.414L11 13.586V3h2zM5 19h14v2H5z"/>
          </svg>
        </a>
      </div>
      <div>${s.count} events</div>`;
    gridEl.appendChild(card);
  }
}

async function refresh() {
  try {
    errorEl.textContent = '';
    const summary = await api('/api/sessions');
    renderSummary(summary);
  } catch (e) {
    errorEl.textContent = e.message;
  }
}

document.getElementById('startBtn').addEventListener('click', async () => {
  try {
    errorEl.textContent = '';
    await api('/api/capture/start', { method: 'POST' });
    await refresh();
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

document.getElementById('stopBtn').addEventListener('click', async () => {
  try {
    errorEl.textContent = '';
    await api('/api/capture/stop', { method: 'POST' });
    await refresh();
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

refresh();

async function refreshKafkaStatus() {
  try {
    const s = await api('/api/debug/runtime');
    connStatusEl.textContent = s.connected ? 'Connected' : (s.initialized ? 'Disconnected' : 'Idle');
    connMetaEl.textContent = `Topic: ${s.topic || '-'} | Group: ${s.groupId || '-'} | Received: ${s.messagesReceived} | Ingested: ${s.messagesIngested}`;
    const logs = (s.logs || []).slice(-200).join('\n');
    if (connLogsEl.textContent !== logs) connLogsEl.textContent = logs;
  } catch (_) {
    connStatusEl.textContent = 'Unknown';
  }
}

document.getElementById('connectBtn').addEventListener('click', async () => {
  try {
    const startFrom = document.getElementById('startFrom')?.value || 'resume';
    await api('/api/kafka/connect', { method: 'POST', body: JSON.stringify({ mode: startFrom }) });
    await refreshKafkaStatus();
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

document.getElementById('disconnectBtn').addEventListener('click', async () => {
  try {
    await api('/api/kafka/disconnect', { method: 'POST' });
    await refreshKafkaStatus();
  } catch (e) {
    errorEl.textContent = e.message;
  }
});

setInterval(refreshKafkaStatus, 2000);
refreshKafkaStatus();

// Imported sessions rendering
async function refreshImported() {
  try {
    const data = await api('/api/imported');
    const sessions = data.sessions || [];
    importMetaEl.textContent = `Sessions: ${sessions.length}`;
    importGridEl.innerHTML = '';
    for (const s of sessions) {
      const card = document.createElement('div');
      card.className = 'card';
      const href = `/session.html?id=${encodeURIComponent(s.sessionId)}&source=imported`;
      card.innerHTML = `
        <div class="card-header">
          <a href="${href}" class="card-title" title="${s.sessionId}"><strong>${s.sessionId}</strong></a>
        </div>
        <div>${s.count} events</div>`;
      importGridEl.appendChild(card);
    }
  } catch (_) {}
}

refreshImported();

// Import flow: pick JSON file and POST its parsed content
const importBtn = document.getElementById('importBtn');
const importFile = document.getElementById('importFile');
if (importBtn && importFile) {
  importBtn.addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', async () => {
    const file = importFile.files && importFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await fetch('/api/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) });
      if (!res.ok) throw new Error((await res.json()).error || 'Import failed');
      await refreshImported();
      importFile.value = '';
    } catch (e) {
      alert(`Import failed: ${e.message}`);
    }
  });
}
