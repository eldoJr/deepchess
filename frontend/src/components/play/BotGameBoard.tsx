'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Chess } from 'chess.js';
import { io, Socket } from 'socket.io-client';
import { Flag, RotateCcw, ChevronLeft } from 'lucide-react';
import { LiveBoard } from './LiveBoard';
import { GameMoveList } from './GameMoveList';
import { apiClient } from '@/lib/api/client';
import type { BotGame, Bot } from '@/types';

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

interface GameState {
  fen: string;
  moves: string[];
  status: BotGame['status'];
  lastMove: [string, string] | null;
  botThinking: boolean;
}

export function BotGameBoard({ gameId }: { gameId: string }) {
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const chessRef = useRef(new Chess());

  const [game, setGame] = useState<BotGame | null>(null);
  const [bot, setBot] = useState<Bot | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    moves: [],
    status: 'active',
    lastMove: null,
    botThinking: false,
  });
  const [result, setResult] = useState<{ status: string; pgn: string } | null>(null);
  const [error, setError] = useState('');

  // Load game + connect socket
  useEffect(() => {
    apiClient.get<BotGame>(`/bots/games/${gameId}`).then((g) => {
      setGame(g);
      setBot(BOTS[g.botId] ?? null);
      chessRef.current.load(g.fen);
      setGameState((s) => ({ ...s, fen: g.fen, moves: g.moves, status: g.status }));
    }).catch(() => router.push('/play'));

    const socket = io(process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000', {
      withCredentials: true,
    });
    socketRef.current = socket;
    socket.emit('bot:join', gameId);

    socket.on('bot:state', (data: { fen: string; moves: string[]; status: BotGame['status']; botMove?: string; lastMove: string[] }) => {
      chessRef.current.load(data.fen);
      setGameState({
        fen: data.fen,
        moves: data.moves,
        status: data.status,
        lastMove: data.lastMove?.length === 2 ? [data.lastMove[0], data.lastMove[1]] : null,
        botThinking: false,
      });
    });

    socket.on('bot:gameover', (data: { status: string; pgn: string }) => {
      setResult(data);
      setGameState((s) => ({ ...s, botThinking: false }));
    });

    socket.on('bot:error', (data: { message: string }) => {
      setError(data.message);
      setGameState((s) => ({ ...s, botThinking: false }));
    });

    return () => { socket.disconnect(); };
  }, [gameId, router]);

  const onMove = useCallback((move: string) => {
    if (!game || gameState.status !== 'active' || gameState.botThinking) return;
    setError('');
    setGameState((s) => ({ ...s, botThinking: true }));
    socketRef.current?.emit('bot:move', { gameId, userId: game.userId, move });
  }, [game, gameId, gameState.status, gameState.botThinking]);

  const resign = useCallback(() => {
    if (!game) return;
    socketRef.current?.emit('bot:resign', { gameId, userId: game.userId });
  }, [game, gameId]);

  const playerColor = game?.playerColor ?? 'white';
  const isPlayerTurn = gameState.status === 'active' && !gameState.botThinking &&
    ((chessRef.current.turn() === 'w') === (playerColor === 'white'));

  return (
    <div className="flex-1 flex overflow-hidden" style={{ height: '100vh' }}>

      {/* Left — move list */}
      <aside className="w-52 border-r border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0">
        <div className="px-4 h-10 flex items-center gap-2 border-b border-[#1f1f1f]">
          <button onClick={() => router.push('/play')} className="text-zinc-600 hover:text-zinc-300 transition-colors">
            <ChevronLeft size={14} strokeWidth={1.75} />
          </button>
          <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-500">Moves</span>
        </div>
        <GameMoveList moves={gameState.moves} />
      </aside>

      {/* Center — board */}
      <main className="flex-1 flex items-center justify-center bg-[#0a0a0a] p-6 overflow-hidden">
        <div className="flex flex-col gap-0">
          {/* Opponent (bot) */}
          <div className="h-10 flex items-center gap-3 px-3 bg-[#111] border border-[#1f1f1f] border-b-0">
            {bot && (
              <>
                <div className="w-5 h-5 flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ background: `${bot.color}20`, color: bot.color, border: `1px solid ${bot.color}30` }}>
                  {bot.name[0]}
                </div>
                <span className="text-xs font-medium text-zinc-300">{bot.name}</span>
                <span className="font-mono text-[10px]" style={{ color: bot.color }}>{bot.rating}</span>
                {gameState.botThinking && (
                  <div className="ml-auto flex items-center gap-1">
                    {[0,1,2].map((i) => (
                      <span key={i} className="w-1 h-1 bg-zinc-500 animate-bounce" style={{ animationDelay: `${i*150}ms` }} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <LiveBoard
            fen={gameState.fen}
            playerColor={playerColor}
            lastMove={gameState.lastMove}
            isInteractive={isPlayerTurn}
            onMove={onMove}
          />

          {/* Player */}
          <div className="h-10 flex items-center gap-3 px-3 bg-[#111] border border-[#1f1f1f] border-t-0">
            <div className="w-5 h-5 flex items-center justify-center text-xs shrink-0 bg-zinc-800 border border-zinc-600">
              {playerColor === 'white' ? '♔' : '♚'}
            </div>
            <span className="text-xs font-medium text-zinc-300">You</span>
            <span className="font-mono text-[10px] text-zinc-500">
              {isPlayerTurn ? <span className="text-[#e8400c]">Your turn</span> : 'Waiting…'}
            </span>
          </div>
        </div>
      </main>

      {/* Right — controls + status */}
      <aside className="w-64 border-l border-[#1f1f1f] flex flex-col bg-[#0d0d0d] shrink-0">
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
                <p className="text-[10px] text-zinc-600 capitalize">{bot.style} · {bot.rating} ELO</p>
              </div>
            </div>
            <div className="w-full h-0.5 bg-[#1f1f1f]">
              <div className="h-full" style={{ width: `${(bot.rating / 3200) * 100}%`, background: bot.color }} />
            </div>
          </div>
        )}

        {/* Game status */}
        <div className="p-4 border-b border-[#1f1f1f] flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-widest text-zinc-600">Status</span>
          <div className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 ${gameState.status === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-600'}`} />
            <span className="text-xs text-zinc-300 capitalize">{gameState.status}</span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-600">
            <span>Moves played</span>
            <span className="font-mono text-zinc-400">{gameState.moves.length}</span>
          </div>
          {error && <p className="text-[10px] text-red-400">{error}</p>}
        </div>

        {/* Actions */}
        <div className="p-4 flex flex-col gap-2">
          <button
            onClick={resign}
            disabled={gameState.status !== 'active'}
            className="h-9 flex items-center justify-center gap-2 border border-[#1f1f1f] hover:border-red-800 text-zinc-500 hover:text-red-400 text-xs font-medium transition-all disabled:opacity-30"
          >
            <Flag size={13} strokeWidth={1.75} /> Resign
          </button>
          <button
            onClick={() => router.push('/play')}
            className="h-9 flex items-center justify-center gap-2 border border-[#1f1f1f] hover:border-zinc-600 text-zinc-500 hover:text-zinc-200 text-xs font-medium transition-all"
          >
            <RotateCcw size={13} strokeWidth={1.75} /> New Game
          </button>
        </div>

        <div className="mt-auto p-4 border-t border-[#1f1f1f]">
          <p className="text-[9px] text-zinc-700 uppercase tracking-widest">Playing as {playerColor}</p>
        </div>
      </aside>

      {/* Game over overlay */}
      {result && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-[#0d0d0d] border border-[#1f1f1f] w-80 flex flex-col">
            <div className="px-6 py-5 border-b border-[#1f1f1f]">
              <div className="flex items-center gap-2 mb-1">
                <span className="w-1 h-3 bg-[#e8400c]" />
                <span className="text-[10px] uppercase tracking-widest text-zinc-500">Game Over</span>
              </div>
              <h2 className="text-xl font-bold text-zinc-100 capitalize">
                {result.status === 'checkmate' ? 'Checkmate!' :
                 result.status === 'draw'      ? 'Draw!'      :
                 result.status === 'resigned'  ? 'Resigned'   : result.status}
              </h2>
            </div>
            <div className="px-6 py-4 flex flex-col gap-3">
              <button
                onClick={() => router.push('/play')}
                className="h-10 bg-[#e8400c] hover:bg-[#ff4d1a] text-white text-sm font-semibold transition-colors"
              >
                Play Again
              </button>
              <button
                onClick={() => router.push('/analysis')}
                className="h-10 border border-[#1f1f1f] hover:border-zinc-600 text-zinc-400 text-sm transition-colors"
              >
                Analyze Game
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
