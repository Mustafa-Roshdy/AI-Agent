# Day 2 — Persistent Travel Agent with SQLite, Tavily & Middlewares

Extends the Day 1 Travel & Tourism agent with persistent SQLite conversation memory, live web search via Tavily, structured JSON output with coordinates, and production guardrails/middlewares.

## Project Structure
- `index.js` — Express server, `SqliteSaver` checkpointer, Tavily search tool, agent middlewares, and `/agent` endpoint.
- `package.json` — Project dependencies and scripts.

## How the Code Works
1. **Persistent Memory (`SqliteSaver`):** Replaces RAM storage with a local SQLite database (`mydata.db`) from `@langchain/langgraph-checkpoint-sqlite` so conversation threads persist across server restarts.
2. **Tavily Search Tool (`@tavily/core`):** Exposes a custom `tool(...)` allowing the agent to retrieve live travel details, attractions, and geolocation coordinates (`latitude`, `longitude`).
3. **Structured Output (`zod`):** Enforces a consistent JSON schema containing `city`, `budget`, `places` (with coordinates), and `additional_info`.
4. **Agent Middlewares:** Configures guardrails inside `createAgent` including `summarizationMiddleware`, `modelCallLimitMiddleware`, `toolCallLimitMiddleware`, `toolRetryMiddleware`, and `modelFallbackMiddleware`.

## Prerequisites & Installation
1. Install project dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file in the project root:
   ```env
   GOOGLE_API_KEY=your_google_gemini_api_key
   TAVILY_API_KEY=your_tavily_api_key
   ```

## How to Run
1. Start the server (creates `mydata.db` automatically on first run):
   ```bash
   node index.js
   ```
2. Send a test request:
   ```bash
   curl -X POST http://localhost:8000/agent \
     -H "Content-Type: application/json" \
     -d '{"input": "Suggest places to visit in Luxor with a budget"}'
   ```
