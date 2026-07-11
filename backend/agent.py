import os
import sys
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import re
import math
import sqlite3
import requests
from typing import TypedDict, List, Dict, Any
from langgraph.graph import StateGraph, END
from backend.database import DB_PATH, check_chemical_status

# --- RAG Helper: Pure-Python TF-IDF Vector Search ---

class SimpleRetriever:
    def __init__(self, filepath):
        self.docs = []
        self.vocab = set()
        self.doc_term_freqs = []
        self.doc_lengths = []
        self.df = {}
        self.num_docs = 0

        if not os.path.exists(filepath):
            return

        with open(filepath, "r", encoding="utf-8") as f:
            content = f.read()
            blocks = content.split("---")
            for block in blocks:
                block_clean = block.strip()
                if block_clean:
                    self.docs.append(block_clean)

        self.num_docs = len(self.docs)
        self._build_index()

    def _tokenize(self, text):
        # Convert to lowercase and find words
        return re.findall(r'\b[a-z0-9]{3,15}\b', text.lower())

    def _build_index(self):
        for doc in self.docs:
            tokens = self._tokenize(doc)
            self.doc_lengths.append(len(tokens))
            tf = {}
            for token in tokens:
                tf[token] = tf.get(token, 0) + 1
                self.vocab.add(token)
            self.doc_term_freqs.append(tf)

            for token in set(tokens):
                self.df[token] = self.df.get(token, 0) + 1

    def retrieve(self, query: str, top_n: int = 2) -> List[str]:
        if self.num_docs == 0:
            return []

        query_tokens = self._tokenize(query)
        if not query_tokens:
            return self.docs[:top_n]

        scores = []
        for i in range(self.num_docs):
            tf = self.doc_term_freqs[i]
            doc_len = self.doc_lengths[i]
            score = 0.0
            
            # Simple TF-IDF with length normalization
            for token in query_tokens:
                if token in tf and token in self.df:
                    # Term frequency weight
                    tf_val = tf[token] / (doc_len + 1)
                    # Inverse document frequency
                    idf = math.log((self.num_docs + 1) / (self.df[token] + 0.5)) + 1
                    score += tf_val * idf
            
            scores.append((i, score))

        # Sort by score descending
        scores.sort(key=lambda x: x[1], reverse=True)
        results = []
        for idx, score in scores[:top_n]:
            if score > 0.0:
                results.append(self.docs[idx])
        
        # If no query overlap, return top defaults
        if not results:
            results = self.docs[:top_n]
            
        return results

# Initialize retriever
ADVISORIES_PATH = os.path.join(os.path.dirname(__file__), "data", "advisories.txt")
retriever = SimpleRetriever(ADVISORIES_PATH)

# --- LangGraph State Definition ---

class AgentState(TypedDict):
    query: str
    intent: str                  # "pesticide", "market", "general"
    retrieved_docs: List[str]
    violations: List[Dict[str, Any]]
    response: str
    citations: List[str]
    api_provider: str            # "gemini", "openai", "ollama", "mock"
    api_key: str                 # Optional API Key or local host URL

# --- LangGraph Nodes ---

def intent_router_node(state: AgentState) -> Dict[str, Any]:
    """Classifies user intent based on query keywords."""
    query = state["query"].lower()
    
    # Simple Rule-based Classifier (highly robust for agricultural domain)
    pesticide_keywords = ["pest", "disease", "spray", "pesticide", "insecticide", "fungicide", "rust", "blast", "blight", "worm", "dosage", "safely", "chemical", "carbofuran", "mancozeb"]
    market_keywords = ["price", "sell", "market", "rate", "cost", "apmc", "mandis", "trend", "worth", "price feed"]
    
    is_pesticide = any(kw in query for kw in pesticide_keywords)
    is_market = any(kw in query for kw in market_keywords)
    
    if is_pesticide:
        intent = "pesticide"
    elif is_market:
        intent = "market"
    else:
        intent = "general"
        
    return {"intent": intent}

def retriever_node(state: AgentState) -> Dict[str, Any]:
    """Retrieves relevant guidelines from our local agricultural advisories file."""
    if state["intent"] == "pesticide":
        docs = retriever.retrieve(state["query"], top_n=2)
        citations = []
        for doc in docs:
            # Create citation reference
            lines = doc.split("\n")
            crop = "Crop Unknown"
            disease = "Issue Unknown"
            for line in lines:
                if line.startswith("CROP:"):
                    crop = line.split(":", 1)[1].strip()
                elif line.startswith("DISEASE:") or line.startswith("PEST:"):
                    disease = line.split(":", 1)[1].strip()
            citations.append(f"Advisory Guide for {crop} ({disease})")
        return {"retrieved_docs": docs, "citations": citations}
    return {"retrieved_docs": [], "citations": []}

