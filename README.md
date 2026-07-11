# KeerthAI - Agriculture AI Agent RAG Application

An intelligent agentic application for agriculture. It features a FastAPI backend running a LangGraph-powered agricultural RAG agent and a responsive React frontend built with Vite.

---

## Getting Started

Follow the steps below to clone and run the application locally.

### Prerequisites
Make sure you have the following installed on your machine:
- [Python 3.10+](https://www.python.org/)
- [Node.js (v18+) and npm](https://nodejs.org/)
- [Git](https://git-scm.com/)

---

## 1. Clone the Repository
```bash
git clone https://github.com/MLLISARU/KeerthAI.git
cd KeerthAI
```

---

## 2. Backend Setup (FastAPI)

The backend handles database queries, RAG processing, and LangGraph workflow orchestration.

### Steps:
1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Create a virtual environment:**
   - **Windows (PowerShell/CMD):**
     ```powershell
     python -m venv venv
     .\venv\Scripts\activate
     ```
   - **macOS / Linux:**
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the server:**
   ```bash
   python main.py
   ```
   *The API will start running at [http://localhost:8000](http://localhost:8000).*

---

## 3. Frontend Setup (React + Vite)

The frontend provides an interactive agricultural dashboard and a chat interface to communicate with the RAG agent.

### Steps:
1. **Open a new terminal session** and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```

2. **Install Node dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   *The frontend application will start running (typically at [http://localhost:5173](http://localhost:5173)).*

---

## 4. Architecture Overview

- **Frontend**: Single-page application built with React, Vite, and Tailwind/CSS, styling clean widgets for telemetry history, market pricing, and regulation checker.
- **Backend API**: FastAPI server hosting endpoints for telemetry data, market trends, compliance checks, and a chat interface.
- **Agentic RAG**: Built using LangGraph to analyze queries, evaluate database state, run context lookup against crop advisories (`advisories.txt`), check regulatory restrictions, and construct an expert answer.
- **Local DB**: SQLite engine pre-loaded with simulated telemetry trends, regional pricing sheets, and federal chemical guidelines.
