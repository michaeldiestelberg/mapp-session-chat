import kafkajsPkg from 'kafkajs';
const { Kafka, logLevel, CompressionTypes, CompressionCodecs } = kafkajsPkg;
import LZ4 from 'kafkajs-lz4';
// Register LZ4 codec so the consumer can handle LZ4-compressed batches
try {
  const lz4 = new LZ4();
  CompressionCodecs[CompressionTypes.LZ4] = lz4.codec || lz4;
  console.log('Registered LZ4 compression codec for KafkaJS');
} catch (e) {
  console.warn('Failed to register LZ4 codec:', e?.message || String(e));
}
import { loadKafkaConfig } from './config.js';
import { captureStore } from './captureStore.js';
import { runtimeStats, runtimeLog } from './runtimeStats.js';

function extractSessionId(msg) {
  // Try JSON body first
  try {
    const obj = JSON.parse(msg);
    if (obj == null || typeof obj !== 'object') return undefined;
    if (Object.prototype.hasOwnProperty.call(obj, 'session.id')) return obj['session.id'];
    if (obj.session && (obj.session.id || obj.session.sessionId || obj.session.session_id)) {
      return obj.session.id || obj.session.sessionId || obj.session.session_id;
    }
    if (obj.sessionId || obj.session_id) return obj.sessionId || obj.session_id;
  } catch (_) {
    // ignore parse error
  }
  return undefined;
}

let consumerRef = null;
let topicRef = null;
let runStarted = false;

