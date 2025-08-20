```
  ███╗   ███╗ █████╗ ██████╗ ██████╗ 
  ████╗ ████║██╔══██╗██╔══██╗██╔══██╗
  ██╔████╔██║███████║██████╔╝██████╔╝
  ██║╚██╔╝██║██╔══██║██╔═══╝ ██╔═══╝ 
  ██║ ╚═╝ ██║██║  ██║██║     ██║     
  ╚═╝     ╚═╝╚═╝  ╚═╝╚═╝     ╚═╝     
                                     
   📊 Session Chat 💬 
```

# Mapp Session Chat

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A real-time session analysis tool that connects to your Mapp Intelligence Data Stream, captures events, and provides AI-powered chat functionality to analyze session data.

## Overview

Mapp Session Chat is a Node.js web application that:
- **Connects to Mapp Intelligence Data Stream** - Interfaces with your Kafka-based real-time data stream
- **Captures and Groups Events** - Automatically organizes incoming events by session ID for easy analysis
- **AI-Powered Analysis** - Chat with your session data using OpenAI's GPT models with customizable system prompts
- **Session Management** - View, export, and import sessions for offline analysis

## Features

- 🔌 **Real-time Kafka Connection** - Connect/disconnect to your Mapp Intelligence Data Stream on demand
- ▶️ **Flexible Capture Modes** - Start fresh or resume from last disconnect
- 📊 **Session Overview** - Visual grid showing all captured sessions with event counts
- 🔍 **Detailed Event Inspection** - Expandable JSON view for deep event analysis
- 💬 **AI Chat Interface** - Stream responses from GPT models with selective event context
- 📥 **Export/Import** - Save sessions as JSON for sharing or later analysis
- 🛠️ **Diagnostic Tools** - Built-in configuration and runtime statistics

## Prerequisites

- Node.js 18+ and npm
- Access to Mapp Intelligence Data Stream (Kafka credentials)
- OpenAI API key for chat functionality

## Installation

1. Clone the repository:
```bash
git clone https://github.com/your-username/mapp-session-chat.git
cd mapp-session-chat
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
```bash
cp .env.example .env
```

4. Edit `.env` with your credentials:
   - **OpenAI Configuration**:
     - `OPENAI_API_KEY`: Your OpenAI API key
     - `OPENAI_MODEL`: Model to use (default: gpt-5)
   
   - **Mapp Intelligence Data Stream Configuration** (found in Data Streams → Accounts):
     - `KAFKA_BROKERS`: Comma-separated broker list (e.g., `stream.webtrekk.com:39701,stream.webtrekk.com:39702`)
     - `KAFKA_TOPIC`: Your data stream topic
     - `KAFKA_GROUP`: Consumer group ID (e.g., `mapp-session-chat`)
     - `KAFKA_USERNAME`: Your SASL username
     - `KAFKA_PASSWORD`: Your SASL password

## Running the Application

Start the server:
```bash
npm start
```

Or run in development mode:
```bash
npm run dev
```

Open your browser and navigate to:
```
http://localhost:3000
```

## Usage Guide

### 1. Connect to Data Stream
- Choose start mode:
  - **New only**: Start capturing from the latest events
  - **Since last disconnect**: Resume from previously committed offsets
- Click **Connect** to establish the Kafka connection

### 2. Capture Sessions
- Click **Play** to start capturing events
- Events are automatically grouped by session ID
- Click **Stop** when done capturing

### 3. Analyze Sessions
- Click on any session card to view details
- Expand event JSON to inspect data
- Use the chat panel to ask questions about the session

### 4. Chat with AI
- Configure system prompts in the left panel
- Select specific events or use "Select all" for context
- Type questions and receive streaming AI responses
- Reset chat history as needed

### 5. Export/Import Sessions
- Click the export icon on any session card to download as JSON
- Import previously exported sessions for continued analysis

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contributing

Contributions are welcome!