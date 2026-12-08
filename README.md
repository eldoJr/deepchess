# DeepChess

**Play, analyse and train with Stockfish 17.1 running in your browser, and an AI coach that is grounded in real engine output.**

DeepChess is a full-stack chess app: ten bots from 100 to 3200 Elo, a coach that explains your moves, a multi-threaded analysis board, puzzle training, and a data-aware "Supercoach". The engine runs locally through WebAssembly, so positions you analyse never leave your machine.

![DeepChess home](docs/screenshots/home.png)

## Highlights

- **Analysis board.** Stockfish 17.1 with the full NNUE network, multi-threaded when the browser allows it. Live MultiPV lines, an evaluation bar, an evaluation graph, one-click game review (accuracy and move grades per side), PGN/FEN export and keyboard navigation.
- **Play ten bots.** From Pawn (100) to Nemesis (3200), with eleven time controls. Bots use Stockfish: weaker ones pick plausible but imperfect moves, mid-range ones use Stockfish's Elo limiter, the strongest play at full strength.
- **Play with a coach.** Real games against the engine while the coach grades each of your moves and warns you before blunders.
- **AI chat that does not guess.** Before the LLM answers about a position, the backend runs Stockfish and hands it verified facts: evaluation, best lines, material, and what each top move does. Hints describe the idea without naming the move.
- **Supercoach.** Daily insight and a five-part report written from your own results.
- **Training.** Puzzles, Woodpecker cycles, Blunder Shield, Blunder Training, Conversion trainer and an opening trainer.
- **Game over summary.** Result, both players, rating change, accuracy, and one-click review, rematch or new game.
- **Responsive.** The layout adapts to the width of its container (stat strips, analysis board) and to the height of the window, with a drawer navigation on phones.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/analysis.png" alt="Analysis board with engine lines, review and evaluation graph"><br><sub><b>Analysis board.</b> Stockfish 17.1, review accuracy, evaluation graph.</sub></td>
    <td width="50%"><img src="docs/screenshots/game-over.png" alt="Game over card after a checkmate"><br><sub><b>Game over.</b> Result, rating change, review and rematch.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/play-bots.png" alt="Choosing a bot opponent"><br><sub><b>Choose your opponent.</b> Ten bots, eleven time controls.</sub></td>
    <td width="50%"><img src="docs/screenshots/play-game.png" alt="A game in progress against Rook"><br><sub><b>Playing a bot.</b> Live clocks, move list, resign and new game.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/coach-setup.png" alt="Play with a coach setup"><br><sub><b>Play with a coach.</b> Pick strength, colour and clock.</sub></td>
    <td width="50%"><img src="docs/screenshots/puzzles.png" alt="Puzzle trainer"><br><sub><b>Puzzles.</b> Rated tactics with hints and a solution viewer.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/supercoach-today.png" alt="Supercoach daily read-back"><br><sub><b>Supercoach.</b> Your week against your own baseline.</sub></td>
    <td width="50%"><img src="docs/screenshots/supercoach-report.png" alt="Supercoach report"><br><sub><b>Report.</b> Blunders, discipline, tactics, conversion, preparation.</sub></td>
  </tr>
</table>

## How it works

```
Browser (Next.js 16)                               Server (FastAPI)
┌──────────────────────────────────┐   REST + SSE  ┌─────────────────────────────────┐
│ Board, clocks, analysis UI       │ ────────────▶ │ Auth (JWT), games, dashboard    │
│ Stockfish 17.1 (WASM, in a       │               │ Chat + Supercoach (SSE stream)  │
│   Web Worker, multi-threaded)    │   Socket.IO   │ Bot games (live moves)          │
│ chess.js, zustand, framer-motion │ ◀───────────▶ │ Stockfish (native, engine pool) │
└──────────────────────────────────┘               │ SQLite via SQLAlchemy (async)   │
                                                   └───────────────┬─────────────────┘
                                                                   │ OpenAI-compatible API
                                                                   ▼
                                                        NVIDIA NIM (LLM, optional)
```

