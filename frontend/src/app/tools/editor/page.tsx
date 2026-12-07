'use client';
import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eraser, FlipVertical2, RotateCcw } from 'lucide-react';
import { EditorBoard, type EditorTool } from '@/components/editor/EditorBoard';
import { PALETTE_ORDER, Palette } from '@/components/editor/Palette';
import {
  castlingAvailable,
  effectiveEnPassant,
  emptyPosition,
  enPassantCandidates,
  newId,
  positionFromFen,
  startPosition,
  toFen,
  validate,
  type CastleFlag,
  type EditorPosition,
} from '@/components/editor/position';
import { Button, ButtonLink, Field, Input, Page, PageHeader, Reveal, Segmented } from '@/components/ui';

const TURN = [
  { value: 'w', label: 'White' },
  { value: 'b', label: 'Black' },
] as const;

const CASTLES: readonly { flag: CastleFlag; label: string }[] = [
  { flag: 'K', label: 'White O-O' },
  { flag: 'Q', label: 'White O-O-O' },
  { flag: 'k', label: 'Black O-O' },
  { flag: 'q', label: 'Black O-O-O' },
];

export default function EditorPage() {
  const [pos, setPos] = useState<EditorPosition>(startPosition);
  const [tool, setTool] = useState<EditorTool>('hand');
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [draft, setDraft] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fen = useMemo(() => toFen(pos), [pos]);
  const problem = useMemo(() => validate(pos), [pos]);
  const available = useMemo(() => castlingAvailable(pos.pieces), [pos.pieces]);
  const candidates = useMemo(() => enPassantCandidates(pos.pieces, pos.turn), [pos.pieces, pos.turn]);
  const ep = effectiveEnPassant(pos);
  const query = encodeURIComponent(fen);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const digit = /^Digit([1-6])$/.exec(e.code);
      if (digit) {
        setTool(`${e.shiftKey ? 'b' : 'w'}${PALETTE_ORDER[Number(digit[1]) - 1]}`);
      } else if (e.key === 'e' || e.key === 'E') {
        setTool('erase');
      } else if (e.key === 'Escape') {
        setTool('hand');
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const edit = (next: EditorPosition) => {
    setPos(next);
    setDraft(null);
    setDraftError(null);
  };

  const place = (code: string, square: string) =>
    edit({ ...pos, pieces: [...pos.pieces.filter((p) => p.square !== square), { id: newId(), code, square }] });
  const move = (id: number, square: string) =>
    edit({ ...pos, pieces: pos.pieces.filter((p) => p.square !== square || p.id === id).map((p) => (p.id === id ? { ...p, square } : p)) });
  const remove = (id: number) => edit({ ...pos, pieces: pos.pieces.filter((p) => p.id !== id) });

  const onFenInput = (value: string) => {
    setDraft(value);
    const parsed = positionFromFen(value);
    if (!parsed) {
      setDraftError('That is not a readable FEN. Expected eight ranks separated by slashes.');
      return;
    }
    setDraftError(null);
    setPos(parsed);
  };

  const copyFen = async () => {
    try {
      await navigator.clipboard.writeText(fen);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const fenError = draftError ?? problem;

  return (
    <Page width="wide">
      <PageHeader eyebrow="Tools — Editor" title="Board" accent="editor." description="Set up any position. Drag pieces around, drag them off the board to delete, or right-click to erase." />
      <div className="grid items-start gap-14 xl:grid-cols-[auto_minmax(0,640px)_minmax(0,380px)]">
        <Reveal index={3}>
          <Palette tool={tool} onChange={setTool} />
        </Reveal>

        <Reveal index={4} className="min-w-0">
          <EditorBoard pieces={pos.pieces} orientation={orientation} tool={tool} onPlace={place} onMove={move} onRemove={remove} />
        </Reveal>

        <Reveal index={5} className="flex min-w-0 flex-col gap-9">
          <div className="flex flex-col gap-3">
            <span className="eyebrow">Side to move</span>
            <Segmented options={TURN} value={pos.turn} onChange={(turn) => edit({ ...pos, turn })} label="Side to move" />
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="eyebrow mb-3">Castling rights</legend>
            <div className="grid grid-cols-2 gap-1">
              {CASTLES.map(({ flag, label }) => {
                const on = pos.castling[flag] && available[flag];
                return (
                  <button
                    key={flag}
                    type="button"
                    aria-pressed={on}
                    disabled={!available[flag]}
                    title={available[flag] ? undefined : 'King and rook are not on their home squares'}
                    onClick={() => edit({ ...pos, castling: { ...pos.castling, [flag]: !pos.castling[flag] } })}
                    className={`h-10 border text-[13px] transition-colors duration-400 ease-expo disabled:cursor-not-allowed disabled:opacity-35 ${
                      on ? 'border-primary bg-primary/10 text-bone' : 'border-ink-line text-bone-faint hover:border-ink-line-strong hover:text-bone'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3">
            <span className="eyebrow">En passant</span>
            {candidates.length === 0 ? (
              <p className="text-[13px] text-bone-faint">No pawn can be captured en passant in this position.</p>
            ) : (
              <Segmented
                size="sm"
                label="En passant square"
                options={[{ value: '-', label: 'None' }, ...candidates.map((c) => ({ value: c, label: c }))]}
                value={ep}
                onChange={(v) => edit({ ...pos, enPassant: v === '-' ? null : v })}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-ink-line pt-6">
            <Button size="sm" icon={<FlipVertical2 size={14} strokeWidth={1.75} />} onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
              Flip
            </Button>
            <Button size="sm" icon={<RotateCcw size={14} strokeWidth={1.75} />} onClick={() => edit(startPosition())}>
              Start position
            </Button>
            <Button size="sm" variant="danger" icon={<Eraser size={14} strokeWidth={1.75} />} onClick={() => edit(emptyPosition())}>
              Clear
            </Button>
          </div>

          <Field
            label="FEN"
            htmlFor="editor-fen"
            error={fenError}
            hint="Paste a FEN to load it."
            aside={
              <button type="button" onClick={() => void copyFen()} className="eyebrow flex items-center gap-1.5 hover:text-bone" aria-label="Copy FEN">
                {copied ? <Check size={12} strokeWidth={1.75} /> : <Copy size={12} strokeWidth={1.75} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            }
          >
            <Input
              id="editor-fen"
              name="fen"
              value={draft ?? fen}
              onChange={(e) => onFenInput(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              aria-invalid={fenError ? true : undefined}
              className="font-mono text-[12.5px]"
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            {fenError ? (
              <>
                <Button variant="primary" disabled>
                  Analyze
                </Button>
                <Button disabled>Best move</Button>
              </>
            ) : (
              <>
                <ButtonLink href={`/analysis?fen=${query}`} variant="primary">
                  Analyze
                </ButtonLink>
                <ButtonLink href={`/tools/next-move?fen=${query}`}>Best move</ButtonLink>
              </>
            )}
          </div>
        </Reveal>
      </div>
    </Page>
  );
}
