// Token Radar, radar-2: the entrypoint for make.fun's token-radar-01.
//
// Reads the sealed snapshot at /input/snapshot.json (or --input <file|dir>), scores every
// rankable pre-token protocol with the radar-2 model in lib/model.ts, and writes the ranked board
// to /output/board.json, the dashboard's data to /output/data.js, and copies this repository's
// dashboard/ and screenshots/ to /output. Last it writes /output/dossier.json with the kit's
// buildDossier from vendor/makefun-board.ts, then reads the board back and refuses to finish
// unless what it wrote is the board the gate will take.
//
// The program is deterministic: same snapshot in, same bytes out, so the grader's two runs agree.
// It writes only to $MAKEFUN_OUTPUT_DIR when set (the grader's /output), falling back to a local
// output/ directory only when the variable is absent. Node 22, standard library only, no network.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashboardFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

// Read the board back and verify what was written is the board the gate will take: the write
// is not done until the read-back agrees with the model that wrote it.
const written = JSON.parse(readFileSync(join(out, 'board.json'), 'utf8')) as { rows?: unknown };
if (!Array.isArray(written.rows) || written.rows.length !== board.length) {
  process.stderr.write(`token radar: read-back failed: board.json holds ${Array.isArray(written.rows) ? written.rows.length : 'no'} rows, the model wrote ${board.length}\n`);
  process.exit(1);
}
const readBack = written.rows as { slug: string; rank: number; implied_value_usd: number }[];
for (let i = 0; i < board.length; i++) {
  const want = board[i]!;
  const got = readBack[i]!;
  if (got.slug !== want.slug || got.rank !== want.rank || got.implied_value_usd !== want.implied_value_usd) {
    process.stderr.write(`token radar: read-back failed at row ${i + 1}: wrote ${want.slug} rank ${want.rank}, read ${got.slug} rank ${got.rank}\n`);
    process.exit(1);
  }
}
// The dossier must parse as the schema the judge reads.
const dossier = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8')) as { schema?: unknown; images?: unknown[] };
if (dossier.schema !== 'makefun/dossier/v1' || !Array.isArray(dossier.images) || dossier.images.length < 3) {
  process.stderr.write(`token radar: read-back failed: dossier.json is not a makefun/dossier/v1 with 3 images\n`);
  process.exit(1);
}

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols in the snapshot, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows ranked (${radar.early_size} early, ${radar.appendix.parent_suspects.length} parent-suspects set aside)\n` +
    `token radar: top row ${board[0]!.slug} at $${board[0]!.implied_value_usd.toLocaleString('en-US')}, last row ${board[board.length - 1]!.slug} at $${board[board.length - 1]!.implied_value_usd.toLocaleString('en-US')}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashboardFiles.length} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}, read back and verified\n`,
);
