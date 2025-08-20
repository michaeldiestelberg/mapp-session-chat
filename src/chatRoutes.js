import express from 'express';
import { openai } from './openaiClient.js';
import { appendMessage, getHistory, resetHistory, setHistory } from './chatStore.js';
import { captureStore } from './captureStore.js';
import { importStore } from './importStore.js';

function pruneEventForContext(evObj) {
  const o = evObj || {};
  const pruned = {
    id: o.id,
    timestamp: o.timestamp,
    user: o.user ? { id: o.user.id, customerId: o.user.customerId } : undefined,
    session: o.session ? { id: o.session.id, requestSequenceNumber: o.session.requestSequenceNumber, startTimestamp: o.session.startTimestamp } : undefined,
    page: o.page ? { id: o.page.id, name: o.page.name, url: o.page.url, pageOrder: o.page.pageOrder } : undefined,
    location: o.location ? { countryCode: o.location.countryCode, city: o.location.city } : undefined,
    campaign: o.campaign ? { name: o.campaign.name, campaignTrackType: o.campaign.campaignTrackType } : undefined,
    device: o.device ? { deviceClass: o.device.deviceClass, deviceEverId: o.device.deviceEverId } : undefined,
    browser: o.browser ? { name: o.browser.name, version: o.browser.version, fullName: o.browser.fullName } : undefined,
    platform: o.platform ? { name: o.platform.name, version: o.platform.version, fullName: o.platform.fullName } : undefined,
    requestUrl: o.requestUrl,
    referrerUrl: o.referrerUrl,
  };
  // Remove undefined keys
  Object.keys(pruned).forEach(k => pruned[k] === undefined && delete pruned[k]);
  return pruned;
}

export const chatRouter = express.Router();

chatRouter.get('/history', (req, res) => {
  const { sessionId } = req.query;
  const history = getHistory(sessionId);
  res.json({ sessionId, messages: history });
});

chatRouter.post('/reset', (req, res) => {
  const { sessionId } = req.body || {};
  resetHistory(sessionId);
  res.json({ ok: true });
});

chatRouter.post('/send', async (req, res) => {
  const { sessionId, sessionSource, message, contextEvents, contextRefs, systemPrompt } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Missing message' });
  if (!process.env.OPENAI_API_KEY) return res.status(500).json({ error: 'OPENAI_API_KEY not configured' });

  // Current chat history (do not append yet so we can add a one-off context just for this turn)
  const history = getHistory(sessionId);

  // Compose messages for model
  const sys = typeof systemPrompt === 'string' && systemPrompt.trim()
    ? systemPrompt.trim()
    : 'You are a helpful assistant focused on analyzing ecommerce web session events.';
  const messages = [
    { role: 'system', content: sys },
    ...history,
  ];
  if (Array.isArray(contextEvents) && contextEvents.length > 0) {
    // Backward compatibility: if client sent raw events, still include, but prune
    const safe = contextEvents.slice(0, 50).map(e => pruneEventForContext(e.event || e));
    const contextText = `Additional context events (JSON):\n${JSON.stringify(safe, null, 2)}`;
    messages.push({ role: 'user', content: contextText });
  } else if (Array.isArray(contextRefs) && contextRefs.length > 0) {
    // Preferred path: look up events on the server and prune
    const raw = (sessionSource === 'imported' ? importStore.getSessionEvents(sessionId) : captureStore.getSessionEvents(sessionId)) || [];
    const byOffset = new Map(raw.map(ev => [String(ev.offset), ev]));
    const selected = [];
    for (const ref of contextRefs) {
      const off = ref && (ref.offset != null ? String(ref.offset) : null);
      if (!off) continue;
      const ev = byOffset.get(off);
      if (!ev) continue;
      try {
        const obj = JSON.parse(ev.value);
        selected.push({ partition: ev.partition, offset: ev.offset, timestamp: ev.timestamp, event: pruneEventForContext(obj) });
      } catch (_) {
        // skip non-JSON
      }
      if (selected.length >= 50) break; // cap
    }
    if (selected.length) {
      const contextText = `Additional context events (JSON):\n${JSON.stringify(selected, null, 2)}`;
      messages.push({ role: 'user', content: contextText });
    }
  }
  messages.push({ role: 'user', content: message });

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('Cache-Control', 'no-cache');

  try {
    const model = process.env.OPENAI_MODEL || 'gpt-5';
    const stream = await openai.chat.completions.create({
      model,
      messages,
      stream: true,
      // temperature omitted to satisfy models that only support default
    });

    let assistant = '';
    for await (const part of stream) {
      const token = part?.choices?.[0]?.delta?.content || '';
      if (token) {
        assistant += token;
        res.write(token);
      }
    }
    // Persist this turn (without adding one-off context events)
    appendMessage(sessionId, 'user', message);
    appendMessage(sessionId, 'assistant', assistant);
    res.end();
  } catch (err) {
    console.error('Chat stream error:', err?.message || err);
    // Try to return some error info to the stream
    try { res.write(`\n[error] ${err?.message || 'Chat failed'}`); } catch (_) {}
    res.end();
  }
});
