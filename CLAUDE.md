# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Setup & Run
```bash
npm install                    # Install dependencies
cp .env.example .env           # Create .env file with your OpenAI + Kafka credentials
npm start                      # Run server at http://localhost:3000
npm run dev                    # Run in development mode with NODE_ENV=development
```

### Environment Variables
Required in `.env`:
- `OPENAI_API_KEY`: OpenAI API key for GPT-5 chat
- `OPENAI_MODEL`: Model name (default: gpt-5)
- `KAFKA_BROKERS`: Comma-separated broker list (host:port)
- `KAFKA_TOPIC`: Topic to consume
- `KAFKA_GROUP`: Consumer group ID
- `KAFKA_USERNAME`, `KAFKA_PASSWORD`: SASL credentials (if needed)
- `KAFKA_SASL_MECHANISM`: `plain`, `scram-sha-256`, or `scram-sha-512`

## Architecture Overview

### Backend (Node.js + Express)
The backend is built with Express and KafkaJS, using ES modules. Key components:

- **Entry Point**: `src/server.js` - Express server with API routes and static file serving
- **Kafka Integration**: `src/kafkaConsumer.js` - Manages Kafka consumer with LZ4 compression support
  - Two consumption modes: `resume` (from committed offsets) or `latest` (seek to end)
  - Events are continuously consumed but only stored during active capture (Play/Stop)
- **Storage**: In-memory stores for captured and imported sessions
  - `src/captureStore.js` - Live session capture storage
  - `src/importStore.js` - Imported session storage
- **Chat System**: `src/chatRoutes.js` + `src/openaiClient.js` - GPT-5 streaming chat with per-session history
  - Client sends event offsets, server reconstructs and prunes events (max 50 per turn)
- **Configuration**: `src/config.js` - Loads Kafka settings from environment variables

### Frontend (Vanilla JS)
Static HTML/JS files in `public/`:
- `index.html` - Main UI with Kafka controls and session grid
- `session.html` - Session detail view with events list and chat interface
- System prompt configuration with preset loading from `system-prompt_mindset.md`

### Data Flow
1. User connects to Kafka via UI (selecting resume/latest mode)
2. During capture (Play state), events are stored by session ID
3. Sessions can be viewed, exported as JSON, or analyzed via chat
4. Imported sessions work identically to captured ones

## Key API Endpoints

### Kafka Control
- `POST /api/kafka/connect` - Connect consumer with `{mode: 'resume'|'latest'}`
- `POST /api/kafka/disconnect` - Disconnect consumer

### Capture Management
- `POST /api/capture/start` - Start capturing events
- `POST /api/capture/stop` - Stop capturing events
- `GET /api/sessions` - List all captured sessions
- `GET /api/sessions/:id` - Get session details (add `?source=imported` for imported sessions)

### Export/Import
- `GET /api/sessions/:id/export` - Download session as JSON
- `POST /api/import` - Import session JSON
- `GET /api/imported` - List imported sessions

### Chat
- `POST /api/chat/send` - Send message with selected events
- `POST /api/chat/reset` - Clear chat history for session
- `GET /api/chat/history?sessionId=...` - Get chat history

### Debug
- `GET /api/debug/config` - View effective Kafka configuration (passwords masked)
- `GET /api/debug/runtime` - View runtime stats and logs

## Session ID Extraction
The system attempts to extract session IDs from messages in this order:
1. JSON field `session.id` at root
2. Nested `session.id`, `session.sessionId`, or `session.session_id`
3. Root-level `sessionId` or `session_id`
4. Message headers `session.id` or `sessionId`

## Important Implementation Details

- **Memory Storage**: All session data is stored in memory and lost on server restart
- **Request Limits**: Express JSON body limit is 2MB
- **Event Selection**: Chat sends only event offsets to avoid payload size issues
- **Event Pruning**: Server automatically prunes events to key fields before sending to GPT-5
- **LZ4 Compression**: Automatically registered for Kafka message decompression
- **Error Handling**: Connection errors and SASL issues are logged to runtime stats