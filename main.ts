// Emberfall Duel hand-in: copy game/ and screenshots/ to the output
// directory and write dossier.json beside them, byte for byte as the
// kit library builds it. Runs from any working directory.

import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTree(sourceDir: string, targetDir: string): number {
  mkdirSync(targetDir, { recursive: true });
  let copied = 0;
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      copied++;
    }
  }
  return copied;
}

mkdirSync(outputDir, { recursive: true });
const gameFiles = copyTree(join(repoDir, "game"), join(outputDir, "game"));
const shotFiles = copyTree(
  join(repoDir, "screenshots"),
  join(outputDir, "screenshots")
);

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log(
  `emberfall-duel: ${gameFiles} game files, ${shotFiles} screenshots, ` +
    `dossier ${dossier.length} bytes -> ${outputDir}`
);
