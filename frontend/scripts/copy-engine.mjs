// Copies the Stockfish 17.1 WASM builds from node_modules into public/engine so the browser
// loads them from this origin. Nothing is fetched from the internet at runtime.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'stockfish', 'src');
const out = join(root, 'public', 'engine');

if (!existsSync(src)) {
  console.warn('[engine] node_modules/stockfish not found, run `npm install` first');
  process.exit(0);
}
mkdirSync(out, { recursive: true });

const files = readdirSync(src).filter((f) => /^stockfish-17.*\.(js|wasm)$/.test(f) && !f.includes('-asm-'));
let copied = 0;
for (const f of files) {
  const from = join(src, f);
  const to = join(out, f);
  if (existsSync(to) && statSync(to).size === statSync(from).size) continue;
  copyFileSync(from, to);
  copied++;
}

// Flavour -> entry script. Big builds are split into -part-N.wasm files that sit next to the script.
const js = files.filter((f) => f.endsWith('.js'));
const pick = (re) => js.find((f) => re.test(f)) ?? null;
const manifest = {
  version: (readFileSync(join(root, 'node_modules', 'stockfish', 'package.json'), 'utf8').match(/"version":\s*"([^"]+)"/) ?? [])[1] ?? '17',
  full: pick(/^stockfish-17\.\d+-[0-9a-f]+\.js$/), // multi-threaded, needs cross-origin isolation
  fullSingle: pick(/^stockfish-17\.\d+-single-[0-9a-f]+\.js$/),
  lite: pick(/^stockfish-17\.\d+-lite-[0-9a-f]+\.js$/), // multi-threaded
  liteSingle: pick(/^stockfish-17\.\d+-lite-single-[0-9a-f]+\.js$/),
};
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`[engine] Stockfish ${manifest.version}: ${copied} file(s) copied to public/engine`);
