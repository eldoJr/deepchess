'use client';

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Chess } from 'chess.js';
import { AnimatePresence, motion } from 'framer-motion';
import { io, Socket } from 'socket.io-client';
import { Flag, RotateCcw, ChevronLeft, Volume2, VolumeX, Clock } from 'lucide-react';
import { Board } from '@/components/board/Board';
import { GameResultCard, ResultPill, type EndReason, type ResultKind } from './GameResultCard';
import { GameMoveList } from './GameMoveList';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { useGameClock, formatTime, TIME_CONTROLS, timeControlById, type TimeControl, type ClockSide } from '@/hooks/useGameClock';
import { useSound } from '@/hooks/useSound';
import { useTurnMachine } from '@/hooks/useTurnMachine';
import { useBoardSize } from '@/hooks/useBoardSize';
import { EASE_EXPO } from '@/lib/motion';
import type { BotGame, Bot } from '@/types';
import { BOT_BY_ID, difficultyFromBot } from '@/lib/bots';
import { buildPgn, parseUci } from '@/lib/chess';
import { useLibraryStore } from '@/store/libraryStore';

// ─── Bot registry ─────────────────────────────────────────────────────────────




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

// ─── Clock ────────────────────────────────────────────────────────────────────

function ClockDisplay({ secs, active, unlimited }: { secs: number; active: boolean; unlimited: boolean }) {
  if (unlimited) {
    return (
      <span className="flex items-center gap-1.5 font-mono text-bone-faint">
        <Clock size={10} strokeWidth={1.5} />
        <span className="text-[13px]">&infin;</span>
      </span>
    );
  }
  const crit = active && secs <= 5;
  const warn = active && secs <= 10;
  const tone = !active ? 'text-bone-faint' : crit ? 'text-red-400 clock-crit' : warn ? 'text-amber-300 clock-warn' : 'text-bone';
  return (
    <span className={`tnum font-mono text-[19px] font-medium leading-none tracking-tight transition-colors duration-400 ease-expo ${tone}`}>
      {formatTime(secs)}
    </span>
  );
}

// ─── Status ───────────────────────────────────────────────────────────────────

function StatusLine({ phase, botName, isAiThinking, moveCount }: {
  phase: GamePhase; botName: string; isAiThinking: boolean; moveCount: number;
}) {
  const displayPhase: GamePhase = isAiThinking ? 'thinking' : phase;
  const configs: Record<GamePhase, { text: string; tone: string }> = {
    loading:   { text: 'Loading',                tone: 'bg-zinc-600' },
    playing:   { text: 'Your move',              tone: 'bg-emerald-400' },
    thinking:  { text: `${botName} is thinking`, tone: 'bg-primary' },
    check:     { text: 'Check',                  tone: 'bg-amber-300' },
    checkmate: { text: 'Checkmate',              tone: 'bg-red-500' },
    draw:      { text: 'Draw',                   tone: 'bg-zinc-500' },
    stalemate: { text: 'Stalemate',              tone: 'bg-zinc-500' },
    resigned:  { text: 'Resigned',               tone: 'bg-zinc-600' },
    timeout:   { text: 'Time out',               tone: 'bg-red-500' },
  };
  const cfg = configs[displayPhase];
  return (
    <div className="flex h-7 items-center justify-between" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={displayPhase}
          className="flex items-center gap-2"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.35, ease: EASE_EXPO }}
        >
          {displayPhase === 'thinking' ? (
            <span className="flex items-center gap-[3px]">
              {[0, 1, 2].map((i) => (
                <span key={i} className="thinking-dot inline-block h-[3px] w-[3px] bg-primary" style={{ animationDelay: `${i * 0.16}s` }} />
              ))}
            </span>
          ) : (
            <span className={`h-[5px] w-[5px] ${cfg.tone} ${displayPhase === 'playing' ? 'animate-pulse' : ''}`} />
          )}
          <span className="eyebrow !text-bone-dim">{cfg.text}</span>
        </motion.span>
      </AnimatePresence>
      <span className="eyebrow tnum">Move {Math.floor(moveCount / 2) + 1}</span>
    </div>
  );
}

// ─── Player row ───────────────────────────────────────────────────────────────

