// Langit Kurir packager and entrypoint for make.fun evaluation.
// Copies game files and generated screenshots to the destination directory,
// then compiles the submission dossier using the verified makefun vendor utility.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const baseDir = path.dirname(fileURLToPath(import.meta.url));
const targetDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function bundleGame() {
  const gameSource = path.join(baseDir, 'game');
  const gameDest = path.join(targetDir, 'game');
  const shotsSource = path.join(baseDir, 'screenshots');
  const shotsDest = path.join(targetDir, 'screenshots');

  fs.mkdirSync(targetDir, { recursive: true });
  fs.cpSync(gameSource, gameDest, { recursive: true });

  fs.mkdirSync(shotsDest, { recursive: true });
  if (fs.existsSync(shotsSource)) {
    fs.cpSync(shotsSource, shotsDest, { recursive: true });
  }

  const dossierReport = buildDossier(targetDir, {
    text_max_bytes: 163840,
    screenshots: {
      max: 4,
      max_bytes: 262144,
    },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });

  fs.writeFileSync(path.join(targetDir, 'dossier.json'), dossierReport);
  console.log(`Langit Kurir bundled successfully into: ${targetDir}`);
}

bundleGame();
