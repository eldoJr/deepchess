# DeepChess — AI-Powered LLM Chess Analysis Platform

An intelligent chess analysis platform that combines Stockfish engine evaluation with LLM-powered natural language insights, real-time game analysis, and interactive coaching.

## Tech Stack

| Layer     | Technology                              |
|-----------|-----------------------------------------|
| Frontend  | Next.js 14 (App Router), TypeScript, Tailwind CSS, Zustand |
| Backend   | Python, FastAPI, python-socketio (`backend-py/`); legacy Node/Express in `backend/` |
| AI/LLM    | NVIDIA NIM (OpenAI-compatible), grounded by Stockfish facts |
| Chess     | Stockfish 17.1 NNUE (WebAssembly, runs in the browser), chess.js |
| Database  | SQLite (embedded file), SQLAlchemy 2 async + aiosqlite |
| Auth      | NextAuth.js                             |
| Cache     | Redis                                   |

## Features

- Real-time chess board with move validation
- Stockfish engine analysis (depth-configurable)
- LLM-powered move explanations and coaching
- Game import via PGN
- Opening book identification
- Blunder/mistake/inaccuracy detection
- Interactive AI chat about any position
- Game history and analysis storage

## Project Structure

```
deepchess/
├── frontend/          # Next.js 14 App Router
├── backend-py/        # FastAPI + python-socketio API
├── backend/           # Legacy Node.js + Express API
└── docker-compose.yml
```

## Getting Started

```bash
# Backend (FastAPI)
cd backend-py && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env   # fill in values
# tables are created automatically on first start (backend-py/data/deepchess.db)
# Stockfish is needed for /api/analysis/position:  brew install stockfish  (or apt install stockfish)
.venv/bin/uvicorn app.main:app --reload --port 4000

# Frontend (npm install also copies the Stockfish 17.1 WASM builds to public/engine)
cd frontend && npm install && npm run dev
```

## Environment Variables

See `backend-py/.env.example` and `frontend/.env.example`.
