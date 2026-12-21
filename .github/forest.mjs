import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [, , output, account = 'GitiSubu'] = process.argv;
assert(['GitiSubu', 'KaizunLabs'].includes(account), 'Unknown profile');
const response = await fetch(`https://github.com/users/${account}/contributions`, {
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error(`GitHub calendar returned ${response.status}`);
const html = await response.text();

// Read only the public calendar. Fail closed if GitHub changes its markup.
const days = [];
for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
  const date = cell.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const level = Number(cell.match(/data-level="([0-4])"/)?.[1]);
  assert(date && Number.isInteger(level), 'Unexpected contribution cell');
  days.push({ date, level });
}
days.sort((a, b) => a.date.localeCompare(b.date));
assert(days.length >= 365 && days.length <= 371, 'Incomplete calendar');
const start = new Date(days[0].date);
const offset = start.getUTCDay();
const dayMs = 86400000;
const latest = Date.parse(days.at(-1).date);
assert(Math.abs(Date.now() - latest) < 2 * dayMs, 'Stale calendar');
const width = 1060;
const pitch = 17;
const left = (width - Math.ceil((offset + days.length) / 7) * pitch + 3) / 2;
const colors = ['#345348', '#78a965', '#a8ce70', '#dbdf79', '#ffdf89'];
const cells = [];
const labels = [];
const growth = [];
let lastLabel = -100;
for (const [i, { date, level }] of days.entries()) {
  const d = new Date(date);
  assert.equal(d.valueOf(), start.valueOf() + i * dayMs, 'Gap in calendar');
  const x = left + Math.floor((offset + i) / 7) * pitch;
  const y = 131 + d.getUTCDay() * pitch;
  if (d.getUTCDate() === 1 && x - lastLabel >= 45 && x < width - left - 25) {
    labels.push(`<text x="${x}" y="119">${d.toLocaleString('en', {month:'short', timeZone:'UTC'})}</text>`);
    lastLabel = x;
  }
  // All days share the same loop boundary, so the complete year stays visible.
  const reveal = i * 50 / days.length;
  growth.push(`@keyframes day${i}{0%,${reveal.toFixed(2)}%{transform:scale(.2);opacity:.14}${(reveal+2).toFixed(2)}%{transform:scale(1.12);opacity:1}${(reveal+4).toFixed(2)}%,100%{transform:scale(1)}}`);
  const glow = level ? '<circle r="15" fill="url(#glow)"/>' : '';
  cells.push(`<g transform="translate(${x+7} ${y+7})"><g class="day" style="animation-name:day${i}">${glow}<use href="#${level ? 'bud' : 'tile'}" fill="${colors[level]}"/></g></g>`);
}

// Fixed scenery keeps consecutive renders identical when the activity is unchanged.
const studio = account === 'KaizunLabs';
let seed = studio ? 321 : 181;
function random() {
  seed = seed * 16807 % 2147483647;
  return seed / 2147483647;
}
function pines(base, height, color, step) {
  let trees = '';
  for (let x = 0; x < width + step; x += step) {
    const h = Math.round(height * (0.25 + 0.75 * random()) * (0.6 + Math.abs(x - 530) / 660));
    trees += `<use href="#pine" transform="translate(${x} ${base}) scale(${(h/100).toFixed(2)})"/>`;
  }
  return `<g fill="${color}">${trees}<rect y="${base-1}" width="1060" height="125" /></g>`;
}
function vine(x, y, angle, length) {
  let leaves = '';
  for (let i = 12; i < length; i += 22) {
    const side = i % 44 === 12 ? 1 : -1;
    const color = ['#70995f','#9eaf65','#517f56'][Math.floor(random()*3)];
    leaves += `<use href="#leaf" fill="${color}" transform="translate(${i} ${(9*Math.sin(i/31)).toFixed(1)}) scale(1 ${side}) rotate(32)"/>`;
  }
  const stem = Array.from({length: Math.ceil(length / 5)}, (_, i) =>
    `${i*5},${(9*Math.sin(i*5/31)).toFixed(1)}`
  ).join(' ');
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><polyline points="${stem}" fill="none" stroke="#739164" stroke-width="2"/>${leaves}</g>`;
}
const forest = pines(89, 38, '#567668', 8) + pines(101, 59, '#2d5148', 13) + pines(104, 56, '#18382f', 16);
const edges = [0,1].map(side => `<g transform="${side ? 'translate(1060 0) scale(-1 1)' : ''}">
  <use href="#pine" fill="#102e28" transform="translate(16 164) scale(1.65)"/>
  ${vine(14,-5,84,288)}${vine(-10,286,-4,152)}${vine(0,0,12,130)}</g>`).join('');
const drifting = Array.from({length:13}, (_,i) => {
  const x = 35 + Math.round(random()*960);
  const duration = 8 + i % 6;
  return `<g transform="translate(${x} 0)"><g class="fall" style="animation-duration:${duration}s;animation-delay:-${i*2.7}s"><use href="#leaf" fill="${i%2 ? '#e9bc65' : '#a1c875'}" transform="scale(.48)"/></g></g>`;
}).join('');
const legend = colors.map((color,i)=>`<use href="#${i ? 'bud' : 'tile'}" fill="${color}" x="${745+i*20}" y="276"/>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 304" width="1060" height="304" role="img" aria-labelledby="title desc">
<title id="title">Contribution forest · ${account}</title>
<desc id="desc">Daily GitHub activity from ${days[0].date} to ${days.at(-1).date}. Each column is a week beginning Sunday. Brighter leaves indicate more contributions.</desc>
<style>
text{font:14px system-ui,sans-serif;fill:#c1d5b4}
.day{animation-duration:16s;animation-timing-function:ease-out;animation-iteration-count:infinite}
${growth.join('\n')}
.calendar{animation:reset 16s linear infinite}
@keyframes reset{0%,100%{opacity:0}3%,94%{opacity:1}}
.fall{animation:drift linear infinite;opacity:0}
@keyframes drift{0%{transform:translate(0,-20px) rotate(0deg)}15%,88%{opacity:.82}35%{transform:translate(32px,95px) rotate(135deg)}70%{transform:translate(-12px,213px) rotate(235deg)}100%{transform:translate(30px,320px) rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.day,.fall,.calendar{animation:none!important}}
</style>
<defs>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${studio ? '#577988' : '#7c9c8b'}"/><stop offset="1" stop-color="${studio ? '#c2dbce' : '#ffe3a2'}"/></linearGradient>
<radialGradient id="glow"><stop stop-color="#fff1a3"/><stop offset="1" stop-color="#ffd571" stop-opacity="0"/></radialGradient>
<path id="pine" d="M0-100l-11 32h5l-12 24h8l-14 24h9L-28 0h56L15-20h9L10-44h8L6-68h5Z"/>
<path id="leaf" d="M0 0Q8-12 24-3Q16 12 0 0" />
<rect id="tile" x="-7" y="-7" width="14" height="14" rx="3"/>
<g id="bud"><path d="M-7 0Q-7-7 0-7H7V0Q7 7 0 7H-7Z"/><path d="M-6 6L3-3" stroke="#345348" stroke-width="1.5"/></g>
<clipPath id="frame"><rect width="1060" height="304" rx="15"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="1060" height="304" fill="#18382f"/>
<rect width="1060" height="105" fill="url(#sky)"/>
<g transform="translate(${studio ? 320 : 712} 45)">
  <circle r="62" fill="url(#glow)"/><circle r="23" fill="${studio ? '#edf4dd' : '#fff0bb'}"/>
</g>
<path fill="#839d84" d="M0 15L180 53 300 27 490 76 575 50 706 79 842 30 1060 53V105H0Z"/>
<path fill="#648675" d="M0 52L144 31 291 74 401 56 611 96 808 70 966 23 1060 39V105H0Z"/>
<path d="M458 30q7-1 10 5q3-6 10-5M490 22q5-1 8 4q2-5 8-4M510 40q5-1 8 4q2-5 8-4" fill="none" stroke="#426656" stroke-width="2"/>
${forest}
${labels.join('')}
<g class="calendar">${cells.join('\n')}</g>
<text x="210" y="281" style="font-weight:600;letter-spacing:2px">CONTRIBUTIONS</text>
<text x="371" y="281">${days[0].date} — ${days.at(-1).date}</text>
<text x="698" y="281">Less</text>${legend}<text x="842" y="281">More</text>
${edges}${drifting}
</g></svg>`;
await writeFile(output, svg);
