import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// GitHub Pages serves the repository root. Only Vercel needs a game subdirectory.
const source = new URL('./', import.meta.url);
const game = join('dist', 'christmas-stack');
mkdirSync(game, {recursive: true});
for (const file of ['art', 'style.css', 'tower.js', 'sound.js', 'weather.js', 'leaderboard.js']) {
  cpSync(new URL(file, source), join(game, file), {recursive: true});
}
for (const file of ['index.html', 'game.js']) {
  const text = readFileSync(new URL(file, source), 'utf8');
  writeFileSync(join(game, file), text.replaceAll(
    'https://cyoyo-geek.github.io/christmas-stack/', 'https://cyoyo.cc/christmas-stack/'
  ));
}
