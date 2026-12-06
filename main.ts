// TIDE-SKIFF — the entrypoint (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html and its ES modules,
// no library, no network request). This program hands it in: it
// copies game/ and screenshots/ from beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the
// rest refuse an entry the scorer would refuse (more than 4 shots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files in all; a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// A short pre-flight in plain words, so a local run names what is
// wrong before buildDossier stops at its first refusal.
const gameDir = join(here, 'game');
if (!existsSync(join(gameDir, 'index.html'))) {
  fail('game/index.html is missing (the page a browser opens, at game/\'s root)');
}
const shotsDir = join(here, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing (it holds the PNG or JPEG screenshots)');
const shots = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.'))
  .sort();
if (shots.length < 3 || shots.length > 4) {
  fail(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
}
for (const name of shots) {
  const bytes = statSync(join(shotsDir, name)).size;
  if (bytes > 262144) fail(`screenshots/${name} is ${bytes} bytes (max 262144)`);
  // The dossier embeds each shot as an image: a non-image file (a
  // stray .txt, a .DS_Store) would fail the dossier build with a
  // less clear error, so name it here instead.
  if (!/\.(png|jpe?g)$/i.test(name)) {
    fail(`screenshots/${name} is not a PNG or JPEG image (the dossier only embeds images)`);
  }
}

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  fail(`no dossier.json written: ${err.message}`);
}

console.log(`tide-skiff: handed in ${shots.length} screenshots, dossier written to ${join(out, 'dossier.json')}`);
