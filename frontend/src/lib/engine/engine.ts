import type { Score } from '@/lib/chess';

export interface EngineLine extends Score {
  /** 1-based MultiPV rank. */
  rank: number;
  depth: number;
  /** Principal variation in UCI. */
  pv: string[];
}

export interface SearchOptions {
  /** Stop at this depth. Default 16 when no movetime is given. */
  depth?: number;
  /** Stop after this many milliseconds. */
  movetime?: number;
  /** Number of principal variations. Default 1. */
  multipv?: number;
  /** Stockfish "Skill Level" 0..20 (20 = full strength). Default 20. */
  skill?: number;
  /** Called with the current best lines as depth increases (throttled by the engine). */
  onUpdate?: (lines: EngineLine[]) => void;
}

export interface SearchResult {
  fen: string;
  bestMove: string | null;
  lines: EngineLine[];
  depth: number;
  /** Score of the best line, White's point of view. */
  score: Score;
}

export class EngineAbortError extends Error {
  constructor() {
    super('Engine search aborted');
    this.name = 'EngineAbortError';
  }
}

interface Job {
  fen: string;
  opts: SearchOptions;
  resolve: (r: SearchResult) => void;
  reject: (e: Error) => void;
}

/**
 * Promise-based wrapper around the Stockfish web worker.
 *
 * - Searches are queued and run one at a time.
 * - `stop()` ends the running search (it resolves with its partial result)
 *   and rejects everything queued with EngineAbortError.
 * - All scores are normalised to White's point of view.
 */
export class Engine {
  private worker: Worker;
  private readyPromise: Promise<void>;
  private queue: Job[] = [];
  private current: Job | null = null;
  private lines = new Map<number, EngineLine>();
  private maxDepth = 0;
  private whiteToMove = true;
  private skill = 20;
  private multipv = 1;
  private destroyed = false;

  /**
   * The stockfish.js build reads its .wasm location from the URL hash; without
   * it the worker requests `stockfish-nnue-16-single.wasm`, which we don't ship.
   */
  constructor(url = `/stockfish.js#${encodeURIComponent('/stockfish.wasm')}`) {
    this.worker = new Worker(url);
    this.readyPromise = new Promise<void>((resolve) => {
      const onBoot = (e: MessageEvent<string>) => {
        if (e.data === 'uciok') this.worker.postMessage('isready');
        else if (e.data === 'readyok') {
          this.worker.removeEventListener('message', onBoot);
          this.worker.addEventListener('message', this.onMessage);
          resolve();
        }
      };
      this.worker.addEventListener('message', onBoot);
    });
    this.worker.postMessage('uci');
  }

  get ready(): Promise<void> {
    return this.readyPromise;
  }

  search(fen: string, opts: SearchOptions = {}): Promise<SearchResult> {
    if (this.destroyed) return Promise.reject(new EngineAbortError());
    return new Promise<SearchResult>((resolve, reject) => {
      this.queue.push({ fen, opts, resolve, reject });
      void this.pump();
    });
  }

  /** Stops the running search and drops queued ones. */
  stop(): void {
    const dropped = this.queue.splice(0);
    dropped.forEach((j) => j.reject(new EngineAbortError()));
    if (this.current) this.worker.postMessage('stop');
  }

  /** Clears the engine's hash between unrelated games. */
  newGame(): void {
    this.stop();
    this.worker.postMessage('ucinewgame');
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this.current?.reject(new EngineAbortError());
    this.current = null;
    this.worker.postMessage('quit');
    this.worker.terminate();
  }

  private async pump(): Promise<void> {
    if (this.current || this.destroyed) return;
    await this.readyPromise;
    if (this.current || this.destroyed) return;
    const job = this.queue.shift();
    if (!job) return;
    this.current = job;
    this.lines.clear();
    this.maxDepth = 0;
    this.whiteToMove = job.fen.split(' ')[1] !== 'b';

    const skill = Math.max(0, Math.min(20, Math.round(job.opts.skill ?? 20)));
    if (skill !== this.skill) {
      this.worker.postMessage(`setoption name Skill Level value ${skill}`);
      this.skill = skill;
    }
    const multipv = Math.max(1, Math.min(5, job.opts.multipv ?? 1));
    if (multipv !== this.multipv) {
      this.worker.postMessage(`setoption name MultiPV value ${multipv}`);
      this.multipv = multipv;
    }
    this.worker.postMessage(`position fen ${job.fen}`);
    const limits: string[] = [];
    if (job.opts.movetime) limits.push(`movetime ${Math.round(job.opts.movetime)}`);
    if (job.opts.depth || !job.opts.movetime) limits.push(`depth ${job.opts.depth ?? 16}`);
    this.worker.postMessage(`go ${limits.join(' ')}`);
  }

  private sortedLines(): EngineLine[] {
    return [...this.lines.values()].sort((a, b) => a.rank - b.rank);
  }

  private onMessage = (e: MessageEvent<string>): void => {
    const msg = e.data;
    const job = this.current;
    if (!job || typeof msg !== 'string') return;

    if (msg.startsWith('info') && msg.includes(' pv ')) {
      const depth = Number(/ depth (\d+)/.exec(msg)?.[1] ?? 0);
      const rank = Number(/ multipv (\d+)/.exec(msg)?.[1] ?? 1);
      const cpRaw = / score cp (-?\d+)/.exec(msg)?.[1];
      const mateRaw = / score mate (-?\d+)/.exec(msg)?.[1];
      const pv = (/ pv (.+)$/.exec(msg)?.[1] ?? '').trim().split(/\s+/).filter(Boolean);
      if (msg.includes(' lowerbound') || msg.includes(' upperbound')) return;
      const sign = this.whiteToMove ? 1 : -1;
      const line: EngineLine = {
        rank,
        depth,
        pv,
        cp: cpRaw !== undefined ? sign * Number(cpRaw) : null,
        mate: mateRaw !== undefined ? sign * Number(mateRaw) : null,
      };
      this.lines.set(rank, line);
      if (rank === 1) this.maxDepth = Math.max(this.maxDepth, depth);
      if (rank === this.multipv || this.lines.size >= this.multipv) job.opts.onUpdate?.(this.sortedLines());
      return;
    }

    if (msg.startsWith('bestmove')) {
      const token = msg.split(' ')[1];
      const bestMove = token && token !== '(none)' ? token : null;
      const lines = this.sortedLines();
      const top = lines[0];
      this.current = null;
      job.resolve({
        fen: job.fen,
        bestMove,
        lines,
        depth: this.maxDepth,
        score: top ? { cp: top.cp, mate: top.mate } : { cp: 0, mate: null },
      });
      void this.pump();
    }
  };
}