- **Two engines, two jobs.** The browser runs Stockfish 17.1 (WASM) for the analysis board, so you get live, private, unlimited analysis. The server runs a native Stockfish through `python-chess` for bots, game review, accuracy scores and to ground the coach.
- **Bots.** Below 1320 Elo the bot searches a few plies with MultiPV and chooses among plausible moves, with a chance of an outright blunder that falls as the rating rises. From 1320 to 3190 it uses Stockfish's `UCI_LimitStrength` and `UCI_Elo`. Nemesis (3200) plays at full strength with a little opening variety. If Stockfish is missing, bots fall back to a simple heuristic so games still work.
- **Coach grounding.** For any position the backend gathers engine lines and tactical facts (captures, checks, mate, protection of the target square) and gives them to the model as ground truth. This is what keeps the explanations accurate.
- **Game accuracy.** When a game ends, a background engine review computes your real accuracy (the Lichess win-probability formula) and stores it for the dashboard and Supercoach.
- **Multi-threading.** The threaded Stockfish build needs cross-origin isolation. `next.config.js` sends the required `COOP`/`COEP` headers. If the page is not isolated (for example opened over plain `http` on a LAN address) the engine falls back to a single thread, then to a lite network.

## Quick start

### Prerequisites

| Tool | Version | Why |
|------|---------|-----|
| Node.js | 20.9 or newer | Next.js 16 |
| Python | 3.9 or newer (3.12 in Docker) | FastAPI backend |
| Stockfish | any recent build, on `PATH` | Bots, review and coach grounding on the server |
| NVIDIA API key | optional | AI chat, hints, Supercoach text. Everything else works without it |

Install Stockfish with `brew install stockfish` (macOS) or `sudo apt install stockfish` (Debian/Ubuntu). To use a specific binary, set `STOCKFISH_PATH`.

### 1. Backend

```bash
cd backend-py
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env          # set JWT_SECRET and, optionally, NVIDIA_API_KEY
.venv/bin/uvicorn app.main:app --reload --port 4000
```

The SQLite database is created on first start at `backend-py/data/deepchess.db`. Interactive API docs are at <http://localhost:4000/api/docs>.

### 2. Frontend

```bash
cd frontend
npm install        # also copies the Stockfish 17.1 WASM builds into public/engine
npm run dev        # http://localhost:3000
```

Open <http://localhost:3000>, create an account on the sign-in page, and play.

### Docker (backend only)

```bash
cp backend-py/.env.example backend-py/.env
docker compose up --build backend
```

The image installs Stockfish. The `frontend` service in `docker-compose.yml` has no Dockerfile yet, so run the frontend with `npm run dev` for now.

## Configuration

### Backend (`backend-py/.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `FRONTEND_URL` | `http://localhost:3000` | Allowed browser origin for CORS and Socket.IO |
| `CORS_ORIGINS` | none | Extra allowed origins, comma separated |
| `ENV` | `development` | Set to `production` to stop allowing `localhost` on any port |
| `DATABASE_URL` | `sqlite:///backend-py/data/deepchess.db` | SQLite file location |
| `JWT_SECRET` | none | **Required.** Use a long random string (32+ characters) |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `NVIDIA_API_KEY` | none | Enables the LLM features |
| `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` | Any OpenAI-compatible endpoint |
| `NVIDIA_MODEL` | `nvidia/nemotron-3.5-lightning-30b-a3b` | Chat model. List current ones with `curl https://integrate.api.nvidia.com/v1/models` |
| `LLM_THINKING` | `false` | Let reasoning models think first. Much slower |
| `STOCKFISH_PATH` | auto-detect | Path to the native Stockfish binary |
| `STOCKFISH_POOL` | up to 4 | Engine processes shared by bots, review and coach |
| `STOCKFISH_THREADS` | `2` | Threads per position-analysis request |
| `STOCKFISH_HASH_MB` | `64` | Hash size per engine process |

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api` | REST base URL |
| `NEXT_PUBLIC_WS_URL` | `http://localhost:4000` | Socket.IO URL |

