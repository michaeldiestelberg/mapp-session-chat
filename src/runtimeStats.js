export const runtimeStats = {
  initialized: false,
  connected: false,
  topic: null,
  groupId: null,
  clientId: null,
  messagesReceived: 0,
  messagesIngested: 0,
  lastMessageAt: null,
  lastMessage: {
    partition: null,
    offset: null,
    sessionId: null,
    valuePreview: null,
    valueLength: 0,
  },
  events: {
    heartbeats: 0,
    groupJoins: 0,
    fetches: 0,
    commits: 0,
    crashes: 0,
    timeouts: 0,
    disconnects: 0,
    connects: 0,
  },
  lastError: null,
  logs: [],
};

function nowIso() {
  return new Date().toISOString();
}

export function runtimeLog(line) {
  const entry = `[${nowIso()}] ${line}`;
  runtimeStats.logs.push(entry);
  if (runtimeStats.logs.length > 300) runtimeStats.logs.shift();
}

