class ImportStore {
  constructor() {
    this.eventsBySession = new Map();
  }

  importSession(sessionId, events) {
    const sid = String(sessionId);
    if (!Array.isArray(events)) throw new Error('events must be an array');
    this.eventsBySession.set(sid, { count: events.length, events: events.map(e => ({ ...e })) });
  }

  summary() {
    const sessions = [];
    for (const [sessionId, bucket] of this.eventsBySession.entries()) {
      sessions.push({ sessionId, count: bucket.count });
    }
    sessions.sort((a, b) => b.count - a.count || a.sessionId.localeCompare(b.sessionId));
    return { sessions };
  }

  getSessionEvents(sessionId) {
    const bucket = this.eventsBySession.get(String(sessionId));
    return bucket?.events ?? [];
  }
}

export const importStore = new ImportStore();

