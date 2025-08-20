function qs(name) {
  const u = new URL(location.href);
  return u.searchParams.get(name);
}

async function api(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

function createTree(value, depth = 0) {
  const container = document.createElement('div');
  container.className = 'tree json';

  function renderNode(key, val, parent, d) {
    const li = document.createElement('li');
    const isObject = val && typeof val === 'object' && !Array.isArray(val);
    const isArray = Array.isArray(val);
    const hasChildren = isObject ? Object.keys(val).length > 0 : (isArray ? val.length > 0 : false);

    const toggle = document.createElement('span');
    toggle.className = 'toggle';
    toggle.textContent = hasChildren ? '▶' : '•';
    toggle.style.visibility = hasChildren ? 'visible' : 'hidden';

    const keyEl = document.createElement('span');
    keyEl.className = 'key';
    keyEl.textContent = key != null ? String(key) : '(root)';

    const typeEl = document.createElement('span');
    const type = isArray ? `Array[${val.length}]` : (isObject ? 'Object' : typeof val);
    typeEl.className = 'type';
    typeEl.textContent = `: ${type}`;

    const kv = document.createElement('span');
    kv.className = 'kv';
    if (!isObject && !isArray) {
      kv.textContent = ` = ${JSON.stringify(val)}`;
    }

    li.appendChild(toggle);
    li.appendChild(keyEl);
    li.appendChild(typeEl);
    li.appendChild(kv);

    const children = document.createElement('ul');
    children.style.display = 'none';
    li.appendChild(children);

    function expandOneLevel() {
      if (!hasChildren) return;
      children.innerHTML = '';
      if (isArray) {
        for (let i = 0; i < val.length; i++) {
          renderNode(i, val[i], children, d + 1);
        }
      } else if (isObject) {
        for (const k of Object.keys(val)) {
          renderNode(k, val[k], children, d + 1);
        }
      }
      children.style.display = '';
      toggle.textContent = '▼';
    }

    toggle.addEventListener('click', () => {
      if (!hasChildren) return;
      if (children.style.display === 'none') {
        expandOneLevel();
      } else {
        children.style.display = 'none';
        toggle.textContent = '▶';
      }
    });

    parent.appendChild(li);
  }

  const root = document.createElement('ul');
  renderNode(null, value, root, depth);
  container.appendChild(root);
  return container;
}

function valueToId(val) {
  try {
    const obj = JSON.parse(val);
    return obj && obj.id ? String(obj.id) : null;
  } catch (_) {
    return null;
  }
}

function parseValue(val) {
  try {
    return JSON.parse(val);
  } catch (_) {
    return val; // show raw string
  }
}

async function main() {
  const sessionId = qs('id');
  const sessionSource = qs('source') || 'captured';
  const title = document.getElementById('title');
  const meta = document.getElementById('meta');
  const errorEl = document.getElementById('error');
  const list = document.getElementById('list');
  const chatDialog = document.getElementById('chatDialog');
  const chatInput = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  const resetBtn = document.getElementById('resetChat');
  const systemPromptEl = document.getElementById('systemPrompt');

  title.textContent = `Session ${sessionId}`;

  try {
    const data = await api(`/api/sessions/${encodeURIComponent(sessionId)}?source=${encodeURIComponent(sessionSource)}`);
    meta.textContent = `${data.count} events`;
    list.innerHTML = '';
    // Store events globally for chat context selection
    window.__SESSION_EVENTS = data.events || [];
    data.events.forEach((ev, idx) => {
      const item = document.createElement('div');
      item.className = 'item';
      const head = document.createElement('div');
      head.className = 'item-head';
      const evId = valueToId(ev.value) || ev.offset || `#${idx + 1}`;
      const cbId = `ev_${idx}`;
      head.innerHTML = `<div style="display:flex;align-items:center;gap:8px"><input type="checkbox" class="ev-check" id="${cbId}" data-index="${idx}"><label for="${cbId}" style="cursor:pointer"><strong>${evId}</strong></label> <span class="muted">partition ${ev.partition}, offset ${ev.offset}</span></div>`;
      const badge = document.createElement('span');
      badge.className = 'badge';
      const dt = ev.timestamp ? new Date(ev.timestamp) : null;
      badge.textContent = dt ? dt.toLocaleString() : '';
      head.appendChild(badge);
      item.appendChild(head);

      const parsed = parseValue(ev.value);
      const tree = createTree(parsed);
      item.appendChild(tree);
      list.appendChild(item);
    });

    document.getElementById('collapseAll').addEventListener('click', () => {
      document.querySelectorAll('.tree ul').forEach(ul => { ul.style.display = 'none'; });
      document.querySelectorAll('.toggle').forEach(t => { if (t.textContent === '▼') t.textContent = '▶'; });
    });

    document.getElementById('expandLevel1').addEventListener('click', () => {
      document.querySelectorAll('.tree > ul > li > ul').forEach(ul => { ul.style.display = ''; });
      document.querySelectorAll('.tree > ul > li > .toggle').forEach(t => { if (t.textContent !== '•') t.textContent = '▼'; });
    });
    const selectAll = document.getElementById('selectAll');
    if (selectAll) {
      selectAll.addEventListener('change', (e) => {
        const checked = e.target.checked;
        document.querySelectorAll('.ev-check').forEach(cb => { cb.checked = checked; });
      });
    }
  } catch (e) {
    errorEl.textContent = e.message;
  }

  // Chat UI
  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `chat-message ${role}`;
    div.textContent = text;
    chatDialog.appendChild(div);
    chatDialog.scrollTop = chatDialog.scrollHeight;
  }

  // Initialize system prompt with default
  if (systemPromptEl && !systemPromptEl.value) {
    systemPromptEl.value = 'You are a helpful assistant focused on analyzing ecommerce web session events.';
  }

  // Presets now target the system prompt input
  document.querySelectorAll('.preset').forEach(btn => {
    btn.addEventListener('click', async () => {
      const loader = btn.getAttribute('data-load');
      if (loader === 'mindset') {
        try {
          const res = await fetch('/api/system-prompts/mindset');
          if (res.ok) {
            const data = await res.json();
            if (systemPromptEl) systemPromptEl.value = data.content || '';
            if (systemPromptEl) systemPromptEl.focus();
            return;
          }
        } catch (_) {}
      }
      const v = btn.getAttribute('data-text') || '';
      if (systemPromptEl) systemPromptEl.value = v;
      if (systemPromptEl) systemPromptEl.focus();
    });
  });

  async function handleSend() {
    const text = chatInput.value.trim();
    if (!text) return;
    appendMessage('user', text);
    chatInput.value = '';
    // Stream assistant response
    const assistantEl = document.createElement('div');
    assistantEl.className = 'chat-message assistant';
    assistantEl.textContent = '';
    chatDialog.appendChild(assistantEl);
    chatDialog.scrollTop = chatDialog.scrollHeight;

    const selectedChecks = Array.from(document.querySelectorAll('.ev-check:checked'));
    const contextRefs = selectedChecks.map(cb => {
      const idx = Number(cb.getAttribute('data-index'));
      const ev = (window.__SESSION_EVENTS || [])[idx];
      if (!ev) return null;
      return { offset: ev.offset };
    }).filter(Boolean);

    const res = await fetch('/api/chat/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, sessionSource, message: text, contextRefs, systemPrompt: systemPromptEl ? systemPromptEl.value : undefined }),
    });
    if (!res.ok || !res.body) {
      assistantEl.textContent = 'Chat failed to start';
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let done = false;
    while (!done) {
      const { value, done: d } = await reader.read();
      done = d;
      if (value) {
        const chunk = decoder.decode(value, { stream: true });
        assistantEl.textContent += chunk;
        chatDialog.scrollTop = chatDialog.scrollHeight;
      }
    }
    // Uncheck after send
    selectedChecks.forEach(cb => { cb.checked = false; });
    const sa = document.getElementById('selectAll');
    if (sa) sa.checked = false;
  }

  sendBtn.addEventListener('click', handleSend);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Load existing chat history
  async function loadHistory() {
    try {
      const res = await fetch(`/api/chat/history?sessionId=${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = await res.json();
      (data.messages || []).forEach(m => appendMessage(m.role, m.content));
    } catch (_) {}
  }

  resetBtn.addEventListener('click', async () => {
    try {
      await fetch('/api/chat/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId }) });
      chatDialog.innerHTML = '';
    } catch (_) {}
  });

  await loadHistory();
}

main();