## Project structure

```
deepchess/
├── frontend/                 Next.js 16 (App Router), TypeScript, Tailwind
│   ├── src/app/              Pages: play, analysis, train, supercoach, tools, openings, ...
│   ├── src/components/       Board, analysis panels, game result card, UI primitives
│   ├── src/lib/engine/       Promise-based wrapper around the Stockfish worker
│   ├── scripts/copy-engine.mjs   Copies Stockfish 17.1 into public/engine
│   └── public/engine/        Generated, not committed
├── backend-py/               FastAPI + python-socketio
│   └── app/
│       ├── routers/          REST endpoints
│       ├── services/         bots, bot_brain, engine (pool), review, coach, llm, dashboard, ...
│       ├── db/               SQLAlchemy models and async session
│       └── sockets.py        Live bot games over Socket.IO
├── backend/                  Original Node/Express API, kept for reference
├── docs/screenshots/         Images used in this README
└── docker-compose.yml
```

## API at a glance

| Area | Endpoints |
|------|-----------|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Bots | `GET /api/bots`, `POST /api/bots/games`, `GET /api/bots/games/:id`, `POST /api/bots/games/:id/move`, `POST /api/bots/games/:id/resign` |
| Games | `GET /api/games`, `GET /api/games/:id`, `POST /api/games/import`, `DELETE /api/games/:id` |
| Analysis | `POST /api/analysis/position` (engine eval and lines), `POST /api/analysis/game` (full review) |
| Chat | `POST /api/chat` (SSE), `POST /api/chat/supercoach` (SSE), `POST /api/chat/supercoach/insight`, `POST /api/chat/supercoach/report` |
| Dashboard | `GET /api/dashboard/summary`, `POST /api/dashboard/activity`, `POST /api/dashboard/streak` |
| Puzzles | `GET /api/puzzles/daily`, `GET /api/puzzles/random`, `GET /api/puzzles/:id`, `POST /api/puzzles/attempt` |
| Live games | Socket.IO events `bot:join`, `bot:move`, `bot:resign` in; `bot:state`, `bot:gameover`, `bot:error` out |

## Working offline

After the first install, almost everything runs without a network:

- The analysis board, bots, game review, PGN import, library and dashboard use only local resources (Stockfish WASM, the native engine and SQLite).
- **Needs internet:** the LLM features (chat, hints, Supercoach text) call the NVIDIA API, and the puzzle trainer loads puzzles from Lichess.
- To run the LLM locally, point `NVIDIA_BASE_URL` at any OpenAI-compatible local server (for example Ollama) and set `NVIDIA_MODEL`.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Engine panel says "1 thread" or "lite" | The page is not cross-origin isolated. Use `http://localhost:3000` (not a LAN IP) and restart `npm run dev` after changing `next.config.js` |
| `Stockfish not found` (503) | Install Stockfish or set `STOCKFISH_PATH` |
| Bots play weakly or randomly | Same cause: without a native Stockfish they fall back to a heuristic. Check the backend log for `Stockfish unavailable` |
| Chat shows "AI service error 410" | The configured model was retired. Pick a current one in `NVIDIA_MODEL` |
| Engine files are missing | Run `npm run engine:copy` in `frontend/` |
| CORS errors from another host | Add it to `CORS_ORIGINS` |

## Known limitations

- **Authentication is demo-grade.** Passwords are stored and compared in plain text, there is no rate limiting, and Socket.IO events trust the `userId` the client sends. Do not expose this to the internet before replacing these.
- Clock timeouts are decided in the browser and reported to the server as a resignation.
- SQLite allows one writer at a time. That is plenty for a single instance; use PostgreSQL if you need several backend processes.

## Credits

Stockfish and Stockfish.js (GPLv3), [python-chess](https://python-chess.readthedocs.io/), [chess.js](https://github.com/jhlywa/chess.js), Lichess for the puzzle API and win-probability model.
