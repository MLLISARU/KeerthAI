# Implementation Plan: Agriculture AI RAG Agent Prototype (React + FastAPI + LangGraph)

This plan outlines the design and implementation of an interactive, full-stack prototype of the Enterprise Agriculture AI Agent, using a React frontend, a FastAPI backend, and a LangGraph workflow orchestrator.

---

## User Review Required

We are updating the stack to match your specifications:
1.  **Frontend**: React (Vite-based Single Page App) styled with a modern, glassmorphic theme. Includes sections for:
    *   *Farmer Dashboard*: Showing simulated IoT sensor gauges, telemetry trends, and system alert banners.
    *   *Market Place Hub*: Visualizing crop prices and trend forecasts.
    *   *AI Conversational Agent*: An interactive text/voice chat window connected to our LangGraph backend.
2.  **Backend**: FastAPI REST server providing structured APIs for dashboard telemetry, price feeds, and the interactive chatbot.
3.  **Agent Orchestration**: **LangGraph** workflow that manages state, routes queries dynamically, fetches RAG context, and runs safety validations.
4.  **Database**: SQLite (`agri_agent.db`) handling relational telemetry logging, price history, and regulatory pesticide rules.

> [!IMPORTANT]
> **LLM Provider Choice**: To run the LangGraph workflow, you will need either a local **Ollama** server running (e.g., `llama3` or `mistral`) OR a cloud API key (**Gemini** via `GEMINI_API_KEY` or **OpenAI** via `OPENAI_API_KEY`). If none of these are present, the backend will automatically fall back to a **Mock LangGraph Agent Node** that simulates the LLM responses, allowing you to run and verify the React + FastAPI + LangGraph flow instantly without credentials.

---

## Proposed Changes

We will build the project inside the workspace `e:\Mallikarjuna\Professional Life\AI Agent\KeerthAI` split into two directories: `backend/` and `frontend/`.

### Backend: FastAPI + LangGraph

#### [NEW] [backend/main.py](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/backend/main.py)
*   FastAPI application entry point.
*   Exposes endpoints:
    *   `GET /api/telemetry`: Fetches real-time crop/soil sensor data.
    *   `GET /api/market`: Fetches crop price history and forecasted selling insights.
    *   `POST /api/chat`: Sends a user query to the LangGraph executor and streams/returns the response.
    *   `GET /api/governance`: Lists pesticide compliance rules.

#### [NEW] [backend/database.py](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/backend/database.py)
*   Initializes SQLite database and seeds it with mock data (IoT history, APMC market prices, pesticide regulatory status like banned chemicals list, crop limits).

#### [NEW] [backend/agent.py](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/backend/agent.py)
*   Defines the **LangGraph** stateful workflow:
    ```
    State: { query: str, intent: str, context: list, output: str, violations: list, citations: list }
    
              [ Start ]
                  │
                  ▼
          [ Router Node ] (Classifies user intent: general query vs pesticide recommendation vs market trend)
                  │
            ┌─────┴─────────────────────┐
            ▼ (Pesticide Rec)           ▼ (Market/General)
     [ RAG Retriever Node ]     [ Direct LLM / DB Fetch ]
            │                           │
            ▼                           │
     [ Governance Node ]                │
     (Checks SQLite compliance)          │
            │                           │
            └───────────┬───────────────┘
                        ▼
               [ Generator Node ]
               (Synthesizes final answer + citations)
                        │
                        ▼
                    [ End ]
    ```
*   Configures LLM connection (Ollama / Gemini / OpenAI / Mock).

#### [NEW] [backend/requirements.txt](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/backend/requirements.txt)
*   Lists backend dependencies: `fastapi`, `uvicorn`, `langgraph`, `langchain`, `pydantic`, `pandas`, `sqlite3`.

---

### Frontend: React + Tailwind CSS

#### [NEW] [frontend/package.json](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/frontend/package.json)
*   Project metadata, dependencies (React, Vite, Lucide-react, Chart.js / Recharts for data visualization).

#### [NEW] [frontend/index.html](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/frontend/index.html)
*   Vite HTML entry point.

#### [NEW] [frontend/src/main.jsx](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/frontend/src/main.jsx)
*   Vite React application entry.

#### [NEW] [frontend/src/App.jsx](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/frontend/src/App.jsx)
*   Main App with responsive layout (Sidebar navigation and multi-page routing):
    *   **Telemetry Dashboard**: Gauge components and line charts showing soil moisture, temperature, NPK, and alert flags.
    *   **Market Feed**: Interactive price trends and AI-driven hold/sell advisor.
    *   **Chatbot**: Clean chat interface displaying query response, safety alert cards, and reference citations.

#### [NEW] [frontend/src/index.css](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/frontend/src/index.css)
*   Global styling with clean dashboard layouts, CSS variables, and modern visual aesthetics.

---

### Data Knowledge Base

#### [NEW] [backend/data/advisories.txt](file:///e:/Mallikarjuna/Professional%20Life/AI%20Agent/KeerthAI/backend/data/advisories.txt)
*   Mock agricultural advisory database detailing pests, crop stages, and eco-friendly recommendations to support retriever logic.

---

## Verification Plan

### Automated Tests
*   Run `python backend/test_agent.py` to assert:
    *   Correct routing in the LangGraph agent for different query intents.
    *   The compliance checks correctly identify banned chemicals.

### Manual Verification
1.  Run the backend:
    ```bash
    cd backend
    pip install -r requirements.txt
    python main.py
    ```
2.  Run the frontend:
    ```bash
    cd frontend
    npm install
    npm run dev
    ```
3.  Open browser to React app, interact with dashboard widgets, examine market price graphs, and ask the AI agent:
    *   *"What is the dosage of Carbofuran for rice leafhoppers?"* (Should trigger a **Compliance Warning: Carbofuran is a banned pesticide**).
    *   *"How should I treat powdery mildew on tomatoes?"* (Should return a safe, eco-friendly solution with research citations).
