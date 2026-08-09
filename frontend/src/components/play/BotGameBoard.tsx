'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Chess } from 'chess.js';
import { io, Socket } from 'socket.io-client';
import { Flag, RotateCcw, ChevronLeft, Volume2, VolumeX, Clock } from 'lucide-react';
import { LiveBoard } from './LiveBoard';
import { GameMoveList } from './GameMoveList';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { useGameClock, formatTime, TIME_CONTROLS, type TimeControl, type ClockSide } from '@/hooks/useGameClock';
import { useSound } from '@/hooks/useSound';
import { useTurnMachine, type BotDifficulty } from '@/hooks/useTurnMachine';
import type { BotGame, Bot } from '@/types';

// ─── Bot registry ─────────────────────────────────────────────────────────────

const BOTS: Record<string, Bot> = {
  pawn:        { id: 'pawn',        name: 'Pawn',        rating: 100,  depth: 1,  skillLevel: 0,  personality: '', description: '', style: 'balanced',   color: '#6b7280' },
  squire:      { id: 'squire',      name: 'Squire',      rating: 400,  depth: 2,  skillLevel: 2,  personality: '', description: '', style: 'balanced',   color: '#84cc16' },
  knight:      { id: 'knight',      name: 'Knight',      rating: 800,  depth: 3,  skillLevel: 5,  personality: '', description: '', style: 'tactical',   color: '#22c55e' },
  bishop:      { id: 'bishop',      name: 'Bishop',      rating: 1200, depth: 5,  skillLevel: 8,  personality: '', description: '', style: 'positional', color: '#3b82f6' },
  rook:        { id: 'rook',        name: 'Rook',        rating: 1600, depth: 8,  skillLevel: 11, personality: '', description: '', style: 'aggressive', color: '#8b5cf6' },
  castle:      { id: 'castle',      name: 'Castle',      rating: 1800, depth: 10, skillLevel: 13, personality: '', description: '', style: 'defensive',  color: '#f59e0b' },
  queen:       { id: 'queen',       name: 'Queen',       rating: 2000, depth: 12, skillLevel: 15, personality: '', description: '', style: 'tactical',   color: '#ef4444' },
  grandmaster: { id: 'grandmaster', name: 'Grandmaster', rating: 2400, depth: 15, skillLevel: 17, personality: '', description: '', style: 'positional', color: '#e8400c' },
  titan:       { id: 'titan',       name: 'Titan',       rating: 2800, depth: 18, skillLevel: 19, personality: '', description: '', style: 'balanced',   color: '#dc2626' },
  nemesis:     { id: 'nemesis',     name: 'Nemesis',     rating: 3200, depth: 20, skillLevel: 20, personality: '', description: '', style: 'balanced',   color: '#991b1b' },
};

// ─── Difficulty mapping ───────────────────────────────────────────────────────

function difficultyFromBot(bot: Bot | null): BotDifficulty {
  if (!bot) return 'medium';
  if (bot.skillLevel <= 5) return 'easy';
  if (bot.skillLevel <= 13) return 'medium';
  return 'hard';
}

// ─── Types ────────────────────────────────────────────────────────────────────

type GamePhase =
  | 'loading' | 'playing' | 'thinking'
  | 'check' | 'checkmate' | 'draw' | 'stalemate'
  | 'resigned' | 'timeout';

interface BoardState {
  fen: string;
  moves: string[];
  status: BotGame['status'];
  lastMove: [string, string] | null;
  phase: GamePhase;
}

// ─── Clock Display ────────────────────────────────────────────────────────────

function ClockDisplay({ secs, active, unlimited }: { secs: number; active: boolean; unlimited: boolean }) {
  if (unlimited) return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#111] border border-[#1f1f1f]">
      <Clock size={11} className="text-zinc-600" />
      <span className="font-mono text-xs text-zinc-600">&infin;</span>
    </div>
  );

  const isCrit = active && secs <= 5;
  const isWarn = active && secs <= 10;

  return (
    <div className={`flex items-center gap-1.5 px-3 py-1.5 border transition-colors
      ${active
        ? isCrit ? 'bg-red-950/40 border-red-800/50' : isWarn ? 'bg-amber-950/30 border-amber-800/40' : 'bg-[#161616] border-[#2a2a2a]'
        : 'bg-[#0d0d0d] border-[#1a1a1a]'
      }`}
    >
      <span className={`font-mono font-bold tabular-nums transition-colors
        ${active
          ? isCrit ? 'text-red-400 clock-crit' : isWarn ? 'text-amber-400 clock-warn' : 'text-zinc-100'
          : 'text-zinc-600'
        }
        ${active ? 'text-sm' : 'text-xs'}`}
      >
        {formatTime(secs)}
      </span>
    </div>
  );
}

