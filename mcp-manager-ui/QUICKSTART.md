# Quick Start Guide

## Installation

```bash
cd mcp-manager-ui
npm install
cd mcp-backend && npm install && cd ..
```

## Running the Application

```bash
npm run dev
```

The application will automatically open in your browser at `http://localhost:3000`.

The same command starts `mcp-backend`, which launches MCP servers when you click
**Connect**.

`npm run dev` opens the console in your browser with a one-time access token
and prints the same link in the terminal. The backend accepts only pages that
have this token, and listens only on this computer, because it can start any
command in your server configuration. If the console says it has no valid access
token, for example after a restart, open the newly printed link. Anyone with the
link and access to this computer can run commands as you, so do not share it.

## First Steps

1. **Choose a Chat Backend**
   - In the chat header, pick:
     - `Cloud LLM (ChatGPT / Gemini / Claude)`, or
     - `Local Ollama`

2. **Configure Cloud LLMs**
   - Select a provider (OpenAI, Gemini, Anthropic)
   - Pick a model from the dropdown
   - Provide an API key either via `.env` (`VITE_OPENAI_API_KEY`, `VITE_GEMINI_API_KEY`, `VITE_ANTHROPIC_API_KEY`) or directly in the UI

3. **Configure Ollama**
   - Ensure Ollama is running locally (default: `http://localhost:11434`)
   - Use the URL field and model dropdown to select a model

4. **Start Chatting**
   - Type a message in the input box
   - Press `Enter` to send, `Shift+Enter` for a new line
   - Copy responses using the copy button on assistant messages

5. **Manage Sessions**
   - Sessions are created automatically when you start chatting
   - View all sessions in the sidebar under "Sessions"
   - Click a session to switch to it

6. **Toggle Dark/Light Mode**
   - Click the moon/sun icon in the top-right of the sidebar
   - The theme preference is saved automatically

## Features Overview

- ✅ Chat with cloud LLMs (OpenAI / Gemini / Claude)
- ✅ Chat with local LLMs via Ollama
- ✅ Session management
- ✅ Dark/light mode
- ✅ Persistent storage (localStorage)

## Troubleshooting

**Application won't start:**
- Ensure Node.js 20.19+, or 22.12+, is installed: `node --version`
- Delete `node_modules` and reinstall: `rm -rf node_modules mcp-backend/node_modules && npm install && (cd mcp-backend && npm install)`

**Theme not working:**
- Clear browser cache and reload
- Check browser console for errors

## Next Steps

- Add streaming responses
- Implement command/prompt templates
- Add export/import functionality for sessions