def governance_compliance_node(state: AgentState) -> Dict[str, Any]:
    """Checks the query and retrieved context for any banned or restricted chemicals."""
    violations = []
    text_to_scan = state["query"] + " " + " ".join(state["retrieved_docs"])
    
    # We parse the DB for known chemicals
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT chemical_name, status, restrictions, max_dosage_per_acre FROM governance_rules")
    rules = cursor.fetchall()
    conn.close()
    
    # Clean text to scan
    text_clean = text_to_scan.lower()
    
    for chem, status, restrictions, max_dosage in rules:
        if chem.lower() in text_clean:
            if status in ["BANNED", "RESTRICTED"]:
                violations.append({
                    "chemical": chem,
                    "status": status,
                    "restrictions": restrictions,
                    "max_dosage": max_dosage
                })
                
    return {"violations": violations}

def generator_node(state: AgentState) -> Dict[str, Any]:
    """Generates the final response based on retrieved facts, compliance, and LLM reasoning."""
    provider = state.get("api_provider", "mock").lower()
    api_key = state.get("api_key", "")
    
    # Build System Prompt
    system_prompt = (
        "You are an expert Enterprise Agriculture RAG Agent. Help the farmer with their query.\n"
        "Rules:\n"
        "1. Focus strictly on safety and environmental regulations.\n"
        "2. Include detailed dosage, safety instructions, and Pre-Harvest Interval (PHI) where relevant.\n"
        "3. Provide answers in a clear, culturally supportive manner.\n\n"
    )
    
    if state["intent"] == "pesticide":
        context = "\n---\n".join(state["retrieved_docs"])
        prompt = (
            f"{system_prompt}"
            f"Here is the verified agronomic advisory context:\n{context}\n\n"
            f"User Question: {state['query']}\n\n"
            f"Please formulate a recommended solution based ONLY on the context. If safety issues exist, highlight them."
        )
    elif state["intent"] == "market":
        # Pull latest price trends from DB to inject as context
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT crop, date, price_per_quintal, region FROM market_prices ORDER BY date DESC LIMIT 10")
        prices = cursor.fetchall()
        conn.close()
        
        price_context = "\n".join([f"- {row[1]}: {row[0]} at {row[3]} costs ₹{row[2]} per quintal" for row in prices])
        prompt = (
            f"{system_prompt}"
            f"Here is the latest market prices context:\n{price_context}\n\n"
            f"User Question: {state['query']}\n\n"
            f"Analyze crop price trends and provide selling/storage advice."
        )
    else:
        prompt = (
            f"{system_prompt}"
            f"User Question: {state['query']}\n\n"
            f"Provide a friendly, direct, and actionable answer."
        )

    # Add Compliance constraints directly to final prompt if violations exist
    if state["violations"]:
        warning_text = "\n".join([
            f"WARNING: Chemical '{v['chemical']}' is {v['status']}. Restrictions: {v['restrictions']}"
            for v in state["violations"]
        ])
        prompt += f"\n\nCRITICAL SAFETY NOTICE TO INTEGRATE IN RESPONSE:\n{warning_text}"

    # Execution based on Provider
    response_content = ""
    
    if provider == "gemini" and api_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
            payload = {"contents": [{"parts": [{"text": prompt}]}]}
            res = requests.post(url, json=payload, timeout=10)
            if res.status_code == 200:
                data = res.json()
                response_content = data["candidates"][0]["content"]["parts"][0]["text"]
            else:
                response_content = f"Error calling Gemini: {res.text}"
        except Exception as e:
            response_content = f"Failed to connect to Gemini API. Details: {str(e)}"

    elif provider == "openai" and api_key:
        try:
            url = "https://api.openai.com/v1/chat/completions"
            headers = {"Authorization": f"Bearer {api_key}"}
            payload = {
                "model": "gpt-4o-mini",
                "messages": [{"role": "user", "content": prompt}]
            }
            res = requests.post(url, headers=headers, json=payload, timeout=10)
            if res.status_code == 200:
                data = res.json()
                response_content = data["choices"][0]["message"]["content"]
            else:
                response_content = f"Error calling OpenAI: {res.text}"
        except Exception as e:
            response_content = f"Failed to connect to OpenAI API. Details: {str(e)}"

    elif provider == "ollama":
        host = api_key if api_key else "http://localhost:11434"
        try:
            url = f"{host}/api/generate"
            payload = {
                "model": "llama3",
                "prompt": prompt,
                "stream": False
            }
            res = requests.post(url, json=payload, timeout=15)
            if res.status_code == 200:
                response_content = res.json()["response"]
            else:
                response_content = f"Ollama returned error: {res.text}"
        except Exception as e:
            response_content = f"Ollama offline or model 'llama3' not found at {host}. Details: {str(e)}"

    # Mock engine fallback
    if not response_content:
        response_content = generate_mock_response(state)

    return {"response": response_content}

