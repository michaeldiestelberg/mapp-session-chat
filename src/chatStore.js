const store = new Map(); // sessionId -> [{ role: 'user'|'assistant'|'system', content }]

export function getHistory(sessionId) {
  const key = String(sessionId || 'global');
  return store.get(key) || [];
}

export function setHistory(sessionId, messages) {
  const key = String(sessionId || 'global');
  store.set(key, messages);
}

export function appendMessage(sessionId, role, content) {
  const key = String(sessionId || 'global');
  const arr = store.get(key) || [];
  arr.push({ role, content });
  store.set(key, arr);
  return arr;
}

export function resetHistory(sessionId) {
  const key = String(sessionId || 'global');
  store.set(key, []);
}

