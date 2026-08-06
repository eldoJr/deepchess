# DeepChess — AI-Powered LLM Chess Analysis Platform

An intelligent chess analysis platform that combines Stockfish engine evaluation with LLM-powered natural language insights, real-time game analysis, and interactive coaching.

## Tech Stack

| Layer     | Technology                              |
|-----------|-----------------------------------------|
| Frontend  | Next.js 14 (App Router), TypeScript, Tailwind CSS, Zustand |
| Backend   | Node.js, Express, TypeScript, Socket.IO |
| AI/LLM    | OpenAI GPT-4 / Anthropic Claude         |
| Chess     | Stockfish (via stockfish.js), chess.js  |
| Database  | PostgreSQL + Prisma ORM                 |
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
├── backend/           # Node.js + Express API
└── docker-compose.yml
```

## Getting Started

```bash
# Backend
cd backend && npm install && npm run dev

# Frontend
cd frontend && npm install && npm run dev
```

## Environment Variables

See `backend/.env.example` and `frontend/.env.example`.
