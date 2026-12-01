// Prism Warden hand-in program (Node 22, standard library only).
// Steady pacing keeps the chase readable from the first second.
//
// The playable game lives in game/ as plain static files. This program copies game/ and
// screenshots/ into the output directory and writes dossier.json there with the vendored
// make.fun library, which is the summary the judge reads. The grader provides /output;
// local runs point MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Both grader runs must produce identical bytes, so this file only copies and summarises:
// no clocks, no randomness, no network.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The same caps the scorer enforces: only the text cap shapes the dossier bytes, the rest
// refuse an entry here that the scorer would refuse anyway (too many or oversized
// screenshots, an oversized game tree, an overlong path).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