// ─── Status Bar ───────────────────────────────────────────────────────────────

function StatusBar({ phase, playerColor, botName, isAiThinking }: {
  phase: GamePhase; playerColor: 'white' | 'black'; botName: string; isAiThinking: boolean;
}) {
  // When the turn machine says AI is thinking, override phase display
  const displayPhase = isAiThinking ? 'thinking' : phase;

  const configs: Record<GamePhase, { text: string; color: string; dot?: string; thinking?: boolean }> = {
    loading:   { text: 'Loading\u2026',          color: 'text-zinc-500',  dot: 'bg-zinc-600' },
    playing:   { text: 'Your turn',              color: 'text-emerald-400', dot: 'bg-emerald-500' },
    thinking:  { text: `${botName} thinking`,    color: 'text-zinc-400', thinking: true },
    check:     { text: 'Check!',                 color: 'text-amber-400', dot: 'bg-amber-500' },
    checkmate: { text: 'Checkmate',              color: 'text-red-400',   dot: 'bg-red-500' },
    draw:      { text: 'Draw',                   color: 'text-zinc-400',  dot: 'bg-zinc-500' },
    stalemate: { text: 'Stalemate',              color: 'text-zinc-400',  dot: 'bg-zinc-500' },
    resigned:  { text: 'Resigned',               color: 'text-zinc-500',  dot: 'bg-zinc-600' },
    timeout:   { text: 'Time Out',               color: 'text-red-400',   dot: 'bg-red-500' },
  };

  const cfg = configs[displayPhase];

  return (
    <div className="h-8 flex items-center gap-2.5 px-3 bg-[#0d0d0d] border border-[#1f1f1f] border-b-0">
      {cfg.thinking ? (
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="thinking-dot w-1 h-1 bg-zinc-400 inline-block"
              style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>
      ) : cfg.dot ? (
        <span className={`w-1.5 h-1.5 shrink-0 ${cfg.dot} ${displayPhase === 'playing' ? 'animate-pulse' : ''}`} />
      ) : null}
      <span className={`text-[11px] font-medium tracking-wide ${cfg.color}`}>{cfg.text}</span>
    </div>
  );
}

// ─── Player Row ───────────────────────────────────────────────────────────────

