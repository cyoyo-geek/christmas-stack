import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The existing Pages URL stays on Christmas. Vercel serves the lobby at the apex.
const source = new URL('./', import.meta.url);
const game = join('dist', 'christmas-stack');
mkdirSync(game, {recursive: true});
for (const file of ['art', 'style.css', 'tower.js', 'sound.js', 'weather.js', 'leaderboard.js', 'feedback.js', 'balance.js']) {
  cpSync(new URL(file, source), join(game, file), {recursive: true});
}
for (const file of ['index.html', 'game.js']) {
  const text = readFileSync(new URL(file, source), 'utf8');
  writeFileSync(join(game, file), text.replace('href="./lobby/"','href="../"')
    .replace('src="./vendor/matter.min.js"','src="../vendor/matter.min.js"')
    .replace('src="./i18n/core.js"','src="../i18n/core.js"').replaceAll(
    'https://cyoyo-geek.github.io/christmas-stack/', 'https://cyoyo.cc/christmas-stack/'
  ));
}
cpSync(new URL('i18n', source), join('dist', 'i18n'), {recursive: true});
for (const dir of ['iron-hoop', 'spring-ink', 'chalk-dash', 'autumn-yard', 'lucky-jars', 'sky-plates', 'cloud-pop','vendor']) {
  cpSync(new URL(dir,source),join('dist',dir),{recursive:true});
}
mkdirSync('dist/lobby', {recursive:true});
for (const file of ['covers.webp','mark.svg','site.css','site.js','games.css','compat.js']) {
  cpSync(new URL('lobby/'+file,source),join('dist','lobby',file));
}
// The lobby is a subdirectory locally but the site root on Vercel.
writeFileSync('dist/index.html', readFileSync(new URL('lobby/index.html', source), 'utf8')
  .replace(/  <base href="\.\.\/">\r?\n/, ''));