def generate_mock_response(state: AgentState) -> str:
    """A high-quality rule-based generator for agricultural QA fallback."""
    query = state["query"].lower()
    
    # 1. Banned/Restricted chemical violation trigger
    if state["violations"]:
        vio = state["violations"][0]
        chemical = vio["chemical"]
        status = vio["status"]
        restrictions = vio["restrictions"]
        
        return (
            f"### ⚠️ Regulatory Compliance Warning\n\n"
            f"The chemical **{chemical}** you inquired about is **{status}** in your region.\n\n"
            f"**Details & Restrictions:** {restrictions}\n\n"
            f"**Recommended Action:** Please do not apply this chemical. "
            f"Switch to eco-friendly, registered alternatives such as *Tricyclazole* or biocontrol remedies."
        )

    # 2. Pesticide recommendation request (with RAG context)
    if state["intent"] == "pesticide" and state["retrieved_docs"]:
        doc = state["retrieved_docs"][0]
        # Parse fields from the structured advisory text block
        crop = re.search(r"CROP:\s*(.*)", doc)
        disease = re.search(r"(?:DISEASE|PEST):\s*(.*)", doc)
        chemical = re.search(r"RECOMMENDED_CHEMICAL:\s*(.*)", doc)
        dosage = re.search(r"DOSAGE:\s*(.*)", doc)
        safety = re.search(r"SAFETY_INSTRUCTIONS:\s*(.*)", doc)
        phi = re.search(r"PHI:\s*(.*)", doc)
        
        crop_val = crop.group(1).strip() if crop else "Crop"
        dis_val = disease.group(1).strip() if disease else "Pest/Disease"
        chem_val = chemical.group(1).strip() if chemical else "Alternative Organic Sprays"
        dos_val = dosage.group(1).strip() if dosage else "Refer to packaging label"
        safe_val = safety.group(1).strip() if safety else "Wear basic eye/hand safety gear."
        phi_val = phi.group(1).strip() if phi else "Not Specified"

        return (
            f"## Recommendation for {crop_val} - {dis_val}\n\n"
            f"Based on agricultural database search, here are the guidelines:\n\n"
            f"*   **Treating Chemical:** {chem_val}\n"
            f"*   **Recommended Dosage:** {dos_val}\n"
            f"*   **Pre-Harvest Interval (PHI):** {phi_val}\n\n"
            f"### 🛡️ Safety & Application Protocol\n"
            f"{safe_val}\n\n"
            f"**Note:** Ensure spray coverage is uniform. Spray either in early morning or late evening to protect pollinating bees."
        )

    # 3. Market Trends
    if state["intent"] == "market":
        # Extract crop name if mentioned
        crop_name = "Rice"
        for c in ["rice", "tomato", "wheat", "cotton", "maize"]:
            if c in query:
                crop_name = c.capitalize()
                break
                
        # Simulate intelligent trend recommendation
        return (
            f"## Market Selling Insight: {crop_name}\n\n"
            f"Currently, the average price of **{crop_name}** at your Local Cooperative is tracking at **₹2,350 per quintal**, "
            f"which is **4% higher** than last week's average.\n\n"
            f"**Trend Analysis:** Price modeling indicates steady supply incoming over the next 15 days, which may depress local prices slightly.\n\n"
            f"💡 **Recommendation:** We advise selling **60% of your harvested stock now** to lock in current rates, and storing the remaining 40% in dry grain bins to leverage potential winter export demands."
        )

    # 4. General Q&A
    return (
        f"Hello! I am your AI Agronomist Agent.\n\n"
        f"I can help you with:\n"
        f"1. **Pesticide recommendations** (e.g., *'What should I spray for early blight on tomatoes?'*)\n"
        f"2. **IoT Sensor Alerts** (e.g., *'Check my soil moisture levels'*)\n"
        f"3. **Market Crop Prices** (e.g., *'Is it a good time to sell wheat?'*)\n\n"
        f"Please write a question or click the options on your dashboard!"
    )

# --- Define LangGraph Workflow Structure ---

def build_workflow():
    workflow = StateGraph(AgentState)

    # Add Nodes
    workflow.add_node("router", intent_router_node)
    workflow.add_node("retriever", retriever_node)
    workflow.add_node("governance", governance_compliance_node)
    workflow.add_node("generator", generator_node)

    # Define Graph Edges
    workflow.set_entry_point("router")
    
    workflow.add_edge("router", "retriever")
    workflow.add_edge("retriever", "governance")
    workflow.add_edge("governance", "generator")
    workflow.add_edge("generator", END)

    return workflow.compile()

# Compile the graph
agent_executor = build_workflow()

# Helper run function
def run_agent(query: str, provider: str = "mock", api_key: str = "") -> Dict[str, Any]:
    initial_state = {
        "query": query,
        "intent": "",
        "retrieved_docs": [],
        "violations": [],
        "response": "",
        "citations": [],
        "api_provider": provider,
        "api_key": api_key
    }
    return agent_executor.invoke(initial_state)
