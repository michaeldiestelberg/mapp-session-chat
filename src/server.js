import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { captureStore } from './captureStore.js';
import { initConsumer, disconnectConsumer } from './kafkaConsumer.js';
import { chatRouter } from './chatRoutes.js';
import { importStore } from './importStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Static UI
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/api/chat', chatRouter);

// System prompt presets
app.get('/api/system-prompts/mindset', async (req, res) => {
  try {
    const filePath = path.resolve(process.cwd(), 'system-prompt_mindset.md');
    const content = await fs.readFile(filePath, 'utf8');
    res.json({ content });
  } catch (e) {
    res.status(404).json({ error: 'system-prompt_mindset.md not found' });
  }
});

// API
app.post('/api/capture/start', (req, res) => {
  if (captureStore.capturing) return res.status(400).json({ error: 'Already capturing' });
  captureStore.start();
  res.json({ startedAt: captureStore.startedAt });
});

app.post('/api/capture/stop', (req, res) => {
  if (!captureStore.capturing) return res.status(400).json({ error: 'Not capturing' });
  captureStore.stop();
  res.json(captureStore.summary());
});

app.get('/api/sessions', (req, res) => {
  res.json(captureStore.summary());
});

app.get('/api/sessions/:id', (req, res) => {
  const source = (req.query.source || 'captured').toString();
  if (source === 'imported') {
    const events = importStore.getSessionEvents(req.params.id);
    return res.json({ sessionId: req.params.id, count: events.length, events });
  }
  const events = captureStore.getSessionEvents(req.params.id);
  res.json({ sessionId: req.params.id, count: events.length, events });
});

// Export a captured session as JSON download
app.get('/api/sessions/:id/export', (req, res) => {
  const sessionId = req.params.id;
  const events = captureStore.getSessionEvents(sessionId);
  const payload = {
    version: 1,
    type: 'mindset-session',
    sessionId,
    count: events.length,
    createdAt: new Date().toISOString(),
    events,
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="session-${encodeURIComponent(sessionId)}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

// Import a session JSON payload
app.post('/api/import', async (req, res) => {
  try {
    const body = req.body || {};
    let sessionId = body.sessionId;
    let events = body.events;
    if (!sessionId && body.type === 'mindset-session') {
      sessionId = body.sessionId;
      events = body.events;
    }
    if (!sessionId || !Array.isArray(events)) return res.status(400).json({ error: 'Invalid import payload: expected { sessionId, events[] }' });
    importStore.importSession(sessionId, events);
    res.json({ ok: true, imported: { sessionId, count: events.length } });
  } catch (e) {
    res.status(400).json({ error: e?.message || 'Import failed' });
  }
});

// List imported sessions
app.get('/api/imported', (req, res) => {
  res.json(importStore.summary());
});

// Simple debug endpoint to verify effective config (password masked)
app.get('/api/debug/config', async (req, res) => {
  try {
    const { loadKafkaConfig } = await import('./config.js');
    const cfg = loadKafkaConfig();
    const mask = (s) => {
      if (!s) return null;
      const str = String(s);
      const len = str.length;
      if (len <= 4) return '*'.repeat(len);
      return `${str.slice(0, 2)}${'*'.repeat(len - 4)}${str.slice(-2)} (len:${len})`;
    };
    res.json({
      brokers: cfg.brokers,
      topic: cfg.topic,
      groupId: cfg.groupId,
      clientId: cfg.clientId,
      ssl: !!cfg.ssl,
      saslMechanism: cfg.sasl?.mechanism || null,
      username: cfg.sasl?.username || null,
      password: mask(cfg.sasl?.password || ''),
    });
  } catch (e) {
    res.status(500).json({ error: e.message || String(e) });
  }
});

// Runtime debug endpoint: consumption stats and last message metadata
app.get('/api/debug/runtime', async (req, res) => {
  try {
    const { runtimeStats } = await import('./runtimeStats.js');
    res.json({
      initialized: runtimeStats.initialized,
      connected: runtimeStats.connected,
      topic: runtimeStats.topic,
      groupId: runtimeStats.groupId,
      clientId: runtimeStats.clientId,
      messagesReceived: runtimeStats.messagesReceived,
      messagesIngested: runtimeStats.messagesIngested,
      lastMessageAt: runtimeStats.lastMessageAt,
      lastMessage: runtimeStats.lastMessage,
      events: runtimeStats.events,
      lastError: runtimeStats.lastError,
      fromBeginning: /^(1|true|yes)$/i.test(process.env.KAFKA_FROM_BEGINNING || ''),
      logs: runtimeStats.logs,
    });
  } catch (e) {
    res.status(500).json({ error: e.message || String(e) });
  }
});

const port = process.env.PORT || 3000;

// Boot server (Kafka connection is now manual via API)
const server = app.listen(port, () => {
  console.log(`Web UI available at http://localhost:${port}`);
});

// Kafka control endpoints
app.post('/api/kafka/connect', async (req, res) => {
  try {
    const { runtimeStats } = await import('./runtimeStats.js');
    const mode = (req.body && req.body.mode) || 'resume';
    await initConsumer({ mode });
    res.json({ ok: true, status: runtimeStats });
  } catch (e) {
    const { runtimeStats } = await import('./runtimeStats.js');
    runtimeStats.lastError = e?.message || String(e);
    res.status(500).json({ ok: false, error: runtimeStats.lastError, status: runtimeStats });
  }
});

app.post('/api/kafka/disconnect', async (req, res) => {
  try {
    await disconnectConsumer();
    const { runtimeStats } = await import('./runtimeStats.js');
    res.json({ ok: true, status: runtimeStats });
  } catch (e) {
    const { runtimeStats } = await import('./runtimeStats.js');
    runtimeStats.lastError = e?.message || String(e);
    res.status(500).json({ ok: false, error: runtimeStats.lastError, status: runtimeStats });
  }
});

process.on('SIGINT', async () => {
  console.log('Shutting down...');
  server.close(() => process.exit(0));
});