function PlayerRow({
  name, rating, color, isBot, botColor, secs, clockActive, unlimited,
}: {
  name: string; rating?: number; color: string; isBot: boolean;
  botColor?: string; secs: number; clockActive: boolean; unlimited: boolean;
}) {
  return (
    <div className="h-11 flex items-center gap-3 px-3 bg-[#111] border border-[#1f1f1f]">
      <div className="w-6 h-6 flex items-center justify-center text-xs font-bold shrink-0"
        style={isBot && botColor
          ? { background: `${botColor}20`, color: botColor, border: `1px solid ${botColor}30` }
          : { background: '#1f1f1f', color: '#a1a1aa', border: '1px solid #2a2a2a' }
        }>
        {name[0].toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-200 truncate">{name}</span>
          {rating !== undefined && (
            <span className="font-mono text-[10px] shrink-0" style={{ color: isBot && botColor ? botColor : '#71717a' }}>
              {rating}
            </span>
          )}
        </div>
      </div>
      <ClockDisplay secs={secs} active={clockActive} unlimited={unlimited} />
    </div>
  );
}

// ─── Game Over Overlay ────────────────────────────────────────────────────────

function GameOverOverlay({ phase, playerColor, onPlayAgain, onAnalyze }: {
  phase: GamePhase; playerColor: 'white' | 'black';
  onPlayAgain: () => void; onAnalyze: () => void;
}) {
  const titles: Partial<Record<GamePhase, string>> = {
    checkmate: 'Checkmate',
    draw:      'Draw',
    stalemate: 'Stalemate',
    resigned:  'You Resigned',
    timeout:   'Time Out',
  };
  const title = titles[phase];
  if (!title) return null;

  return (
    <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px] z-50 flex items-center justify-center fade-in">
      <div className="bg-[#0d0d0d] border border-[#2a2a2a] w-72 flex flex-col slide-in">
        <div className="px-6 py-5 border-b border-[#1f1f1f]">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1 h-4 bg-[#e8400c]" />
            <span className="text-[10px] uppercase tracking-widest text-zinc-500">Game Over</span>
          </div>
          <h2 className="text-2xl font-bold text-zinc-100">{title}</h2>
        </div>
        <div className="px-6 py-4 flex flex-col gap-2">
          <button onClick={onPlayAgain}
            className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-sm font-semibold transition-colors">
            Play Again
          </button>
          <button onClick={onAnalyze}
            className="h-10 border border-[#1f1f1f] hover:border-zinc-600 text-zinc-400 hover:text-zinc-200 text-sm transition-colors">
            Analyze Game
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function BotGameBoard({ gameId }: { gameId: string }) {
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const { play, muted, toggleMute } = useSound();

  const [game,   setGame]   = useState<BotGame | null>(null);
  const [bot,    setBot]    = useState<Bot | null>(null);
  const [tc,     setTc]     = useState<TimeControl>(TIME_CONTROLS[7]); // Unlimited default
  const [showTcPicker, setShowTcPicker] = useState(false);
  const [replayIdx, setReplayIdx] = useState<number | null>(null);
  const [error,  setError]  = useState('');

  const [board, setBoard] = useState<BoardState>({
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: [],
    status: 'active',
    lastMove: null,
    phase: 'loading',
  });

  const clockStarted = useRef(false);
  const pendingBotState = useRef<{
    fen: string; moves: string[]; status: BotGame['status'];
    lastMove: [string, string] | null; phase: GamePhase;
    sound: string;
  } | null>(null);

  const onTimeout = useCallback((side: ClockSide) => {
    setBoard((b) => ({ ...b, phase: 'timeout', status: 'resigned' }));
    play('end');
  }, [play]);

  const clock = useGameClock(tc, onTimeout);

  // Derive chess state for check/king detection
  const chess = useMemo(() => {
    const c = new Chess();
    try { c.load(board.fen); } catch {}
    return c;
  }, [board.fen]);

  const inCheck = chess.isCheck();
  const kingSquare = useMemo(() => {
    if (!inCheck) return null;
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const sq of row) {
        if (sq?.type === 'k' && sq.color === turn) return sq.square;
      }
    }
    return null;
  }, [chess, inCheck]);

  const playerColor = game?.playerColor ?? 'white';
  const playerColorRef = useRef(playerColor);
  playerColorRef.current = playerColor;
  const isOver = ['checkmate', 'draw', 'stalemate', 'resigned', 'timeout'].includes(board.phase);

  // ── Turn Machine ────────────────────────────────────────────────────────────
  // The state machine controls timing between player and AI turns, adding
  // realistic delays and coordinating piece animations.

  const onExecuteAiMove = useCallback((_move: string) => {
    const pending = pendingBotState.current;
    if (!pending) return;
    pendingBotState.current = null;
    const { sound, ...boardState } = pending;
    setBoard(boardState);
    setReplayIdx(null);
    play(sound as Parameters<typeof play>[0]);
  }, [play]);

  const onPlayerTurnReady = useCallback(() => {}, []);

  const turnMachine = useTurnMachine({
    difficulty: difficultyFromBot(bot),
    onExecuteAiMove,
    onPlayerTurnReady,
  });

  // Interactive: player can move when the turn machine says so AND it's their turn
  const isPlayerTurn = board.phase === 'playing' &&
    ((chess.turn() === 'w') === (playerColor === 'white'));

  const canInteract = turnMachine.isPlayerInteractive && isPlayerTurn && !isOver;

  // ── Load game + socket ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!gameId) return;

    apiClient.get<BotGame>(`/bots/games/${gameId}`).then((g) => {
      setGame(g);
      setBot(BOTS[g.botId] ?? null);
      const c = new Chess();
      try { c.load(g.fen); } catch {}
      const phase = derivePhase(c, g.status, g.playerColor);
      setBoard({ fen: g.fen, moves: g.moves, status: g.status, lastMove: null, phase });
    }).catch(() => router.push('/play'));

    const socket = io(process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000', {
      withCredentials: true,
    });
    socketRef.current = socket;
    socket.emit('bot:join', gameId);

    socket.on('bot:state', (data: {
      fen: string; moves: string[]; status: BotGame['status'];
      botMove?: string; lastMove: string[];
    }) => {
      const c = new Chess();
      try { c.load(data.fen); } catch {}
      const color = playerColorRef.current;
      const phase = derivePhase(c, data.status, color);
      const lastMove = data.lastMove?.length === 2 ? [data.lastMove[0], data.lastMove[1]] as [string, string] : null;

      if (data.botMove) {
        // Don't apply bot move to board yet — store it and let the turn machine
        // apply it after the thinking delay via onExecuteAiMove.
        const lastSan = data.moves[data.moves.length - 1] ?? '';
        let sound = 'move';
        if (lastSan.includes('#'))        sound = 'end';
        else if (lastSan.includes('+'))   sound = 'check';
        else if (lastSan.includes('x'))   sound = 'capture';
        else if (lastSan.startsWith('O')) sound = 'castle';
        else if (lastSan.includes('='))   sound = 'promote';

        pendingBotState.current = { fen: data.fen, moves: data.moves, status: data.status, lastMove, phase, sound };
        turnMachine.onAiMoveReady(data.botMove);

        if (data.status !== 'active') {
          // Game ended on bot's move — apply immediately
          pendingBotState.current = null;
          setBoard({ fen: data.fen, moves: data.moves, status: data.status, lastMove, phase });
          setReplayIdx(null);
          clock.stop(); play('end'); turnMachine.reset();
        } else {
          const bSide: ClockSide = color === 'white' ? 'black' : 'white';
          clock.switchSide(bSide);
        }
      } else {
        // Player's own move echoed back — apply immediately
        setBoard({ fen: data.fen, moves: data.moves, status: data.status, lastMove, phase });
        setReplayIdx(null);
        if (data.status !== 'active') { clock.stop(); play('end'); turnMachine.reset(); }
      }
    });

    socket.on('bot:gameover', () => { clock.stop(); turnMachine.reset(); });
    socket.on('bot:error', (data: { message: string }) => {
      setError(data.message);
      setBoard((b) => ({ ...b, phase: b.status === 'active' ? 'playing' : b.phase }));
      turnMachine.reset();
    });

    return () => { socket.disconnect(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  // Start clock on first move
  useEffect(() => {
    if (board.moves.length === 1 && !clockStarted.current && !clock.unlimited) {
      clockStarted.current = true;
      const bSide: ClockSide = playerColor === 'white' ? 'black' : 'white';
      clock.start(bSide); // bot just responded, now player's turn
    }
  }, [board.moves.length, clock, playerColor]);

  // ── Player move ─────────────────────────────────────────────────────────────
  const onMove = useCallback((move: string) => {
    if (!user || !canInteract) return;
    setError('');

    // Notify the turn machine — starts settle + AI thinking flow
    turnMachine.onPlayerMoveCommitted();

    // Update phase to "thinking" immediately for UI
    setBoard((b) => ({ ...b, phase: 'thinking' }));

    // Sound for player move
    const c = new Chess(board.fen);
    const result = c.move(move);
    if (result) {
      if (result.san.includes('x'))       play('capture');
      else if (result.san.startsWith('O')) play('castle');
      else if (result.san.includes('='))  play('promote');
      else                                play('move');
    }

    // Switch clock to bot side
    clock.switchSide(playerColor as ClockSide);

    socketRef.current?.emit('bot:move', { gameId, userId: user.id, move });
  }, [user, canInteract, gameId, board.fen, play, clock, playerColor, turnMachine]);

  const resign = useCallback(() => {
    if (!user || isOver) return;
    clock.stop();
    turnMachine.reset();
    setBoard((b) => ({ ...b, phase: 'resigned', status: 'resigned' }));
    socketRef.current?.emit('bot:resign', { gameId, userId: user.id });
    play('end');
  }, [user, isOver, gameId, clock, play, turnMachine]);

  // ── Replay position ─────────────────────────────────────────────────────────
  const replayFen = useMemo(() => {
    if (replayIdx === null) return null;
    const c = new Chess();
    const allMoves = board.moves.slice(0, replayIdx + 1);
    for (const san of allMoves) {
      try { c.move(san); } catch { break; }
    }
    return c.fen();
  }, [replayIdx, board.moves]);

  const displayFen = replayFen ?? board.fen;

  const botSide: ClockSide = playerColor === 'white' ? 'black' : 'white';
  const playerSecs = clock.times[playerColor as ClockSide];
  const botSecs    = clock.times[botSide];
  const playerClockActive = board.phase === 'playing' && clock.active === playerColor;
  const botClockActive    = (board.phase === 'thinking' || turnMachine.isAiThinking) && clock.active === botSide;

  // ── Drag start callback ─────────────────────────────────────────────────────
  const handleDragStart = useCallback(() => {
    turnMachine.onDragStart();
  }, [turnMachine]);

  return (
    <div className="flex-1 flex overflow-hidden" style={{ height: '100vh' }}>

      {/* ── Left: Move list ── */}
      <aside className="w-52 border-r border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0">
        <div className="px-3 h-10 flex items-center gap-2 border-b border-[#1f1f1f] shrink-0">
          <button onClick={() => router.push('/play')}
            className="text-zinc-600 hover:text-zinc-300 transition-colors p-0.5">
            <ChevronLeft size={14} strokeWidth={1.75} />
          </button>
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500 flex-1">Moves</span>
          <span className="font-mono text-[10px] text-zinc-700">{board.moves.length}</span>
        </div>
        <GameMoveList
          moves={board.moves}
          currentIndex={replayIdx ?? board.moves.length - 1}
          onClickMove={(i) => setReplayIdx(i === board.moves.length - 1 ? null : i)}
        />
        {replayIdx !== null && (
          <div className="px-3 py-2 border-t border-[#1f1f1f] shrink-0">
            <button onClick={() => setReplayIdx(null)}
              className="w-full h-7 text-[10px] text-zinc-500 hover:text-zinc-200 border border-[#1f1f1f] hover:border-zinc-600 transition-colors">
              &larr; Back to live
            </button>
          </div>
        )}
      </aside>

      {/* ── Center: Board ── */}
      <main className="flex-1 flex items-center justify-center bg-[#0a0a0a] overflow-hidden">
        <div className="flex flex-col">

          {/* Bot row */}
          <PlayerRow
            name={bot?.name ?? '\u2026'}
            rating={bot?.rating}
            color={botSide}
            isBot
            botColor={bot?.color}
            secs={botSecs}
            clockActive={botClockActive}
            unlimited={clock.unlimited}
          />

          {/* Status bar */}
          <StatusBar
            phase={board.phase}
            playerColor={playerColor}
            botName={bot?.name ?? 'AI'}
            isAiThinking={turnMachine.isAiThinking}
          />

          {/* Board */}
          <div className="relative" ref={boardRef}>
            <LiveBoard
              fen={displayFen}
              playerColor={playerColor}
              lastMove={replayIdx === null ? board.lastMove : null}
              isInteractive={canInteract && replayIdx === null}
              inCheck={inCheck && replayIdx === null}
              kingSquare={kingSquare}
              onMove={onMove}
              onDragStart={handleDragStart}
            />
            {/* Replay dim overlay */}
            {replayIdx !== null && (
              <div className="absolute inset-0 pointer-events-none"
                style={{ background: 'rgba(0,0,0,0.15)', zIndex: 30 }} />
            )}
            <GameOverOverlay
              phase={board.phase}
              playerColor={playerColor}
              onPlayAgain={() => router.push('/play')}
              onAnalyze={() => router.push('/analysis')}
            />
          </div>

          {/* Player row */}
          <PlayerRow
            name="You"
            color={playerColor}
            isBot={false}
            secs={playerSecs}
            clockActive={playerClockActive}
            unlimited={clock.unlimited}
          />
        </div>
      </main>

      {/* ── Right: Controls ── */}
      <aside className="w-56 border-l border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0">

        {/* Bot info */}
        {bot && (
          <div className="p-4 border-b border-[#1f1f1f] flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center font-bold text-sm"
                style={{ background: `${bot.color}18`, color: bot.color, border: `1px solid ${bot.color}30` }}>
                {bot.name[0]}
              </div>
              <div>
                <p className="text-xs font-bold text-zinc-100">{bot.name}</p>
                <p className="text-[10px] text-zinc-600 capitalize">{bot.style} &middot; {bot.rating}</p>
              </div>
            </div>
            <div className="w-full h-px bg-[#1f1f1f]">
              <div className="h-full" style={{ width: `${(bot.rating / 3200) * 100}%`, background: bot.color }} />
            </div>
          </div>
        )}

        {/* Time control picker */}
        <div className="p-3 border-b border-[#1f1f1f] flex flex-col gap-2">
          <button
            onClick={() => setShowTcPicker((v) => !v)}
            className="flex items-center justify-between text-[10px] text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <span className="uppercase tracking-widest">Time Control</span>
            <span className="font-mono text-zinc-400">{tc.label}</span>
          </button>
          {showTcPicker && (
            <div className="flex flex-col gap-px bg-[#1f1f1f] border border-[#1f1f1f]">
              {TIME_CONTROLS.map((t) => (
                <button key={t.label} onClick={() => { setTc(t); clock.reset(t); setShowTcPicker(false); }}
                  className={`px-3 py-1.5 text-left text-[10px] transition-colors
                    ${tc.label === t.label ? 'bg-[#1a1a1a] text-zinc-200' : 'bg-[#0d0d0d] text-zinc-500 hover:bg-[#141414] hover:text-zinc-300'}`}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Status */}
        <div className="p-3 border-b border-[#1f1f1f] flex flex-col gap-1.5">
          <span className="text-[9px] uppercase tracking-widest text-zinc-700">Status</span>
          <div className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 shrink-0 ${
              turnMachine.isPlayerInteractive ? 'bg-emerald-500 animate-pulse'
              : turnMachine.isAiThinking ? 'bg-amber-500 animate-pulse'
              : 'bg-zinc-600'
            }`} />
            <span className="text-xs text-zinc-400 capitalize">{turnMachine.state.toLowerCase().replace('_', ' ')}</span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-700">
            <span>Moves</span>
            <span className="font-mono text-zinc-500">{board.moves.length}</span>
          </div>
          {error && <p className="text-[10px] text-red-400 mt-1">{error}</p>}
        </div>

        {/* Actions */}
        <div className="p-3 flex flex-col gap-2">
          <button onClick={resign} disabled={isOver}
            className="h-9 flex items-center justify-center gap-2 border border-[#1f1f1f] hover:border-red-900 text-zinc-600 hover:text-red-400 text-xs font-medium transition-all disabled:opacity-25">
            <Flag size={12} strokeWidth={1.75} /> Resign
          </button>
          <button onClick={() => router.push('/play')}
            className="h-9 flex items-center justify-center gap-2 border border-[#1f1f1f] hover:border-zinc-600 text-zinc-600 hover:text-zinc-200 text-xs font-medium transition-all">
            <RotateCcw size={12} strokeWidth={1.75} /> New Game
          </button>
        </div>

        {/* Footer */}
        <div className="mt-auto p-3 border-t border-[#1f1f1f] flex items-center justify-between">
          <span className="text-[9px] text-zinc-700 uppercase tracking-widest">Playing as {playerColor}</span>
          <button onClick={toggleMute} className="text-zinc-600 hover:text-zinc-300 transition-colors">
            {muted ? <VolumeX size={13} strokeWidth={1.75} /> : <Volume2 size={13} strokeWidth={1.75} />}
          </button>
        </div>
      </aside>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function derivePhase(chess: Chess, status: BotGame['status'], playerColor: 'white' | 'black'): GamePhase {
  if (status === 'resigned') return 'resigned';
  if (status === 'checkmate') return 'checkmate';
  if (status === 'draw') return chess.isStalemate() ? 'stalemate' : 'draw';
  if (chess.isCheck()) return 'check';
  const isPlayerTurn = (chess.turn() === 'w') === (playerColor === 'white');
  return isPlayerTurn ? 'playing' : 'thinking';
}
