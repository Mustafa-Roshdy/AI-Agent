# Day 1 — Travel & Tourism AI Agent (Node.js + Gemini)

A foundational Express API powered by LangChain and Google Gemini that acts as a Travel & Tourism assistant with in-memory conversation tracking and structured responses.

## Project Structure
- `index.js` — Express server, Google Gemini model initialization, and `/agent` endpoint.
- `package.json` — Project dependencies and scripts.

## How the Code Works
1. **Model Setup:** Initializes a Google Gemini chat model via `initChatModel`.
2. **Agent & In-Memory Checkpointer:** Uses `createAgent` paired with `MemorySaver` keyed by `thread_id` so follow-up questions remember earlier turns while the server is running.
3. **SystemMessage:** Shape how the agent approaches tasks
4. **Multimodal (`multer`):** pass non-textual data to a model such as image
5. **API Endpoint (`POST /chatbot`):** Accepts `{ "prompt": "..." }`, invokes the agent, and returns the generated travel recommendations.

## Prerequisites & Installation
1. Install Node.js (v18+ recommended).
2. Install project dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the project root:
   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   ```

## How to Run
1. Start the server:
   ```bash
   node index.js
   ```
2. Send a test request:
   ```bash
   curl -X POST http://localhost:8000/agent \
     -H "Content-Type: application/json" \
     -d '{"prompt": "Plan a 3-day trip to Aswan"}'
   ```
