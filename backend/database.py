import sqlite3
import datetime
import random
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "agri_agent.db")

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. Telemetry Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL,
        moisture REAL,
        temperature REAL,
        humidity REAL,
        nitrogen REAL,
        phosphorus REAL,
        potassium REAL,
        health_index REAL,
        alert TEXT
    )
    """)

    # 2. Market Prices Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS market_prices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        crop TEXT NOT NULL,
        price_per_quintal REAL NOT NULL,
        region TEXT NOT NULL
    )
    """)

    # 3. Governance Rules Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS governance_rules (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chemical_name TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL, -- BANNED, RESTRICTED, APPROVED
        max_dosage_per_acre TEXT,
        restrictions TEXT
    )
    """)

    conn.commit()

    # Seed Governance Rules if empty
    cursor.execute("SELECT COUNT(*) FROM governance_rules")
    if cursor.fetchone()[0] == 0:
        rules = [
            ("Tricyclazole", "APPROVED", "120 grams", "Approved for general rice blast treatment."),
            ("Carbofuran", "BANNED", "0 grams", "Strictly banned by environmental protection agency due to high soil toxicity."),
            ("Wettable Sulphur", "APPROVED", "400 grams", "Safe for organic-leaning practices, avoid spraying under direct hot sun."),
            ("Mancozeb", "APPROVED", "800 grams", "Approved. Do not spray near water bodies."),
            ("Propiconazole", "APPROVED", "200 ml", "Approved. Maximum 2 sprays per crop season."),
            ("Chlorantraniliprole", "APPROVED", "60 ml", "Approved. Low impact on non-target beneficial insects."),
            ("Monocrotophos", "RESTRICTED", "350 ml", "Restricted. Banned for vegetable crops; allowed only for cotton under strict observation."),
            ("Emamectin Benzoate", "APPROVED", "80 grams", "Approved. Safe for Integrated Pest Management (IPM).")
        ]
        cursor.executemany("""
        INSERT INTO governance_rules (chemical_name, status, max_dosage_per_acre, restrictions)
        VALUES (?, ?, ?, ?)
        """, rules)
        conn.commit()

    # Seed Telemetry if empty
    cursor.execute("SELECT COUNT(*) FROM telemetry")
    if cursor.fetchone()[0] == 0:
        # Generate 30 days of historical data
        base_time = datetime.datetime.now() - datetime.timedelta(days=30)
        telemetry_data = []
        for i in range(30):
            timestamp = (base_time + datetime.timedelta(days=i)).strftime("%Y-%m-%d %H:%M:%S")
            # Create a slight trend/fluctuation
            moisture = round(35.0 + 15.0 * random.uniform(-0.5, 0.5) + (5.0 if i > 20 else 0.0), 1)
            temperature = round(28.0 + 6.0 * random.uniform(-0.5, 0.5), 1)
            humidity = round(65.0 + 20.0 * random.uniform(-0.5, 0.5), 1)
            nitrogen = round(40.0 + random.uniform(-2.0, 2.0), 1)
            phosphorus = round(20.0 + random.uniform(-1.0, 1.0), 1)
            potassium = round(30.0 + random.uniform(-1.5, 1.5), 1)
            
            # Health index based on moisture and temperature
            health_idx = 100.0 - abs(45.0 - moisture) * 1.5 - abs(28.0 - temperature) * 2.0
            health_idx = max(min(round(health_idx, 1), 100.0), 0.0)

            alert = ""
            if moisture < 28.0:
                alert = "Low soil moisture: Irrigation recommended."
            elif health_idx < 75.0:
                alert = "Suboptimal crop stress detected."

            telemetry_data.append((timestamp, moisture, temperature, humidity, nitrogen, phosphorus, potassium, health_idx, alert))
            
        cursor.executemany("""
        INSERT INTO telemetry (timestamp, moisture, temperature, humidity, nitrogen, phosphorus, potassium, health_index, alert)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, telemetry_data)
        conn.commit()

    # Seed Market Prices if empty
    cursor.execute("SELECT COUNT(*) FROM market_prices")
    if cursor.fetchone()[0] == 0:
        crops = ["Rice", "Tomato", "Wheat", "Cotton", "Maize"]
        base_prices = {
            "Rice": 2200.0,
            "Tomato": 1500.0,
            "Wheat": 2400.0,
            "Cotton": 6500.0,
            "Maize": 1900.0
        }
        price_data = []
        base_date = datetime.datetime.now() - datetime.timedelta(days=30)
        
        for crop in crops:
            price = base_prices[crop]
            for i in range(30):
                date_str = (base_date + datetime.timedelta(days=i)).strftime("%Y-%m-%d")
                # Generate a random walk
                change_pct = random.uniform(-0.02, 0.025)  # slight upward bias overall
                price = round(price * (1.0 + change_pct), 1)
                region = "National Average"
                price_data.append((date_str, crop, price, region))
                
                # Also seed local region price (usually slightly different)
                local_price = round(price * random.uniform(0.95, 1.05), 1)
                price_data.append((date_str, crop, local_price, "Local Cooperative"))
                
        cursor.executemany("""
        INSERT INTO market_prices (date, crop, price_per_quintal, region)
        VALUES (?, ?, ?, ?)
        """, price_data)
        conn.commit()

    conn.close()

def get_latest_telemetry():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM telemetry ORDER BY id DESC LIMIT 1")
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else {}

def get_telemetry_history(limit=30):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM telemetry ORDER BY id DESC LIMIT ?", (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in reversed(rows)]

def get_market_prices(crop=None, limit=30):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    if crop:
        cursor.execute("SELECT * FROM market_prices WHERE crop = ? ORDER BY date DESC LIMIT ?", (crop, limit * 2)) # dual region
    else:
        cursor.execute("SELECT * FROM market_prices ORDER BY date DESC LIMIT ?", (limit,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def check_chemical_status(chemical_name):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM governance_rules WHERE LOWER(chemical_name) = LOWER(?)", (chemical_name.strip(),))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

if __name__ == "__main__":
    init_db()
    print("Database initialized and seeded.")
