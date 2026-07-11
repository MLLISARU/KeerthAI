import sys
import os

# Include current directory in path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.agent import run_agent
from backend.database import init_db

def test_pesticide_intent_routing():
    print("Testing Intent Routing & RAG Retrieval...")
    # This should classify as "pesticide" and return Mancozeb guidelines
    res = run_agent("What is the dosage of Mancozeb for Tomato Early Blight?")
    print(f"Query: {res['query']}")
    print(f"Routed Intent: {res['intent']}")
    print(f"Citations: {res['citations']}")
    assert res['intent'] == "pesticide", "Should route to pesticide"
    print("[OK] Intent Routing passed.\n")

def test_compliance_engine():
    print("Testing Pesticide Regulatory Compliance Check...")
    # Carbofuran is registered as BANNED in our SQLite governance database
    res = run_agent("Can I spray Carbofuran on my rice crops?")
    print(f"Query: {res['query']}")
    print(f"Violations Detected: {res['violations']}")
    
    assert len(res['violations']) > 0, "Compliance check should trigger a violation for Carbofuran"
    assert res['violations'][0]['chemical'] == 'Carbofuran', "Should flag Carbofuran specifically"
    assert res['violations'][0]['status'] == 'BANNED', "Status should be BANNED"
    print("[OK] Regulatory Compliance Check passed.\n")

def test_market_intent_routing():
    print("Testing Market Trend Query Routing...")
    res = run_agent("Is it a good time to sell my cotton crops?")
    print(f"Query: {res['query']}")
    print(f"Routed Intent: {res['intent']}")
    assert res['intent'] == "market", "Should route to market"
    print("[OK] Market Routing passed.\n")

if __name__ == "__main__":
    init_db()
    print("Running backend agent tests...")
    test_pesticide_intent_routing()
    test_compliance_engine()
    test_market_intent_routing()
    print("All backend tests completed successfully!")
