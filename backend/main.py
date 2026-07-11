import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import uvicorn
import sqlite3

from backend.database import (
    init_db,
    get_latest_telemetry,
    get_telemetry_history,
    get_market_prices,
    DB_PATH
)
from backend.agent import run_agent

# Initialize database
init_db()

app = FastAPI(title="Agriculture AI Agent API Backend", version="1.0.0")

# Enable CORS for React Frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For local prototype development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Schemas ---

class ChatRequest(BaseModel):
    query: str
    provider: Optional[str] = "mock"  # gemini, openai, ollama, mock
    api_key: Optional[str] = ""

class ChatResponse(BaseModel):
    query: str
    intent: str
    response: str
    violations: List[Dict[str, Any]]
    citations: List[str]

# --- REST Endpoints ---

@app.get("/")
def read_root():
    return {"message": "Agriculture AI RAG Agent API is running."}

@app.get("/api/telemetry")
def get_telemetry():
    """Returns latest telemetry and the past 30 days of data for charts."""
    try:
        latest = get_latest_telemetry()
        history = get_telemetry_history(limit=30)
        return {
            "latest": latest,
            "history": history
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@app.get("/api/market")
def get_market(crop: Optional[str] = None):
    """Returns price trend data for specified crop or general price feeds."""
    try:
        prices = get_market_prices(crop=crop, limit=30)
        return {
            "prices": prices
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@app.get("/api/governance")
def get_governance_rules():
    """Returns a list of regulatory chemical checks currently registered."""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM governance_rules ORDER BY status ASC, chemical_name ASC")
        rows = cursor.fetchall()
        conn.close()
        return [dict(r) for r in rows]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")

@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    """Orchestrates query processing using LangGraph."""
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
        
    try:
        result = run_agent(
            query=req.query,
            provider=req.provider,
            api_key=req.api_key
        )
        return ChatResponse(
            query=result["query"],
            intent=result["intent"],
            response=result["response"],
            violations=result["violations"],
            citations=result["citations"]
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent workflow error: {str(e)}")

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
