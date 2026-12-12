// Write public-finance/<st>/{explore,dashboard,series}.html for every state in
// tools/states.mjs except Karnataka and Tamil Nadu, from the Karnataka pages.
// Karnataka's leaf is the object head, as in every added state so far; a state
// with another leaf level needs its own dashboard text.
// Usage:  node tools/make-state-pages.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {STATES} from './states.mjs';

const pf = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public-finance');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const S of STATES) {
  if (S.st === 'ka' || S.st === 'tn') continue;
  if (S.leaf !== 'object_head') throw Error(`${S.st}: leaf ${S.leaf} needs its own dashboard text`);
  const native = S.native ? ` · <span lang="${S.lang}">${esc(S.native)}</span>` : '';
  await fs.mkdir(path.join(pf, S.st), {recursive: true});
  for (const page of ['explore', 'dashboard', 'series']) {
    let h = await fs.readFile(path.join(pf, 'ka', page + '.html'), 'utf8');
    h = h.replace('<p class="kicker">Karnataka · state finances</p>',
      `<p class="kicker">${esc(S.name)}${native} · state finances</p>`);
    h = h.replaceAll('../data/ka/', `../data/${S.st}/`).replaceAll('../ka/', `../${S.st}/`).replaceAll('state=ka', `state=${S.st}`)
      .replaceAll("state:'ka'", `state:'${S.st}'`).replaceAll('Karnataka', esc(S.name));
    if (S.pending) {
      const details = page === 'explore'
        ? ` <a href="../extraction-coverage.html#${S.st}">See affected demands, major heads and pages</a>.` : '';
      h = h.replace('</h1>', `</h1>
  <p class="pending" style="margin:6px 0 14px;padding:8px 12px;font-size:13.5px;background:var(--warn-bg);color:var(--warn);border-left:3px solid var(--warn)"><b>${S.pending.pages.toLocaleString('en-IN')} source pages still need extraction.</b> ${esc(S.pending.text)}${details}</p>`);
    }
    if (/Karnataka|\bka\//.test(h)) throw Error(`${S.st}/${page}: Karnataka text left`);
    await fs.writeFile(path.join(pf, S.st, page + '.html'), h);
  }
  console.log(`${S.st}: explore, dashboard, series`);
}
