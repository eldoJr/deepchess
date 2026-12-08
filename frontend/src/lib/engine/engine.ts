import type { Score } from '@/lib/chess';

export interface EngineLine extends Score {
  /** 1-based MultiPV rank. */
  rank: number;
  depth: number;
  /** Principal variation in UCI. */
  pv: string[];
  /** Search speed in nodes per second, when the engine reports it. */
  nps?: number;
}

/** `max` = strongest build this browser can run (Stockfish 17.1 NNUE, multi-threaded when possible).
 *  `fast` = small build that starts quickly; good for playing at a reduced Skill Level. */
export type EngineVariant = 'max' | 'fast';

export interface EngineOptions {
  variant?: EngineVariant;
}

export interface EngineInfo {
  name: string;
  /** Full NNUE network (~75 MB) or the lite one (~7 MB). */
  flavor: 'full' | 'lite';
  threads: number;
  hashMb: number;
}

interface Manifest {
  version: string;
  full: string | null;
  fullSingle: string | null;
  lite: string | null;
  liteSingle: string | null;
}

interface Candidate {
  file: string;
  flavor: 'full' | 'lite';
  threads: number;
  hashMb: number;
}

const BOOT_TIMEOUT_MS = 120_000;

function isMobile(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return /Android|iPhone|iPad|iPod/i.test(nav.userAgent) || (nav.deviceMemory ?? 8) < 4;
}

/** Engine builds to try, strongest first. Multi-threaded builds need cross-origin isolation (SharedArrayBuffer). */
function candidatesFor(m: Manifest, variant: EngineVariant): Candidate[] {
  const isolated = typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated === true;
  const cores = navigator.hardwareConcurrency || 2;
  const threads = Math.max(1, Math.min(Math.floor(cores * 0.75), 8));
  const mobile = isMobile();
  const out: Candidate[] = [];
  const add = (file: string | null, flavor: 'full' | 'lite', t: number, hashMb: number) => {
    if (file) out.push({ file, flavor, threads: t, hashMb });
  };
  if (variant === 'max') {
    if (isolated && !mobile) add(m.full, 'full', threads, 128);
    if (!mobile) add(m.fullSingle, 'full', 1, 64);
    if (isolated) add(m.lite, 'lite', Math.min(threads, 4), 64);
  }
  add(m.liteSingle, 'lite', 1, 32);
  return out;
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
  private worker: Worker | null = null;
  private readyPromise: Promise<void>;
  private queue: Job[] = [];
  private current: Job | null = null;
  private lines = new Map<number, EngineLine>();
  private maxDepth = 0;
  private whiteToMove = true;
  private skill = 20;
  private multipv = 1;
  private destroyed = false;
  /** Which Stockfish build is running. Null until `ready` resolves. */
  info: EngineInfo | null = null;

  constructor(opts: EngineOptions = {}) {
    this.readyPromise = this.boot(opts.variant ?? 'max');
  }

  private async boot(variant: EngineVariant): Promise<void> {
    const res = await fetch('/engine/manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('Stockfish files are missing. Run `npm run engine:copy` in the frontend folder.');
    const manifest = (await res.json()) as Manifest;
    let lastError: unknown = new Error('No Stockfish build available');
    for (const c of candidatesFor(manifest, variant)) {
      if (this.destroyed) return;
      try {
        await this.start(c, manifest.version);
        return;
      } catch (e) {
        lastError = e;
        this.worker?.terminate();
        this.worker = null;
      }
    }
    throw lastError;
  }

  /** Starts one build and resolves once it answers `readyok` with threads/hash applied. */
  private start(c: Candidate, version: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const worker = new Worker(`/engine/${c.file}`);
      this.worker = worker;
      const fail = (why: string) => {
        clearTimeout(timer);
        worker.removeEventListener('message', onBoot);
        reject(new Error(why));
      };
      const timer = setTimeout(() => fail(`Stockfish (${c.file}) did not start in time`), BOOT_TIMEOUT_MS);
      const onBoot = (e: MessageEvent<string>) => {
        if (e.data === 'uciok') {
          if (c.threads > 1) worker.postMessage(`setoption name Threads value ${c.threads}`);
          worker.postMessage(`setoption name Hash value ${c.hashMb}`);
          worker.postMessage('isready');
        } else if (e.data === 'readyok') {
          clearTimeout(timer);
          worker.removeEventListener('message', onBoot);
          worker.addEventListener('message', this.onMessage);
          this.info = { name: `Stockfish ${version.replace(/\.0$/, '')}`, flavor: c.flavor, threads: c.threads, hashMb: c.hashMb };
          resolve();
        }
      };
      worker.addEventListener('message', onBoot);
      worker.addEventListener('error', (ev) => fail(ev.message || 'Stockfish worker crashed'));
      worker.postMessage('uci');
    });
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
    if (this.current) this.worker?.postMessage('stop');
  }

  /** Clears the engine's hash between unrelated games. */
  newGame(): void {
    this.stop();
    this.worker?.postMessage('ucinewgame');
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this.current?.reject(new EngineAbortError());
    this.current = null;
    this.worker?.postMessage('quit');
    this.worker?.terminate();
  }

  private async pump(): Promise<void> {
    if (this.current || this.destroyed) return;
    try {
      await this.readyPromise;
    } catch {
      this.queue.splice(0).forEach((j) => j.reject(new Error('Stockfish failed to start')));
      return;
    }
    const worker = this.worker;
    if (!worker || this.current || this.destroyed) return;
    const job = this.queue.shift();
    if (!job) return;
    this.current = job;
    this.lines.clear();
    this.maxDepth = 0;
    this.whiteToMove = job.fen.split(' ')[1] !== 'b';

    const skill = Math.max(0, Math.min(20, Math.round(job.opts.skill ?? 20)));
    if (skill !== this.skill) {
      worker.postMessage(`setoption name Skill Level value ${skill}`);
      this.skill = skill;
    }
    const multipv = Math.max(1, Math.min(5, job.opts.multipv ?? 1));
    if (multipv !== this.multipv) {
      worker.postMessage(`setoption name MultiPV value ${multipv}`);
      this.multipv = multipv;
    }
    worker.postMessage(`position fen ${job.fen}`);
    const limits: string[] = [];
    if (job.opts.movetime) limits.push(`movetime ${Math.round(job.opts.movetime)}`);
    if (job.opts.depth || !job.opts.movetime) limits.push(`depth ${job.opts.depth ?? 16}`);
    worker.postMessage(`go ${limits.join(' ')}`);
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
      const nps = Number(/ nps (\d+)/.exec(msg)?.[1] ?? 0) || undefined;
      const pv = (/ pv (.+)$/.exec(msg)?.[1] ?? '').trim().split(/\s+/).filter(Boolean);
      if (msg.includes(' lowerbound') || msg.includes(' upperbound')) return;
      const sign = this.whiteToMove ? 1 : -1;
      const line: EngineLine = {
        rank,
        depth,
        pv,
        nps,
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