function PlayerRow({
  name, rating, color, isBot, botColor, secs, clockActive, unlimited,
}: {
  name: string; rating?: number; color: string; isBot: boolean;
  botColor?: string; secs: number; clockActive: boolean; unlimited: boolean;
}) {
  return (
    <div className="relative flex h-11 items-center gap-3">
      <span
        className="relative flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[10px] font-medium uppercase"
        style={isBot && botColor ? { color: botColor, borderColor: `${botColor}55` } : { color: 'rgb(var(--bone-dim))', borderColor: 'rgb(var(--ink-line-strong))' }}
      >
        {name[0]}
        <span
          className="absolute -bottom-[3px] -right-[3px] h-[7px] w-[7px] border border-ink"
          style={{ background: color === 'white' ? 'rgb(var(--bone))' : 'rgb(var(--zinc-900))', boxShadow: '0 0 0 1px #34342f' }}
        />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-[13px] font-medium tracking-tight text-bone">{name}</span>
        {rating !== undefined && <span className="tnum font-mono text-[10px] text-bone-faint">{rating}</span>}
      </span>
      <ClockDisplay secs={secs} active={clockActive} unlimited={unlimited} />
      <motion.span
        className="absolute -bottom-px left-0 h-px w-full origin-left bg-primary"
        initial={false}
        animate={{ scaleX: clockActive ? 1 : 0, opacity: clockActive ? 1 : 0 }}
        transition={{ duration: 0.7, ease: EASE_EXPO }}
      />
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function BotGameBoard({ gameId, initialTc = null }: { gameId: string; initialTc?: string | null }) {
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const { play, muted, toggleMute } = useSound();

  const [game,   setGame]   = useState<BotGame | null>(null);
  const [bot,    setBot]    = useState<Bot | null>(null);
  const [tc,     setTc]     = useState<TimeControl>(() => timeControlById(initialTc));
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

  const pendingBotState = useRef<{
    fen: string; moves: string[]; status: BotGame['status'];
    lastMove: [string, string] | null; phase: GamePhase;
    sound: string;
  } | null>(null);

  const [flagged, setFlagged] = useState<ClockSide | null>(null);
  const [eloDelta, setEloDelta] = useState<number | null>(null);
  const [resultOpen, setResultOpen] = useState(true);
  const [rematching, setRematching] = useState(false);
  const onTimeout = useCallback((side: ClockSide) => {
    setFlagged(side);
    setBoard((b) => ({ ...b, phase: 'timeout', status: 'resigned' }));
    play('end');
    // Losing on time is a resignation as far as the server is concerned.
    if (side === playerColorRef.current && user) {
      socketRef.current?.emit('bot:resign', { gameId, userId: user.id });
    }
  }, [play, user, gameId]);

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

  /** Who won and why, from the player's point of view. Null while the game is running. */
  const finish = useMemo<{ result: ResultKind; reason: EndReason } | null>(() => {
    if (!isOver) return null;
    const youTurn = (chess.turn() === 'w') === (playerColor === 'white');
    switch (board.phase) {
      case 'checkmate':
        return { result: youTurn ? 'loss' : 'win', reason: 'checkmate' };
      case 'resigned':
        return { result: 'loss', reason: 'resigned' };
      case 'timeout':
        return { result: flagged === playerColor ? 'loss' : 'win', reason: 'timeout' };
      case 'stalemate':
        return { result: 'draw', reason: 'stalemate' };
      default:
        return { result: 'draw', reason: 'draw' };
    }
  }, [isOver, board.phase, chess, playerColor, flagged]);
  // Same opponent and clock, colours swapped (as on chess.com).
  const rematch = useCallback(async () => {
    if (!bot || rematching) return;
    setRematching(true);
    try {
      const next = await apiClient.post<{ id: string }>('/bots/games', {
        botId: bot.id,
        playerColor: playerColor === 'white' ? 'black' : 'white',
      });
      router.push(`/play/${next.id}?tc=${encodeURIComponent(tc.id)}`);
    } catch {
      setRematching(false);
      router.push('/play');
    }
  }, [bot, rematching, playerColor, tc.id, router]);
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
      setBot(BOT_BY_ID[g.botId] ?? null);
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

    socket.on('bot:gameover', (d: { eloDelta?: number | null }) => {
      clock.stop();
      turnMachine.reset();
      setEloDelta(typeof d?.eloDelta === 'number' ? d.eloDelta : null);
    });
    socket.on('bot:error', (data: { message: string }) => {
      setError(data.message);
      setBoard((b) => ({ ...b, phase: b.status === 'active' ? 'playing' : b.phase }));
      turnMachine.reset();
    });

    return () => { socket.disconnect(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);


  // ── Archive finished games locally (feeds the training modes) ───────────────
  const addToLibrary = useLibraryStore((st) => st.add);
  const archived = useRef(false);
  useEffect(() => {
    if (!isOver || archived.current || board.moves.length < 2 || !bot) return;
    archived.current = true;
    const loserIsPlayer =
      board.phase === 'resigned' || board.phase === 'timeout'
        ? true
        : board.phase === 'checkmate'
          ? chess.turn() === (playerColor === 'white' ? 'w' : 'b')
          : null;
    const playerWhite = playerColor === 'white';
    const result =
      loserIsPlayer === null ? '1/2-1/2' : loserIsPlayer === playerWhite ? '0-1' : '1-0';
    const you = user?.username ?? 'You';
    const white = playerWhite ? you : bot.name;
    const black = playerWhite ? bot.name : you;
    addToLibrary({
      id: `bot_${gameId}`,
      remoteId: gameId,
      pgn: buildPgn(board.moves, { White: white, Black: black, Result: result, Event: `DeepChess vs ${bot.name}` }),
      white,
      black,
      result,
      playerColor,
      source: 'bot',
      opening: null,
    });
  }, [isOver, board.moves, board.phase, bot, chess, playerColor, user, gameId, addToLibrary]);

  // ── Player move ─────────────────────────────────────────────────────────────
  const onMove = useCallback((move: string) => {
    if (!user || !canInteract) return;
    setError('');

    const c = new Chess(board.fen);
    let result: ReturnType<Chess['move']>;
    try {
      result = c.move(parseUci(move));
    } catch {
      return;
    }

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

  const [stageRef, boardSize] = useBoardSize<HTMLElement>({ reservedX: 64, reservedY: 44 * 2 + 28 + 4 + 48 });

  return (
    <div className="flex h-screen flex-1 overflow-hidden">
      {/* ── Left: moves ── */}
      <aside className="flex w-44 shrink-0 flex-col border-r border-ink-line">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-ink-line px-3">
          <button
            onClick={() => router.push('/play')}
            aria-label="Back to bots"
            className="text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
          >
            <ChevronLeft size={14} strokeWidth={1.5} />
          </button>
          <span className="eyebrow flex-1">Moves</span>
          <span className="tnum font-mono text-[10px] text-bone-faint">{board.moves.length}</span>
        </div>
        <GameMoveList
          moves={board.moves}
          currentIndex={replayIdx ?? board.moves.length - 1}
          onClickMove={(i) => setReplayIdx(i === board.moves.length - 1 ? null : i)}
        />
        <AnimatePresence>
          {replayIdx !== null && (
            <motion.div
              className="shrink-0 border-t border-ink-line p-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.4, ease: EASE_EXPO }}
            >
              <button onClick={() => setReplayIdx(null)} className="btn h-7 w-full text-[10px]">
                &larr; Back to live
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      {/* ── Center: board ── */}
      <main ref={stageRef} className="flex min-w-0 flex-1 items-center justify-center overflow-hidden px-8 py-6">
        <div className="flex flex-col" style={{ width: boardSize }}>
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
          <StatusLine
            phase={board.phase}
            botName={bot?.name ?? 'AI'}
            isAiThinking={turnMachine.isAiThinking}
            moveCount={board.moves.length}
          />
          <div className="relative" ref={boardRef} style={{ width: boardSize, height: boardSize }}>
            <Board
              fen={displayFen}
              orientation={playerColor}
              lastMove={replayIdx === null ? board.lastMove : null}
              isInteractive={canInteract && replayIdx === null}
              inCheck={inCheck && replayIdx === null}
              kingSquare={kingSquare}
              onMove={onMove}
              onDragStart={handleDragStart}
              boardSize={boardSize}
              promotionPicker
            />
            <AnimatePresence>
              {replayIdx !== null && (
                <motion.div
                  className="pointer-events-none absolute inset-0 bg-ink/20"
                  style={{ zIndex: 30 }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE_EXPO }}
                />
              )}
            </AnimatePresence>
            {isOver && bot && finish && (
              resultOpen ? (
                <GameResultCard
                  result={finish.result}
                  reason={finish.reason}
                  you={{ name: user?.username ?? 'You', color: playerColor }}
                  opponent={{ name: bot.name, color: playerColor === 'white' ? 'black' : 'white', rating: bot.rating, accent: bot.color }}
                  moves={Math.ceil(board.moves.length / 2)}
                  eloDelta={eloDelta}
                  onReview={board.moves.length >= 2 ? () => router.push(`/analysis?game=bot_${gameId}`) : undefined}
                  onRematch={() => void rematch()}
                  onNewGame={() => router.push('/play')}
                  onClose={() => setResultOpen(false)}
                />
              ) : (
                <ResultPill result={finish.result} reason={finish.reason} opponent={bot.name} onOpen={() => setResultOpen(true)} />
              )
            )}
          </div>
          <div className="mt-1">
            <PlayerRow
              name="You"
              color={playerColor}
              isBot={false}
              secs={playerSecs}
              clockActive={playerClockActive}
              unlimited={clock.unlimited}
            />
          </div>
        </div>
      </main>

      {/* ── Right: controls ── */}
      <aside className="flex w-52 shrink-0 flex-col border-l border-ink-line">
        {bot && (
          <div className="flex flex-col gap-3 border-b border-ink-line p-4">
            <div>
              <span className="eyebrow">Opponent</span>
              <p className="display mt-2 text-[22px] text-bone">{bot.name}</p>
              <p className="mt-1 text-[10.5px] capitalize text-bone-faint">
                {bot.style} <span className="mx-1 text-ink-line-strong">/</span>
                <span className="tnum font-mono">{bot.rating}</span>
              </p>
            </div>
            <div className="h-px w-full bg-ink-line">
              <motion.div
                className="h-px origin-left"
                style={{ background: bot.color }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: bot.rating / 3200 }}
                transition={{ duration: 1.2, ease: EASE_EXPO }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5 border-b border-ink-line p-4">
          <button
            onClick={() => setShowTcPicker((v) => !v)}
            aria-expanded={showTcPicker}
            disabled={board.moves.length > 0}
            title={board.moves.length > 0 ? 'Time control is fixed once the game starts' : undefined}
            className="flex items-center justify-between text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
          >
            <span className="eyebrow">Time control</span>
            <span className="tnum font-mono text-[11px] text-bone-dim">{tc.label}</span>
          </button>
          <AnimatePresence initial={false}>
            {showTcPicker && (
              <motion.div
                className="overflow-hidden"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.5, ease: EASE_EXPO }}
              >
                <div className="mt-1.5 flex flex-col border border-ink-line">
                  {TIME_CONTROLS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => { setTc(t); clock.reset(t); setShowTcPicker(false); router.replace(`/play/${gameId}?tc=${encodeURIComponent(t.id)}`, { scroll: false }); }}
                      className={`border-l px-2.5 py-1.5 text-left font-mono text-[10.5px] transition-colors duration-400 ease-expo ${
                        tc.id === t.id
                          ? 'border-l-primary bg-surface-hover text-bone'
                          : 'border-l-transparent text-bone-faint hover:bg-surface-hover hover:text-bone'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex flex-col gap-2 border-b border-ink-line p-4">
          <span className="eyebrow">Engine</span>
          <div className="flex items-center gap-2">
            <span
              className={`h-[5px] w-[5px] ${
                turnMachine.isPlayerInteractive ? 'animate-pulse bg-emerald-400'
                : turnMachine.isAiThinking ? 'animate-pulse bg-primary'
                : 'bg-zinc-700'
              }`}
            />
            <span className="text-[11px] capitalize text-bone-dim">{turnMachine.state.toLowerCase().replace('_', ' ')}</span>
          </div>
          {error && <p role="alert" className="text-[10.5px] text-red-400">{error}</p>}
        </div>

        <div className="flex flex-col gap-1.5 p-4">
          <button onClick={resign} disabled={isOver} className="btn hover:!border-red-900 hover:!text-red-400">
            <Flag size={11} strokeWidth={1.5} /> Resign
          </button>
          <button onClick={() => router.push('/play')} className="btn">
            <RotateCcw size={11} strokeWidth={1.5} /> New game
          </button>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-ink-line p-4">
          <span className="eyebrow">As {playerColor}</span>
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="text-bone-faint transition-colors duration-400 ease-expo hover:text-bone"
          >
            {muted ? <VolumeX size={13} strokeWidth={1.5} /> : <Volume2 size={13} strokeWidth={1.5} />}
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
