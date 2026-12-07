'use client';
import { useCallback, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FileUp, Sparkles } from 'lucide-react';
import { Button, Page, PageHeader, Reveal, Segmented, Tag, Textarea, Field } from '@/components/ui';
import { parsePgn, type Color } from '@/lib/chess';
import { apiClient } from '@/lib/api/client';
import { EASE_EXPO } from '@/lib/motion';
import { useLibraryStore, type GameResult, type LibraryGame } from '@/store/libraryStore';

type Side = 'white' | 'black' | 'none';

const SIDES = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
  { value: 'none', label: 'Neither' },
] as const;

const SAMPLE = `[Event "Paris Opera House"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke of Brunswick and Count Isouard"]
[Result "1-0"]
[Opening "Philidor Defence"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const MAX_FILE_BYTES = 5_000_000;

interface Entry {
  raw: string;
  white: string;
  black: string;
  result: GameResult;
  opening: string | null;
  plies: number;
  error: string | null;
}

interface Imported {
  id: string;
  white: string;
  black: string;
}

function splitGames(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const chunks = trimmed.split(/^(?=\[Event\s)/m).map((c) => c.trim()).filter(Boolean);
  return chunks.length > 0 ? chunks : [trimmed];
}

function toResult(value: string | undefined): GameResult {
  return value === '1-0' || value === '0-1' || value === '1/2-1/2' ? value : '*';
}

function toEntry(raw: string, index: number): Entry {
  const parsed = parsePgn(raw);
  if (!parsed || parsed.plies.length === 0) {
    return { raw, white: '?', black: '?', result: '*', opening: null, plies: 0, error: `Game ${index + 1} has no readable moves. Check the move text for typos.` };
  }
  const h = parsed.headers;
  return {
    raw,
    white: h.White ?? 'White',
    black: h.Black ?? 'Black',
    result: toResult(h.Result),
    opening: h.Opening ?? null,
    plies: parsed.plies.length,
    error: null,
  };
}

interface RemoteImport {
  id?: string;
}

export default function ImportPage() {
  const router = useRouter();
  const addGame = useLibraryStore((s) => s.add);
  const [text, setText] = useState('');
  const [side, setSide] = useState<Side>('none');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [imported, setImported] = useState<Imported[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const entries = useMemo(() => splitGames(text).map(toEntry), [text]);
  const valid = entries.filter((e) => e.error === null);

  const readFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files);
    setFileError(null);
    if (list.some((f) => f.size > MAX_FILE_BYTES)) {
      setFileError('That file is larger than 5 MB. Split it into smaller PGN files.');
      return;
    }
    try {
      const contents = await Promise.all(list.map((f) => f.text()));
      setText((prev) => [prev.trim(), ...contents.map((c) => c.trim())].filter(Boolean).join('\n\n'));
    } catch {
      setFileError('The file could not be read.');
    }
  }, []);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 0) void readFiles(e.dataTransfer.files);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) void readFiles(e.target.files);
    e.target.value = '';
  };

  const submit = async () => {
    if (valid.length === 0 || busy) return;
    setBusy(true);
    const playerColor: Color | null = side === 'none' ? null : side;
    const saved: LibraryGame[] = valid.map((e) =>
      addGame({ pgn: e.raw, white: e.white, black: e.black, result: e.result, playerColor, source: 'import', opening: e.opening }),
    );
    const remote = await Promise.allSettled(saved.map((g) => apiClient.post<RemoteImport>('/games/import', { pgn: g.pgn })));
    remote.forEach((r, i) => {
      if (r.status === 'fulfilled' && typeof r.value.id === 'string') addGame({ ...saved[i], remoteId: r.value.id });
    });
    setBusy(false);
    if (saved.length === 1) {
      router.push(`/analysis?game=${encodeURIComponent(saved[0].id)}`);
      return;
    }
    setImported(saved.map((g) => ({ id: g.id, white: g.white, black: g.black })));
  };

  if (imported) {
    return (
      <Page width="narrow">
        <PageHeader eyebrow="Import — Done" title="Imported" accent={`${imported.length} games.`} description="They are saved on this device. Open any of them in the analysis board." />
        <ul>
          {imported.map((g, i) => (
            <motion.li key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE_EXPO, delay: 0.1 + i * 0.04 }}>
              <Link href={`/analysis?game=${encodeURIComponent(g.id)}`} className="group flex items-baseline gap-5 border-t border-ink-line py-4 transition-colors duration-400 ease-expo hover:bg-surface-hover">
                <span className="tnum w-6 font-mono text-[12px] text-bone-faint">{String(i + 1).padStart(2, '0')}</span>
                <span className="display text-[20px] text-bone">
                  {g.white} <span className="display-serif text-bone-dim">vs</span> {g.black}
                </span>
              </Link>
            </motion.li>
          ))}
          <li className="border-t border-ink-line" aria-hidden="true" />
        </ul>
        <div className="mt-8 flex gap-2">
          <Button onClick={() => { setImported(null); setText(''); }}>Import more</Button>
          <Button variant="primary" onClick={() => router.push('/dashboard')}>Open my games</Button>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Tools — Import"
        title="Bring in a"
        accent="game."
        description="Paste a PGN or drop a .pgn file. One file can hold many games. Everything is saved on this device first."
      />
      <div className="grid items-start gap-16 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Reveal index={3}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`relative border border-dashed p-px transition-colors duration-400 ease-expo ${dragging ? 'border-primary bg-primary/5' : 'border-ink-line-strong'}`}
          >
            <Field label="PGN" htmlFor="pgn-text" hint="Drop a file anywhere in this frame." aside={<span className="tnum font-mono text-[11px] text-bone-faint">{text.length.toLocaleString()} chars</span>}>
              <Textarea
                id="pgn-text"
                name="pgn"
                rows={16}
                value={text}
                onChange={(e) => setText(e.target.value)}
                spellCheck={false}
                autoCorrect="off"
                placeholder={'[Event "Casual game"]\n\n1. e4 e5 2. Nf3 Nc6 …'}
                className="border-0"
                aria-describedby="pgn-status"
              />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept=".pgn,text/plain" multiple className="sr-only" onChange={onPick} aria-label="Choose PGN files" tabIndex={-1} />
            <Button icon={<FileUp size={15} strokeWidth={1.75} />} onClick={() => fileRef.current?.click()}>
              Choose file
            </Button>
            <Button variant="ghost" icon={<Sparkles size={15} strokeWidth={1.75} />} onClick={() => setText(SAMPLE)}>
              Load sample game
            </Button>
            {text && (
              <Button variant="ghost" onClick={() => setText('')}>
                Clear
              </Button>
            )}
          </div>
          {fileError && (
            <p role="alert" className="mt-3 text-[13px] text-bad">
              {fileError}
            </p>
          )}
        </Reveal>

        <Reveal index={4} className="flex flex-col gap-10">
          <section aria-label="Preview">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="eyebrow">Preview</span>
              <span id="pgn-status" role="status" className="tnum font-mono text-[12px] text-bone-faint">
                {entries.length === 0 ? 'Nothing yet' : `${valid.length} of ${entries.length} readable`}
              </span>
            </div>
            {entries.length === 0 ? (
              <p className="display-serif border-y border-ink-line py-10 text-[24px] leading-tight text-bone-dim">Paste a game to see it here.</p>
            ) : (
              <ul className="max-h-[360px] overflow-y-auto border-b border-ink-line">
                {entries.map((e, i) => (
                  <motion.li key={`${i}-${e.raw.length}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE_EXPO, delay: Math.min(i, 8) * 0.04 }} className="border-t border-ink-line py-3.5">
                    {e.error ? (
                      <p role="alert" className="text-[13px] text-bad">
                        {e.error}
                      </p>
                    ) : (
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="display truncate text-[18px] text-bone">
                            {e.white} <span className="display-serif text-bone-dim">vs</span> {e.black}
                          </p>
                          <p className="mt-1 truncate text-[12.5px] text-bone-faint">
                            <span className="tnum font-mono">{Math.ceil(e.plies / 2)}</span> moves{e.opening ? ` \u00b7 ${e.opening}` : ''}
                          </p>
                        </div>
                        <Tag tone={e.result === '*' ? 'default' : 'primary'}>{e.result}</Tag>
                      </div>
                    )}
                  </motion.li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Your side">
            <span className="eyebrow mb-3 block">Which side were you?</span>
            <Segmented options={SIDES} value={side} onChange={setSide} label="Which side were you?" />
            <p className="mt-3 text-[12.5px] text-bone-faint">Used to count wins and losses in My games.</p>
          </section>

          <Button variant="primary" size="lg" loading={busy} disabled={valid.length === 0} onClick={() => void submit()}>
            {valid.length > 1 ? `Import ${valid.length} games` : 'Import and analyse'}
          </Button>
        </Reveal>
      </div>
    </Page>
  );
}
