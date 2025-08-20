export function loadKafkaConfig() {
  const brokers = (process.env.KAFKA_BROKERS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const topic = process.env.KAFKA_TOPIC || '';
  const groupId = process.env.KAFKA_GROUP || '';

  if (!brokers.length) throw new Error('Missing KAFKA_BROKERS (comma-separated host:port)');
  if (!topic) throw new Error('Missing KAFKA_TOPIC');
  if (!groupId) throw new Error('Missing KAFKA_GROUP');

  const ssl = process.env.KAFKA_SSL ? /^(1|true|yes)$/i.test(process.env.KAFKA_SSL) : true;
  const mechanism = process.env.KAFKA_SASL_MECHANISM || 'scram-sha-256'; // 'plain' | 'scram-sha-256' | 'scram-sha-512'
  const username = process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD;
  const sasl = (username && password)
    ? { mechanism, username, password }
    : undefined;

  return {
    clientId: process.env.KAFKA_CLIENT_ID || 'mindset-app-consumer',
    brokers,
    ssl,
    sasl,
    groupId,
    topic,
  };
}
