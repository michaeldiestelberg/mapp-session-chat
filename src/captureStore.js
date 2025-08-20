class CaptureStore {
  constructor() {
    this.reset();
  }

  reset() {
    this.capturing = false;
    this.startedAt = null;
    this.stoppedAt = null;
    this.eventsBySession = new Map(); // sessionId -> { count, events: [] }
    this.total = 0;
  }

  start() {
    this.reset();
    this.capturing = true;
    this.startedAt = new Date();
  }

  stop() {
    this.capturing = false;
    this.stoppedAt = new Date();
  }

  ingest(event, sessionId) {
    if (!this.capturing) return;
    if (!sessionId) return;
    const key = String(sessionId);
    let bucket = this.eventsBySession.get(key);
    if (!bucket) {
      bucket = { count: 0, events: [] };
      this.eventsBySession.set(key, bucket);
    }
    bucket.count += 1;
    bucket.events.push(event);
    this.total += 1;
  }

  summary() {
    const sessions = [];
    for (const [sessionId, bucket] of this.eventsBySession.entries()) {
      sessions.push({ sessionId, count: bucket.count });
    }
    sessions.sort((a, b) => b.count - a.count || a.sessionId.localeCompare(b.sessionId));
    return {
      capturing: this.capturing,
      startedAt: this.startedAt,
      stoppedAt: this.stoppedAt,
      total: this.total,
      sessions,
    };
  }

  getSessionEvents(sessionId) {
    const bucket = this.eventsBySession.get(String(sessionId));
    return bucket?.events ?? [];
  }
}

export const captureStore = new CaptureStore();

