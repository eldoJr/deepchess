import { moveToUci, safeChess, START_FEN, type Color } from '@/lib/chess';

export type OpeningTag = 'e4' | 'd4' | 'flank' | 'sharp' | 'solid';

export interface OpeningLine {
  /** Variation name, e.g. "Closed Main Line". */
  name: string;
  /** SAN moves from the starting position, 8 to 14 plies. */
  moves: readonly string[];
}

export interface Opening {
  id: string;
  eco: string;
  name: string;
  /** The side whose repertoire this opening belongs to. */
  side: Color;
  idea: string;
  lines: readonly OpeningLine[];
  tags: readonly OpeningTag[];
}

function line(name: string, san: string): OpeningLine {
  return { name, moves: san.split(' ') };
}

export const OPENINGS: readonly Opening[] = [
  {
    id: 'italian',
    eco: 'C50',
    name: 'Italian Game',
    side: 'white',
    idea: 'Develop fast, aim the bishop at f7 and build a broad centre with c3 and d4.',
    tags: ['e4', 'solid'],
    lines: [
      line('Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'),
      line('Giuoco Pianissimo', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3 d6 O-O a6'),
      line('Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O Nge7'),
      line('Two Knights, Ng5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6'),
    ],
  },
  {
    id: 'ruy-lopez',
    eco: 'C60',
    name: 'Ruy Lopez',
    side: 'white',
    idea: 'Pressure e5 through the c6 knight and keep a long-term space edge.',
    tags: ['e4', 'solid'],
    lines: [
      line('Closed Main Line', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6'),
      line('Berlin Defence', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5'),
      line('Exchange Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5'),
    ],
  },
  {
    id: 'queens-gambit',
    eco: 'D06',
    name: "Queen's Gambit",
    side: 'white',
    idea: 'Challenge the centre with c4 and aim for a lasting space advantage.',
    tags: ['d4', 'solid'],
    lines: [
      line('Declined, Orthodox', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6'),
      line('Declined, Exchange', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 c6 Bd3 Nbd7'),
      line('Accepted', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'),
      line('Albin Countergambit', 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6 Nbd2 Qd7'),
    ],
  },
  {
    id: 'london',
    eco: 'D02',
    name: 'London System',
    side: 'white',
    idea: 'A reliable pyramid of pawns with the bishop outside the chain. Same setup against everything.',
    tags: ['d4', 'solid'],
    lines: [
      line('vs ...d5 and ...c5', 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O'),
      line('vs ...c5 early', 'd4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 e6 Ngf3 Bd6 Bg3 Qb6'),
      line("vs King's Indian setup", 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O h3 d6 Be2 Nbd7'),
    ],
  },
  {
    id: 'english',
    eco: 'A20',
    name: 'English Opening',
    side: 'white',
    idea: 'Control d5 from the flank and keep the pawn structure flexible.',
    tags: ['flank', 'solid'],
    lines: [
      line('Symmetrical', 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6 O-O Nge7'),
      line('Reversed Sicilian', 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7'),
      line('Four Knights', 'c4 e5 Nc3 Nf6 Nf3 Nc6 e4 Bb4 Nd5 Nxd5 cxd5 Nd4 Nxd4 exd4'),
    ],
  },
  {
    id: 'scotch',
    eco: 'C45',
    name: 'Scotch Game',
    side: 'white',
    idea: 'Open the centre at once and gain space and activity for the pieces.',
    tags: ['e4', 'sharp'],
    lines: [
      line('Classical, 4...Bc5', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 O-O'),
      line('Mieses Variation', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5'),
      line('Scotch Gambit', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 Ne4 Nxd4 Bd7'),
    ],
  },
  {
    id: 'vienna',
    eco: 'C26',
    name: 'Vienna Game',
    side: 'white',
    idea: 'Delay Nf3, keep f4 in reserve and strike at the centre with the f-pawn.',
    tags: ['e4', 'sharp'],
    lines: [
      line('Vienna Gambit', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 f5'),
      line('Frankenstein-Dracula', 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Be7 Nf3 Nc6 Nxe5 O-O'),
      line('Quiet Bc4 line', 'e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Na5 Nge2 Nxc4 dxc4 d6'),
    ],
  },
  {
    id: 'kings-indian-attack',
    eco: 'A07',
    name: "King's Indian Attack",
    side: 'white',
    idea: 'A fianchetto setup you can play against almost any defence, aiming for e4 and a kingside attack.',
    tags: ['flank', 'solid'],
    lines: [
      line('vs ...d5 and ...e6', 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4 Nc6'),
      line('vs the French', 'e4 e6 d3 d5 Nd2 Nf6 Ngf3 c5 g3 Nc6 Bg2 Be7 O-O O-O'),
      line('vs the Sicilian', 'e4 c5 Nf3 e6 d3 Nc6 g3 g6 Bg2 Bg7 O-O Nge7 Nbd2 O-O'),
    ],
  },
  {
    id: 'catalan',
    eco: 'E01',
    name: 'Catalan Opening',
    side: 'white',
    idea: "A fianchettoed bishop on g2 puts long-term pressure on Black's queenside.",
    tags: ['d4', 'solid'],
    lines: [
      line('Open Catalan', 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 Be7 O-O O-O Qc2 a6'),
      line('Closed Catalan', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 Qc2 Nbd7'),
      line('Early ...dxc4', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6'),
    ],
  },
  {
    id: 'najdorf',
    eco: 'B90',
    name: 'Sicilian Najdorf',
    side: 'black',
    idea: 'Fight for the centre from move one. ...a6 prepares ...e5 or ...b5 with counterplay on both wings.',
    tags: ['e4', 'sharp'],
    lines: [
      line('English Attack', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6'),
      line('6.Be2 e5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7'),
      line('6.Bg5 e6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Be7'),
      line('6.Be3 Ng4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 Ng4 Bg5 h6'),
    ],
  },
  {
    id: 'caro-kann',
    eco: 'B12',
    name: 'Caro-Kann Defence',
    side: 'black',
    idea: 'Support d5 with a pawn and develop the light-squared bishop before ...e6.',
    tags: ['e4', 'solid'],
    lines: [
      line('Classical', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7'),
      line('Advance', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7'),
      line('Exchange', 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7'),
    ],
  },
  {
    id: 'french',
    eco: 'C00',
    name: 'French Defence',
    side: 'black',
    idea: 'Build a solid pawn chain, then attack its base with ...c5 and ...f6.',
    tags: ['e4', 'solid'],
    lines: [
      line('Winawer', 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7'),
      line('Advance', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Bd7'),
      line('Classical', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O'),
      line('Tarrasch', 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4'),
    ],
  },
  {
    id: 'kings-indian-defence',
    eco: 'E60',
    name: "King's Indian Defence",
    side: 'black',
    idea: 'Let White build a big centre, then hit it with ...e5 or ...c5 and attack on the kingside.',
    tags: ['d4', 'sharp'],
    lines: [
      line('Classical', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6'),
      line('Sämisch', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 Nge2 c6'),
      line('Fianchetto', 'd4 Nf6 c4 g6 g3 Bg7 Bg2 O-O Nc3 d6 Nf3 Nbd7 O-O e5'),
      line('Four Pawns Attack', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 Be2 cxd4'),
    ],
  },
  {
    id: 'nimzo-indian',
    eco: 'E20',
    name: 'Nimzo-Indian Defence',
    side: 'black',
    idea: 'Pin the c3 knight to control e4 and trade bishop for knight when it helps.',
    tags: ['d4', 'solid'],
    lines: [
      line('Rubinstein, 4.e3', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6'),
      line('Classical, 4.Qc2', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6 Bg5 Bb7'),
      line('Sämisch, 4.a3', 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3 c5 e3 Nc6 Bd3 O-O'),
    ],
  },
  {
    id: 'slav',
    eco: 'D10',
    name: 'Slav Defence',
    side: 'black',
    idea: 'Hold d5 with ...c6 and keep the light-squared bishop free.',
    tags: ['d4', 'solid'],
    lines: [
      line('Main Line, 4.Nc3 dxc4', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4'),
      line('Semi-Slav', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5'),
      line('Exchange', 'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 Nf3 e6'),
    ],
  },
  {
    id: 'scandinavian',
    eco: 'B01',
    name: 'Scandinavian Defence',
    side: 'black',
    idea: 'Challenge e4 at once. Few lines to learn and a clear development plan.',
    tags: ['e4', 'solid'],
    lines: [
      line('Main Line, 3...Qa5', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6'),
      line('Modern, 2...Nf6', 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O O-O c4 Nb6'),
      line('3...Qd6', 'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 g3 Bg4'),
    ],
  },
  {
    id: 'pirc',
    eco: 'B07',
    name: 'Pirc Defence',
    side: 'black',
    idea: 'Fianchetto the king bishop, let White take space, then undermine the centre.',
    tags: ['e4', 'sharp'],
    lines: [
      line('Classical', 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6 a4 Nbd7'),
      line('Austrian Attack', 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5'),
      line('150 Attack', 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7'),
    ],
  },
  {
    id: 'qgd',
    eco: 'D30',
    name: "Queen's Gambit Declined",
    side: 'black',
    idea: 'Keep the d5 pawn, develop sensibly and free the position with ...c5 or ...Ne4.',
    tags: ['d4', 'solid'],
    lines: [
      line('Orthodox', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6'),
      line('Tartakower', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6'),
      line('Cambridge Springs', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 e3 c6 Nf3 Qa5 Nd2 Bb4'),
      line('Lasker Defence', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 Nf3 h6 Bh4 O-O e3 Ne4'),
    ],
  },
];

export const OPENING_BY_ID: Readonly<Record<string, Opening>> = Object.fromEntries(OPENINGS.map((o) => [o.id, o]));

/** Stable key for one line of one opening, used by the spaced-repetition store. */
export function lineKey(openingId: string, lineIndex: number): string {
  return `${openingId}:${lineIndex}`;
}

export function splitLineKey(key: string): { openingId: string; lineIndex: number } | null {
  const [openingId, idx] = key.split(':');
  const lineIndex = Number(idx);
  if (!openingId || !Number.isInteger(lineIndex) || !OPENING_BY_ID[openingId]?.lines[lineIndex]) return null;
  return { openingId, lineIndex };
}

/** FEN reached after playing the first `plies` moves of `moves` (all when omitted). */
export function fenAfter(moves: readonly string[], plies = moves.length): string {
  const c = safeChess(START_FEN);
  for (const san of moves.slice(0, plies)) {
    try {
      c.move(san);
    } catch {
      break;
    }
  }
  return c.fen();
}

/** FENs for every position of a line: index 0 is the start, index n is after ply n. */
export function lineFens(moves: readonly string[]): string[] {
  const c = safeChess(START_FEN);
  const out = [c.fen()];
  for (const san of moves) {
    try {
      c.move(san);
    } catch {
      break;
    }
    out.push(c.fen());
  }
  return out;
}

export type OpeningFilter = 'all' | 'e4' | 'd4' | 'flank';

export function matchesFilter(o: Opening, filter: OpeningFilter): boolean {
  return filter === 'all' || o.tags.includes(filter);
}

/** Whether the user plays the move at this ply index for the given side. */
export function isUserPly(side: Color, ply: number): boolean {
  return (ply % 2 === 0) === (side === 'white');
}

/** UCI form of a book SAN move in the given position, or null when it is illegal there. */
export function bookUci(fen: string, san: string): string | null {
  try {
    return moveToUci(safeChess(fen).move(san));
  } catch {
    return null;
  }
}