export async function initConsumer(options = {}) {
  if (consumerRef) return { consumer: consumerRef, topic: topicRef };
  const cfg = loadKafkaConfig();
  const mask = (s) => {
    if (!s) return null;
    const str = String(s);
    const len = str.length;
    if (len <= 4) return '*'.repeat(len);
    return `${str.slice(0, 2)}${'*'.repeat(len - 4)}${str.slice(-2)} (len:${len})`;
  };
  const summary = {
    brokers: cfg.brokers,
    topic: cfg.topic,
    groupId: cfg.groupId,
    clientId: cfg.clientId,
    username: cfg.sasl?.username || null,
    password: mask(cfg.sasl?.password || ''),
  };
  console.log('Kafka config summary:', summary);
  runtimeLog(`Connecting to Kafka topic ${cfg.topic} as group ${cfg.groupId}`);
  runtimeLog(`Security: ssl=${cfg.ssl ? 'on' : 'off'}, sasl=${cfg.sasl ? cfg.sasl.mechanism : 'none'}`);
  const lvl = String(process.env.KAFKA_LOG_LEVEL || 'nothing').toLowerCase();
  const levelMap = {
    nothing: logLevel.NOTHING,
    error: logLevel.ERROR,
    warn: logLevel.WARN,
    info: logLevel.INFO,
    debug: logLevel.DEBUG,
  };
  const kafka = new Kafka({
    clientId: cfg.clientId,
    brokers: cfg.brokers,
    ssl: cfg.ssl,
    sasl: cfg.sasl,
    logLevel: levelMap[lvl] ?? logLevel.NOTHING,
  });

  const consumer = kafka.consumer({ groupId: cfg.groupId });
  await consumer.connect();
  // UI controls start position by mode: 'latest' = only new, 'resume' = continue
  const fromBeginning = false;
  await consumer.subscribe({ topic: cfg.topic, fromBeginning });
  topicRef = cfg.topic;
  consumerRef = consumer;

  // Seed runtime stats
  runtimeStats.initialized = true;
  runtimeStats.connected = true;
  runtimeStats.topic = cfg.topic;
  runtimeStats.groupId = cfg.groupId;
  runtimeStats.clientId = cfg.clientId;
  runtimeLog(`Kafka consumer connected (mode=${options.mode || 'resume'}) as group ${cfg.groupId} and subscribed`);

  // Start the consumer loop without awaiting it (runs until process exit)
  consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      runStarted = true;
      runtimeStats.messagesReceived += 1;
      runtimeStats.lastMessageAt = new Date();
      const value = message.value?.toString();
      if (!value) return;
      const sid = extractSessionId(value) || (message.headers && (message.headers['session.id'] || message.headers['sessionId']));
      runtimeStats.lastMessage = {
        partition,
        offset: message.offset,
        sessionId: sid ? String(sid) : null,
        valuePreview: value.length > 200 ? `${value.slice(0, 200)}...` : value,
        valueLength: value.length,
      };
      captureStore.ingest({
        topic,
        partition,
        offset: message.offset,
        timestamp: message.timestamp ? new Date(Number(message.timestamp)) : new Date(),
        headers: message.headers ?? {},
        value,
      }, sid && sid.toString());
      if (captureStore.capturing) runtimeStats.messagesIngested += 1;
      if (/^(1|true|yes)$/i.test(process.env.DEBUG_LOG_MESSAGES || '')) {
        // Sample 1 out of 100 messages to keep logs readable
        if (runtimeStats.messagesReceived % 100 === 1) {
          console.log(`[msg ${runtimeStats.messagesReceived}] partition=${partition} offset=${message.offset} sessionId=${sid || 'n/a'} len=${value.length}`);
        }
      }
    },
  });

  // If 'latest' mode, on join seek to end for all partitions (effectively start at latest)
  if (options.mode === 'latest') {
    const evJoin = consumer.events;
    consumer.on(evJoin.GROUP_JOIN, async () => {
      try {
        const admin = kafka.admin();
        await admin.connect();
        const end = await admin.fetchTopicOffsets(cfg.topic);
        await admin.disconnect();
        for (const { partition, offset } of end) {
          consumer.seek({ topic: cfg.topic, partition, offset });
        }
        runtimeLog('Seeked to end for all partitions (mode=latest)');
      } catch (e) {
        runtimeLog(`Failed to seek to end: ${e?.message || e}`);
      }
    });
  }

  // Instrumentation events
  const ev = consumer.events;
  consumer.on(ev.HEARTBEAT, () => { runtimeStats.events.heartbeats += 1; });
  consumer.on(ev.GROUP_JOIN, () => { runtimeStats.events.groupJoins += 1; runtimeLog('Group join'); });
  consumer.on(ev.FETCH, () => { runtimeStats.events.fetches += 1; });
  consumer.on(ev.COMMIT_OFFSETS, () => { runtimeStats.events.commits += 1; });
  consumer.on(ev.CRASH, (e) => { runtimeStats.events.crashes += 1; runtimeStats.lastError = e?.payload?.error?.message || 'consumer crash'; runtimeLog(`Consumer crash: ${runtimeStats.lastError}`); console.error('Kafka consumer crash:', runtimeStats.lastError); });
  consumer.on(ev.DISCONNECT, () => { runtimeStats.events.disconnects += 1; runtimeStats.connected = false; runtimeLog('Kafka consumer disconnected'); });
  consumer.on(ev.CONNECT, () => { runtimeStats.events.connects += 1; runtimeStats.connected = true; runtimeLog('Kafka consumer connected'); });
  consumer.on(ev.REQUEST_TIMEOUT, () => { runtimeStats.events.timeouts += 1; runtimeLog('Kafka request timeout'); });

  return { consumer, topic: cfg.topic };
}

export function pauseConsumption() {
  try {
    if (consumerRef && topicRef && runStarted) consumerRef.pause([{ topic: topicRef }]);
  } catch (_) {}
}

export function resumeConsumption() {
  try {
    if (consumerRef && topicRef && runStarted) consumerRef.resume([{ topic: topicRef }]);
  } catch (_) {}
}

export function getConsumerInfo() {
  return { consumer: consumerRef, topic: topicRef };
}

export async function disconnectConsumer() {
  if (!consumerRef) return;
  try {
    runtimeLog('Disconnecting Kafka consumer');
    await consumerRef.disconnect();
  } catch (e) {
    runtimeStats.lastError = e?.message || String(e);
    runtimeLog(`Error on disconnect: ${runtimeStats.lastError}`);
  } finally {
    consumerRef = null;
    topicRef = null;
    runStarted = false;
    runtimeStats.connected = false;
  }
}
