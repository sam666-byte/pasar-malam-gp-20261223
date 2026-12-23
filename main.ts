// Pasar Malam Grand Prix — make.fun entrypoint.
// Builds the dossier (game source + screenshots) with the kit's own
// buildDossier and writes it as dossier.json into the output directory.

import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const requested = process.env.MAKEFUN_OUTPUT_DIR;
if (requested !== undefined && requested.trim() === '') {
  throw new Error('MAKEFUN_OUTPUT_DIR is empty');
}
const outDir = resolve(requested || join(here, 'out'));
if (outDir === '/' || outDir === here) {
  throw new Error(`refusing unsafe output directory: ${outDir}`);
}

mkdirSync(outDir, { recursive: true });
// Clear the contents, never the directory itself: the grader bind-mounts
// the output dir, and removing a mountpoint throws EBUSY.
for (const name of readdirSync(outDir)) {
  rmSync(join(outDir, name), { recursive: true, force: true });
}

const dossier = buildDossier(here, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
});
if (dossier.length === 0) throw new Error('dossier is empty');
const dossierPath = join(outDir, 'dossier.json');
writeFileSync(dossierPath, dossier);
const written = statSync(dossierPath).size;
if (written !== dossier.length || written === 0) {
  throw new Error(`dossier.json verification failed: ${written} bytes on disk`);
}
console.log(`dossier.json written and verified: ${written} bytes`);
