import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

PORT = int(os.getenv("PORT", "4000"))
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
JWT_SECRET = os.getenv("JWT_SECRET", "")
JWT_EXPIRES_IN = os.getenv("JWT_EXPIRES_IN", "7d")
BASE_DIR = Path(__file__).resolve().parents[2]
# Embedded SQLite file by default; override with e.g. sqlite:////abs/path/deepchess.db
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'data' / 'deepchess.db'}")
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "")
NVIDIA_BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b")
# Reasoning models burn the token budget on hidden thinking; keep it off for fast chat answers.
LLM_THINKING = os.getenv("LLM_THINKING", "false").lower() == "true"
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "60"))

# Stockfish binary for /api/analysis/position. Auto-detected on PATH if not set.
STOCKFISH_PATH = os.getenv("STOCKFISH_PATH", "")
STOCKFISH_THREADS = int(os.getenv("STOCKFISH_THREADS", "2"))  # for position analysis; bots use 1
STOCKFISH_HASH_MB = int(os.getenv("STOCKFISH_HASH_MB", "64"))
STOCKFISH_POOL = int(os.getenv("STOCKFISH_POOL", str(min(4, max(1, (os.cpu_count() or 2) // 2)))))

# Extra browser origins allowed by CORS / Socket.IO (comma-separated), besides FRONTEND_URL.
# localhost and 127.0.0.1 on any port are always allowed outside production.
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
ENV = os.getenv("ENV", os.getenv("NODE_ENV", "development"))
