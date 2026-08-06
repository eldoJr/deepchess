'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const SAMPLE_PGN = `[Event "World Chess Championship"]
[Site "Reykjavik"]
[Date "1972.07.23"]
[White "Fischer, Robert J."]
[Black "Spassky, Boris V."]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6
8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 1-0`;

export default function ImportPage() {
  const [pgn, setPgn] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  function handleImport() {
    if (!pgn.trim()) { setError('Please paste a PGN first.'); return; }
    setError('');
    // TODO: call API
    router.push('/analysis');
  }

  return (
    <div className="flex-1 flex flex-col">
      <div className="border-b border-surface-border">
        <div className="max-w-3xl mx-auto px-6 py-8">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-1 h-3 bg-primary" />
            <span className="text-[10px] font-medium tracking-widest uppercase text-zinc-500">Import</span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-100 tracking-tight">Import PGN</h1>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10 w-full flex flex-col gap-6">
        {/* Drop zone */}
        <div className="border-2 border-dashed border-surface-border hover:border-zinc-600 transition-colors p-8 flex flex-col items-center gap-3 cursor-pointer group">
          <span className="text-3xl text-zinc-700 group-hover:text-zinc-500 transition-colors">▣</span>
          <p className="text-sm text-zinc-500">Drop a <span className="text-zinc-300">.pgn</span> file here, or paste below</p>
        </div>

        {/* Textarea */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-[10px] uppercase tracking-widest text-zinc-500">PGN Text</label>
            <button
              onClick={() => setPgn(SAMPLE_PGN)}
              className="text-[10px] text-primary hover:text-primary-hover transition-colors"
            >
              Load sample game
            </button>
          </div>
          <textarea
            value={pgn}
            onChange={(e) => { setPgn(e.target.value); setError(''); }}
            placeholder="[Event &quot;...&quot;]&#10;[White &quot;...&quot;]&#10;[Black &quot;...&quot;]&#10;&#10;1. e4 e5 2. Nf3..."
            rows={12}
            className="w-full bg-surface border border-surface-border focus:border-zinc-600 outline-none px-4 py-3 text-xs font-mono text-zinc-300 placeholder-zinc-700 resize-none transition-colors"
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        {/* Options */}
        <div className="border border-surface-border p-4 flex flex-col gap-3">
          <span className="text-[10px] uppercase tracking-widest text-zinc-500">Analysis Options</span>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" defaultChecked className="accent-primary" />
              <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">Auto-analyze with Stockfish</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" defaultChecked className="accent-primary" />
              <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">Generate AI commentary</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" className="accent-primary" />
              <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">Detect opening variations</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" defaultChecked className="accent-primary" />
              <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">Save to game library</span>
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleImport}
            className="h-10 px-8 bg-primary hover:bg-primary-hover text-white text-sm font-semibold tracking-wide transition-colors"
          >
            Import & Analyze
          </button>
          <button
            onClick={() => setPgn('')}
            className="h-10 px-6 border border-surface-border hover:border-zinc-600 text-zinc-400 text-sm transition-colors"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
