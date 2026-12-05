# Day 3 — Agentic RAG with `PDFLoader`, LanceDB & Tavily

Combines local **Retrieval-Augmented Generation (RAG)** over a culinary PDF cookbook (`Italy_France_Spain_Cookbook.pdf`) with live restaurant search via Tavily, backed by **LanceDB** vector storage and **SQLite** conversation memory.

## Project Structure

* `index.js` — PDF ingestion, text chunking, LanceDB vector indexing, RAG retrieval tool, Tavily restaurant search tool, and Express API.
* `Italy_France_Spain_Cookbook.pdf` — Knowledge-base PDF containing 30 traditional recipes across Italy, France, and Spain.
* `package.json` — Project dependencies and scripts.

## Architecture & How RAG Works

![How RAG Works](https://github.com/Mustafa-Roshdy/AI-Agent/blob/day-3/how_rag_works.jpeg?raw=true)

![RAG Flow Diagram](https://github.com/Mustafa-Roshdy/AI-Agent/blob/day-3/rag_flow_diagram5.png?raw=true)

## How the Code Works

1. **Indexing Phase (`buildVectorDB`):**
   * Loads `Italy_France_Spain_Cookbook.pdf` into LangChain documents using `PDFLoader`.
   * Splits pages into overlapping text chunks with `RecursiveCharacterTextSplitter`.
   * Converts chunks into embeddings via `GoogleGenerativeAIEmbeddings` (`gemini-embedding-001`) and stores `{ text, page, vector }` rows in a local `./lancedb` table (`food_restaurant`). On subsequent restarts, the existing table is reopened without re-embedding.

2. **Multi-Tool Retrieval (`startLLM`):**
   * `Italy_France_Spain_Cookbook_search`: Embeds incoming recipe questions and performs similarity search (`table.vectorSearch(vec).limit(3)`) against LanceDB.
   * `search_restaurant`: Uses Tavily to search for real-world restaurants matching a dish/cuisine and city.

3. **Agent & Guardrails:** Combines `SqliteSaver` (`mydata.db`), `modelCallLimitMiddleware`, and `modelFallbackMiddleware` inside `createAgent`.

## Prerequisites & Installation

1. Install project dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```

2. Create a `.env` file in the project root:
   ```env
   GOOGLE_API_KEY=your_google_gemini_api_key
   TAVILY_API_KEY=your_tavily_api_key
   ```

## How to Run

1. Start the server (first startup creates `./lancedb` and `mydata.db` automatically):
   ```bash
   node index.js
   ```

2. Query both the PDF cookbook and live restaurant search:
   ```bash
   curl -X POST http://localhost:8000/agent \
     -H "Content-Type: application/json" \
     -d '{"prompt": "How do I make Paella Valenciana and where can I eat it in Madrid?"}'
   ```
