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
    <div className="flex items-center gap-1.5 px-3 py-1 bg-[#0e0e0e] border border-[#1a1a1a]">
      <Clock size={10} className="text-zinc-700" />
      <span className="font-mono text-[10px] text-zinc-700">&infin;</span>
    </div>
  );

  const isCrit = active && secs <= 5;
  const isWarn = active && secs <= 10;

  return (
    <div className={`flex items-center gap-1.5 px-3 py-1 border transition-all duration-200
      ${active
        ? isCrit ? 'bg-red-950/50 border-red-800/60' : isWarn ? 'bg-amber-950/40 border-amber-800/40' : 'bg-[#151515] border-[#252525]'
        : 'bg-[#0c0c0c] border-[#181818]'
      }`}
    >
      <span className={`font-mono font-bold tabular-nums transition-all duration-200
        ${active
          ? isCrit ? 'text-red-400 clock-crit text-sm' : isWarn ? 'text-amber-400 clock-warn text-sm' : 'text-zinc-100 text-sm'
          : 'text-zinc-600 text-xs'
        }`}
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
  const displayPhase = isAiThinking ? 'thinking' : phase;

  const configs: Record<GamePhase, { text: string; color: string; dot?: string; thinking?: boolean }> = {
    loading:   { text: 'Loading\u2026',          color: 'text-zinc-600',    dot: 'bg-zinc-700' },
    playing:   { text: 'Your turn',              color: 'text-emerald-400', dot: 'bg-emerald-500' },
    thinking:  { text: `${botName} thinking`,    color: 'text-zinc-400',    thinking: true },
    check:     { text: 'Check!',                 color: 'text-amber-400',   dot: 'bg-amber-500' },
    checkmate: { text: 'Checkmate',              color: 'text-red-400',     dot: 'bg-red-500' },
    draw:      { text: 'Draw',                   color: 'text-zinc-400',    dot: 'bg-zinc-500' },
    stalemate: { text: 'Stalemate',              color: 'text-zinc-400',    dot: 'bg-zinc-500' },
    resigned:  { text: 'Resigned',               color: 'text-zinc-500',    dot: 'bg-zinc-600' },
    timeout:   { text: 'Time Out',               color: 'text-red-400',     dot: 'bg-red-500' },
  };

  const cfg = configs[displayPhase];

  return (
    <div className="h-7 flex items-center gap-2.5 px-3 bg-[#0c0c0c] border-x border-[#1a1a1a] transition-all duration-200">
      {cfg.thinking ? (
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="thinking-dot w-[3px] h-[3px] bg-zinc-500 inline-block"
              style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>
      ) : cfg.dot ? (
        <span className={`w-[5px] h-[5px] shrink-0 ${cfg.dot} ${displayPhase === 'playing' ? 'animate-pulse' : ''}`} />
      ) : null}
      <span className={`text-[10px] font-medium tracking-wide transition-colors duration-200 ${cfg.color}`}>
        {cfg.text}
      </span>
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
  // Piece color indicator (small circle showing white/black)
  const pieceColor = color === 'white' ? '#e8e8e8' : '#2a2a2a';
  const pieceBorder = color === 'white' ? '#999' : '#444';

  return (
    <div className={`h-12 flex items-center gap-3 px-3 border border-[#1a1a1a] transition-colors duration-150
      ${clockActive ? 'bg-[#131313]' : 'bg-[#0e0e0e]'}`}
    >
      {/* Piece color dot + avatar */}
      <div className="relative shrink-0">
        <div className="w-7 h-7 flex items-center justify-center text-[10px] font-bold"
          style={isBot && botColor
            ? { background: `${botColor}15`, color: botColor, border: `1px solid ${botColor}25` }
            : { background: '#181818', color: '#a1a1aa', border: '1px solid #222' }
          }>
          {name[0].toUpperCase()}
        </div>
        {/* Piece color indicator */}
        <span className="absolute -bottom-0.5 -right-0.5 w-[9px] h-[9px] border"
          style={{ background: pieceColor, borderColor: pieceBorder }} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-zinc-200 truncate">{name}</span>
          {rating !== undefined && (
            <span className="font-mono text-[9px] shrink-0 px-1 py-px"
              style={{
                color: isBot && botColor ? botColor : '#71717a',
                background: isBot && botColor ? `${botColor}10` : 'transparent',
              }}>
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
  const titles: Partial<Record<GamePhase, { title: string; sub: string }>> = {
    checkmate: { title: 'Checkmate', sub: 'The king has fallen' },
    draw:      { title: 'Draw', sub: 'Neither side could prevail' },
    stalemate: { title: 'Stalemate', sub: 'No legal moves remain' },
    resigned:  { title: 'You Resigned', sub: 'Better luck next time' },
    timeout:   { title: 'Time Out', sub: 'The clock ran out' },
  };
  const info = titles[phase];
  if (!info) return null;

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-[3px] z-50 flex items-center justify-center fade-in">
      <div className="bg-[#0c0c0c] border border-[#222] w-[280px] flex flex-col shadow-2xl slide-in">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-[#1a1a1a]">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-[3px] h-3.5 bg-[#e8400c]" />
            <span className="text-[9px] uppercase tracking-[0.15em] text-zinc-600 font-medium">Game Over</span>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 tracking-tight">{info.title}</h2>
          <p className="text-[11px] text-zinc-500 mt-0.5">{info.sub}</p>
        </div>

        {/* Actions */}
        <div className="px-5 py-4 flex flex-col gap-2">
          <button onClick={onPlayAgain}
            className="h-9 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-[11px] font-semibold tracking-wide transition-colors duration-150">
            Play Again
          </button>
          <button onClick={onAnalyze}
            className="h-9 border border-[#222] hover:border-zinc-600 text-zinc-500 hover:text-zinc-200 text-[11px] font-medium transition-all duration-150">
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
  const [tc,     setTc]     = useState<TimeControl>(TIME_CONTROLS[7]);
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

  const isPlayerTurn = (board.phase === 'playing' || board.phase === 'check') &&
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
          pendingBotState.current = null;
          setBoard({ fen: data.fen, moves: data.moves, status: data.status, lastMove, phase });
          setReplayIdx(null);
          clock.stop(); play('end'); turnMachine.reset();
        } else {
          const bSide: ClockSide = color === 'white' ? 'black' : 'white';
          clock.switchSide(bSide);
        }
      } else {
        setBoard((b) => ({ ...b, moves: data.moves }));
        if (data.status !== 'active') {
          setBoard({ fen: data.fen, moves: data.moves, status: data.status, lastMove, phase });
          setReplayIdx(null);
          clock.stop(); play('end'); turnMachine.reset();
        }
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

  useEffect(() => {
    if (board.moves.length === 1 && !clockStarted.current && !clock.unlimited) {
      clockStarted.current = true;
      const bSide: ClockSide = playerColor === 'white' ? 'black' : 'white';
      clock.start(bSide);
    }
  }, [board.moves.length, clock, playerColor]);

  // ── Player move ─────────────────────────────────────────────────────────────
  const onMove = useCallback((move: string) => {
    if (!user || !canInteract) return;
    setError('');

    const c = new Chess(board.fen);
    const result = c.move(move);
    if (!result) return;

    const from = result.from as string;
    const to   = result.to   as string;
    setBoard((b) => ({
      ...b,
      fen: c.fen(),
      lastMove: [from, to],
      phase: 'thinking',
    }));

    if (result.san.includes('x'))        play('capture');
    else if (result.san.startsWith('O')) play('castle');
    else if (result.san.includes('='))   play('promote');
    else                                 play('move');

    turnMachine.onPlayerMoveCommitted();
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

  const handleDragStart = useCallback(() => {
    turnMachine.onDragStart();
  }, [turnMachine]);

  return (
    <div className="flex-1 flex overflow-hidden" style={{ height: '100vh' }}>

      {/* ── Left: Move list ── */}
      <aside className="w-48 border-r border-[#1a1a1a] flex flex-col bg-[#0a0a0a] shrink-0">
        <div className="px-3 h-9 flex items-center gap-2 border-b border-[#1a1a1a] shrink-0">
          <button onClick={() => router.push('/play')}
            className="text-zinc-700 hover:text-zinc-300 transition-colors p-0.5">
            <ChevronLeft size={13} strokeWidth={1.75} />
          </button>
          <span className="text-[9px] font-semibold tracking-[0.12em] uppercase text-zinc-600 flex-1">Moves</span>
          <span className="font-mono text-[9px] text-zinc-700 tabular-nums">{board.moves.length}</span>
        </div>
        <GameMoveList
          moves={board.moves}
          currentIndex={replayIdx ?? board.moves.length - 1}
          onClickMove={(i) => setReplayIdx(i === board.moves.length - 1 ? null : i)}
        />
        {replayIdx !== null && (
          <div className="px-2.5 py-2 border-t border-[#1a1a1a] shrink-0">
            <button onClick={() => setReplayIdx(null)}
              className="w-full h-6 text-[9px] text-zinc-600 hover:text-zinc-200 border border-[#1a1a1a] hover:border-zinc-600 transition-colors">
              &larr; Back to live
            </button>
          </div>
        )}
      </aside>

      {/* ── Center: Board ── */}
      <main className="flex-1 flex items-center justify-center bg-[#090909] overflow-hidden">
        <div className="flex flex-col gap-0">

          {/* Bot player row */}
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
            {replayIdx !== null && (
              <div className="absolute inset-0 pointer-events-none"
                style={{ background: 'rgba(0,0,0,0.12)', zIndex: 30 }} />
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
      <aside className="w-52 border-l border-[#1a1a1a] flex flex-col bg-[#0a0a0a] shrink-0">

        {/* Bot info */}
        {bot && (
          <div className="p-3.5 border-b border-[#1a1a1a] flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center font-bold text-xs"
                style={{ background: `${bot.color}12`, color: bot.color, border: `1px solid ${bot.color}20` }}>
                {bot.name[0]}
              </div>
              <div>
                <p className="text-[11px] font-bold text-zinc-100">{bot.name}</p>
                <p className="text-[9px] text-zinc-600 capitalize">{bot.style} &middot; {bot.rating}</p>
              </div>
            </div>
            {/* Rating bar */}
            <div className="w-full h-[2px] bg-[#1a1a1a] overflow-hidden">
              <div className="h-full transition-all duration-500"
                style={{ width: `${(bot.rating / 3200) * 100}%`, background: bot.color, opacity: 0.7 }} />
            </div>
          </div>
        )}

        {/* Time control picker */}
        <div className="p-3 border-b border-[#1a1a1a] flex flex-col gap-1.5">
          <button
            onClick={() => setShowTcPicker((v) => !v)}
            className="flex items-center justify-between text-[9px] text-zinc-600 hover:text-zinc-300 transition-colors"
          >
            <span className="uppercase tracking-[0.12em] font-medium">Time Control</span>
            <span className="font-mono text-zinc-500 text-[10px]">{tc.label}</span>
          </button>
          {showTcPicker && (
            <div className="flex flex-col mt-1 border border-[#1a1a1a] overflow-hidden">
              {TIME_CONTROLS.map((t) => (
                <button key={t.label} onClick={() => { setTc(t); clock.reset(t); setShowTcPicker(false); }}
                  className={`px-2.5 py-1.5 text-left text-[10px] transition-colors duration-100
                    ${tc.label === t.label
                      ? 'bg-[#161616] text-zinc-200 border-l-2 border-l-[#e8400c]'
                      : 'bg-[#0a0a0a] text-zinc-600 hover:bg-[#111] hover:text-zinc-300 border-l-2 border-l-transparent'
                    }`}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Status section */}
        <div className="p-3 border-b border-[#1a1a1a] flex flex-col gap-2">
          <span className="text-[8px] uppercase tracking-[0.15em] text-zinc-700 font-medium">Status</span>
          <div className="flex items-center gap-2">
            <span className={`w-[5px] h-[5px] shrink-0 transition-colors ${
              turnMachine.isPlayerInteractive ? 'bg-emerald-500 animate-pulse'
              : turnMachine.isAiThinking ? 'bg-amber-500 animate-pulse'
              : 'bg-zinc-700'
            }`} />
            <span className="text-[10px] text-zinc-500 capitalize">{turnMachine.state.toLowerCase().replace('_', ' ')}</span>
          </div>
          <div className="flex items-center justify-between text-[9px] text-zinc-700">
            <span>Moves</span>
            <span className="font-mono text-zinc-600 tabular-nums">{board.moves.length}</span>
          </div>
          {error && <p className="text-[9px] text-red-400 mt-0.5">{error}</p>}
        </div>

        {/* Actions */}
        <div className="p-3 flex flex-col gap-1.5">
          <button onClick={resign} disabled={isOver}
            className="h-8 flex items-center justify-center gap-2 border border-[#1a1a1a] hover:border-red-900/60 text-zinc-600 hover:text-red-400 text-[10px] font-medium transition-all duration-150 disabled:opacity-20 disabled:pointer-events-none">
            <Flag size={11} strokeWidth={1.75} /> Resign
          </button>
          <button onClick={() => router.push('/play')}
            className="h-8 flex items-center justify-center gap-2 border border-[#1a1a1a] hover:border-zinc-600 text-zinc-600 hover:text-zinc-200 text-[10px] font-medium transition-all duration-150">
            <RotateCcw size={11} strokeWidth={1.75} /> New Game
          </button>
        </div>

        {/* Footer */}
        <div className="mt-auto p-3 border-t border-[#1a1a1a] flex items-center justify-between">
          <span className="text-[8px] text-zinc-700 uppercase tracking-[0.12em] font-medium">
            Playing as {playerColor}
          </span>
          <button onClick={toggleMute}
            className="text-zinc-700 hover:text-zinc-300 transition-colors duration-150">
            {muted ? <VolumeX size={12} strokeWidth={1.75} /> : <Volume2 size={12} strokeWidth={1.75} />}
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
