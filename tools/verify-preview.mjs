// Check the Site navigation of every page and the generated data of every state in states.mjs.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {STATES} from './states.mjs';
const site=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const names=STATES.map(s=>s.name).join('|');
let count=0;
async function scan(d){for(const e of await fs.readdir(d,{withFileTypes:true})){if(e.name==='data'||e.name==='tools'||e.name.startsWith('.'))continue;const f=path.join(d,e.name);if(e.isDirectory())await scan(f);else if(f.endsWith('.html')){const h=await fs.readFile(f,'utf8');const nav=h.match(/<nav[^>]*aria-label="Site"[^>]*>([\s\S]*?)<\/nav>/);if(nav){if(new RegExp(`>\\s*(${names}|Explore|Compare)\\s*</a>`).test(nav[1]))throw Error(f);count++;}}}}
await scan(site);
const home=await fs.readFile(path.join(site,'index.html'),'utf8');
if(!home.includes('id="budget-search"') || !home.includes('js/landing.js'))throw Error('Missing home search');
if (!home.includes('id="coverageStates"')) throw Error('Missing coverage state selector');
for (const file of ['data/states.json', 'data/compare/index.json', 'assets/india_states.json']) {
  if (!home.includes(`rel="preload" as="fetch" crossorigin href="./public-finance/${file}"`))
    throw Error('Missing homepage preload for ' + file);
}
const data=path.join(site,'public-finance/data');
const sj=JSON.parse(await fs.readFile(`${data}/states.json`,'utf8'));
const cix=JSON.parse(await fs.readFile(`${data}/compare/index.json`,'utf8'));
for(const S of STATES){
 const ix=JSON.parse(await fs.readFile(`${data}/${S.st}/index.json`,'utf8'));
 const summary = sj.states.find(s => s.st === S.st);
 if (summary?.leaf_rows !== ix.n_leaf_rows || JSON.stringify(summary.doc_years) !== JSON.stringify(ix.doc_years))
   throw Error(S.st + ': coverage summary differs from the explorer');
 const quality = JSON.parse(await fs.readFile(`${data}/${S.st}/quality.json`, 'utf8'));
 for (const year of ix.doc_years) {
   const row = quality.years[year];
   if (!row?.n || !Number.isFinite(row.mu) || row.pp !== 100 * row.passed / row.n)
     throw Error(`${S.st}: missing or invalid validation summary for ${year}`);
 }
 for (const page of ['explore', 'series', 'dashboard']) {
   const html = await fs.readFile(path.join(site, 'public-finance', S.st, page + '.html'), 'utf8');
   if (!html.includes(`rel="preload" as="fetch" crossorigin href="../data/${S.st}/index.json"`))
     throw Error(`${S.st}: missing index preload on ${page}`);
   if (!html.includes(`?state=${S.st}#coverage`)) throw Error(`${S.st}: missing coverage link on ${page}`);
 }
 for(const vs of Object.values(ix.totals))for(const v of Object.values(vs))if(!Number.isFinite(v))throw Error(`${S.st}: invalid total`);
 if(ix.unit!==S.unit||ix.crore_div!==S.crore_div)throw Error(`${S.st}: unit ${ix.unit}/${ix.crore_div}, table ${S.unit}/${S.crore_div}`);
 if(ix.levels.find(l=>l.k==='lf').label!==S.leaf_label)throw Error(`${S.st}: leaf label`);
 for(const m of ix.majors)await fs.access(`${data}/${S.st}/major/${m.c}.json`);
 for(const part of ['core','subheads','detailed','leaves'])JSON.parse(await fs.readFile(`${data}/${S.st}/search/${part}.json`,'utf8'));
 if(!sj.states.some(s=>s.st===S.st))throw Error(`${S.st}: not in states.json`);
 if(!cix.states.some(s=>s.k===S.st))throw Error(`${S.st}: not in compare/index.json`);
 for(const m of ix.majors){
   if(!cix.entries.some(([code,,states])=>code===m.c && states[S.st]?.[0]===m.n))
     throw Error(`${S.st}: major ${m.c} missing from homepage search`);
 }
 const tab=await fs.readFile(path.join(site,'explore.html'),'utf8');
 if(!tab.includes(`data-explore-state="${S.st}"`))throw Error(`${S.st}: no Explore tab`);
 console.log(`${S.st}: ${ix.majors.length} major heads, ${ix.n_leaf_rows} leaves, totals finite, pages and tab present`);
}
console.log(`${count} Site navigation blocks verified; all state totals finite.`);
