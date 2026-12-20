// Renders a cohesive, kinetic dark editorial x cyber-analytics SVG profile suite into profile/cards/ and writes README.md.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('profile/config.json', root), 'utf8'));

/* ---------- unified dark theme tokens ---------- */

const THEME = {
  canvas: '#0D1117',
  surface: '#12151C',
  surfaceSubtle: '#171B24',
  well: '#0E1118',
  border: '#232938',
  borderTop: '#384259',
  text: '#F5F5F7',
  sub: '#98A1B3',
  muted: '#5F677A',
  cyan: '#00D8FF',
  blue: '#38BDF8',
  pink: '#FF3B7F',
  gold: '#F5C451',
  violet: '#818CF8',
  sq: ['#181D27', '#0E3A4F', '#0B698B', '#00AEE0', '#00D8FF'],
  lang: ['#00D8FF', '#F5C451', '#FF3B7F', '#818CF8', '#94A3B8', '#475569'],
};

/* ---------- data loading ---------- */

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleData() {
  const rnd = random(19);
  const weeks = [];
  const day = new Date('2025-12-21T00:00:00Z');
  let total = 0;
  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const count = rnd() > 0.55 ? 1 + Math.floor(rnd() * 7) : 0;
      total += count;
      week.push({ date: day.toISOString().slice(0, 10), count, level: count ? Math.min(4, Math.ceil(count / 2)) : 0 });
      day.setUTCDate(day.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return {
    sample: true,
    stats: { commits: 181, pullRequests: 0, issues: 0, stars: 7, repos: 9, followers: 1 },
    languages: { TypeScript: 45, Python: 34, JavaScript: 15, HTML: 4, PowerShell: 2 },
    total,
    weeks,
  };
}

let data;
try {
  data = JSON.parse(await readFile(new URL('profile/data/github.json', root), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  data = sampleData();
}

/* ---------- fonts ---------- */

const fontFiles = {
  'Display-600': await readFile(new URL('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff2', root)),
  'Display-700': await readFile(new URL('node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2', root)),
  'Sans-400': await readFile(new URL('node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2', root)),
  'Sans-500': await readFile(new URL('node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2', root)),
  'Sans-600': await readFile(new URL('node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2', root)),
  'Mono-400': await readFile(new URL('node_modules/jetbrains-mono/fonts/webfonts/JetBrainsMono-Regular.woff2', root)),
  'Mono-700': await readFile(new URL('node_modules/jetbrains-mono/fonts/webfonts/JetBrainsMono-Bold.woff2', root)),
};

const FONT_META = {
  'Display-600': { family: 'Display', weight: 600 },
  'Display-700': { family: 'Display', weight: 700 },
  'Sans-400': { family: 'Sans', weight: 400 },
  'Sans-500': { family: 'Sans', weight: 500 },
  'Sans-600': { family: 'Sans', weight: 600 },
  'Mono-400': { family: 'Mono', weight: 400 },
  'Mono-700': { family: 'Mono', weight: 700 },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Number(n.toFixed(2));
const fmt = (n) => n.toLocaleString('en-US');

function wrap(value, max, lines) {
  const out = [''];
  for (const word of String(value).split(/\s+/)) {
    const last = out[out.length - 1];
    if (!last) out[out.length - 1] = word;
    else if (last.length + 1 + word.length <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  if (out.length > lines) {
    out.splice(lines - 1, Infinity, `${out[lines - 1].slice(0, Math.max(0, max - 1))}…`);
  }
  return out;
}

function card(w, h, { transparent = false, radius = 20, cycle = 10 } = {}) {
  const used = Object.fromEntries(Object.keys(fontFiles).map((k) => [k, new Set()]));
  const c = {
    w,
    h,
    cycle,
    body: [],
    defs: [],
    css: [],
    add: (s) => c.body.push(s),
    rect(x, y, width, height, fill, extra = '', r = 6) {
      return `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="${r}" fill="${fill}"${extra}/>`;
    },
    line(x1, y1, x2, y2, stroke = THEME.border, width = 1, extra = '') {
      return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
    },
    text(x, y, value, { font = 'Sans-400', size = 16, fill = THEME.text, anchor = 'start', tracking = '', extra = '' } = {}) {
      const str = String(value);
      for (const ch of str) used[font].add(ch);
      const { family, weight } = FONT_META[font];
      const ls = tracking ? ` letter-spacing="${tracking}"` : '';
      return `<text x="${num(x)}" y="${num(y)}" font-family="${family},system-ui,sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${ls}${extra}>${esc(str)}</text>`;
    },
    anim: (name, delay, cls = '') => ` class="a ${name}${cls}" style="animation-delay:${num(delay)}s"`,
    async finish(label) {
      const faces = [];
      for (const [key, chars] of Object.entries(used)) {
        if (!chars.size) continue;
        const { family, weight } = FONT_META[key];
        const sub = await subsetFont(fontFiles[key], [...chars].join(''), { targetFormat: 'woff2' });
        faces.push(`@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${sub.toString('base64')}) format('woff2')}`);
      }
      const shell = transparent
        ? ''
        : `<defs>
<linearGradient id="topEdge_${w}_${h}" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="${THEME.borderTop}"/><stop offset="22%" stop-color="${THEME.border}"/><stop offset="100%" stop-color="${THEME.border}"/></linearGradient>
${c.defs.join('')}
</defs>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="${radius}" fill="${THEME.surface}" stroke="url(#topEdge_${w}_${h})" stroke-width="1"/>`;
      const rawDefs = transparent && c.defs.length ? `<defs>${c.defs.join('')}</defs>` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>${faces.join('')}
text{white-space:pre}
.a{animation-duration:${cycle}s;animation-iteration-count:infinite;animation-timing-function:ease-in-out;transform-box:fill-box;transform-origin:center}
.pulse{animation-name:pulse}.wave{animation-name:wave}.glow{animation-name:glow}.streakHi{animation-name:streakHi}.eqBar{animation-name:eqBar}.radar{animation-name:radar}.spec{animation-name:spec}
@keyframes pulse{0%,100%{opacity:.6;transform:scale(.92)}20%,42%{opacity:1;transform:scale(1.14)}}
@keyframes wave{0%,100%{opacity:.42;transform:scaleY(.72)}18%,42%{opacity:1;transform:scaleY(1.12)}}
@keyframes eqBar{0%,100%{opacity:.38;transform:scaleY(.75)}14%,48%{opacity:1;transform:scaleY(1.06)}}
@keyframes radar{0%,100%{opacity:.48;transform:scale(.84)}16%,34%{opacity:1;transform:scale(1.14)}}
@keyframes spec{0%,100%{opacity:.42;transform:scaleY(.45)}22%,40%{opacity:1;transform:scaleY(1.35)}}
@keyframes glow{0%,100%{opacity:.52;transform:scale(.95)}18%,38%{opacity:1;transform:scale(1.08)}}
@keyframes streakHi{0%,100%{opacity:.28;transform:scale(.92)}14%,44%{opacity:1;transform:scale(1.18)}}
${c.css.join('\n')}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${rawDefs}${shell}
${c.body.join('\n')}
</svg>
`;
    },
  };
  return c;
}

/* ---------- icons ---------- */

const CUSTOM_ICONS = {
  sql: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/>',
  'power bi': '<rect x="3" y="13" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>',
  'google apps script': '<path d="M12 2L4 7v10l8 5 8-5V7l-8-5z"/><path d="M9 12l2 2 4-4"/>',
  powershell: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 9l4 3-4 3M13 15h4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/>',
  email: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>',
  arrow: '<path d="M7 17L17 7M9 7h8v8"/>',
  generic: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>',
};

const SLUGS = {
  'node.js': 'nodedotjs',
  'next.js': 'nextdotjs',
  'tailwind css': 'tailwindcss',
  'three.js': 'threedotjs',
  java: 'openjdk',
  'vue.js': 'vuedotjs',
};

function logo(name, x, y, size, colour) {
  const key = name.toLowerCase();
  if (CUSTOM_ICONS[key]) {
    return `<svg x="${num(x)}" y="${num(y)}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${CUSTOM_ICONS[key]}</svg>`;
  }
  const slug = SLUGS[key] ?? key.replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/[^a-z0-9]/g, '');
  const icon = icons[`si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`];
  const open = `<svg x="${num(x)}" y="${num(y)}" width="${size}" height="${size}" viewBox="0 0 24 24"`;
  if (icon) return `${open} fill="${colour}"><path d="${icon.path}"/></svg>`;
  return `${open} fill="none" stroke="${colour}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${CUSTOM_ICONS.generic}</svg>`;
}

/* ---------- 1. hero header (always legible + kinetic shimmer & live analytics signal) ---------- */

function header() {
  const c = card(1280, 344, { radius: 22, cycle: 10 });
  c.defs.push(
    `<radialGradient id="glowL" cx="16%" cy="18%" r="55%"><stop offset="0%" stop-color="${THEME.cyan}" stop-opacity="0.12"/><stop offset="100%" stop-color="${THEME.cyan}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="glowR" cx="86%" cy="80%" r="48%"><stop offset="0%" stop-color="${THEME.pink}" stop-opacity="0.09"/><stop offset="100%" stop-color="${THEME.pink}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="accentRule" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stop-color="${THEME.cyan}"/><stop offset="55%" stop-color="${THEME.pink}"/><stop offset="100%" stop-color="${THEME.gold}"/></linearGradient>`,
    `<linearGradient id="shimmer" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stop-color="#fff" stop-opacity="0"/><stop offset="50%" stop-color="${THEME.cyan}" stop-opacity="0.38"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
    `<linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="${THEME.cyan}" stop-opacity="0.24"/><stop offset="100%" stop-color="${THEME.cyan}" stop-opacity="0.02"/></linearGradient>`,
    `<clipPath id="hdrClip"><rect x="1" y="1" width="1278" height="342" rx="21"/></clipPath>`,
    `<clipPath id="chartClip"><rect x="812" y="96" width="396" height="122" rx="8"/></clipPath>`,
  );
  c.css.push(
    '.sweepName{animation:sweepName 7s ease-in-out infinite}',
    '@keyframes sweepName{0%,12%{transform:translateX(-160px);opacity:0}25%{opacity:1}55%{transform:translateX(560px);opacity:1}65%,100%{transform:translateX(560px);opacity:0}}',
    '.traceCurve{stroke-dasharray:95 440;animation:traceCurve 4.2s linear infinite}',
    '@keyframes traceCurve{0%{stroke-dashoffset:95}100%{stroke-dashoffset:-440}}',
    '.traceSub{stroke-dasharray:80 420;animation:traceSub 5.2s linear infinite}',
    '@keyframes traceSub{0%{stroke-dashoffset:80}100%{stroke-dashoffset:-420}}',
    '.scanLine{animation:scanLine 4.2s linear infinite}',
    '@keyframes scanLine{0%{transform:translateX(0);opacity:0}10%,90%{opacity:.65}100%{transform:translateX(396px);opacity:0}}',
    '.histBar{transform-box:fill-box;transform-origin:bottom center;animation:histBar 3.6s ease-in-out infinite}',
    '@keyframes histBar{0%,100%{transform:scaleY(.55);opacity:.3}45%{transform:scaleY(1.15);opacity:.72}}',
  );

  c.add(`<g clip-path="url(#hdrClip)"><rect x="0" y="0" width="1280" height="344" fill="url(#glowL)"/><rect x="0" y="0" width="1280" height="344" fill="url(#glowR)"/></g>`);

  // Left: always crisp display typography + shimmer pass
  c.add(c.text(52, 58, `${config.handle.toUpperCase()}  ·  ${config.location.toUpperCase()}`, { font: 'Mono-400', size: 12, fill: THEME.muted, tracking: '2.2' }));
  c.add(c.text(50, 126, config.name, { font: 'Display-700', size: 54, fill: THEME.text, tracking: '-1.5' }));
  c.add(c.rect(52, 146, 210, 3, 'url(#accentRule)', '', 1.5));
  c.add(c.text(52, 192, config.role, { font: 'Display-600', size: 22, fill: THEME.text, tracking: '-0.3' }));

  const bioLines = wrap(config.bio, 64, 3);
  bioLines.forEach((line, i) => {
    c.add(c.text(52, 230 + i * 26, line, { font: 'Sans-400', size: 16, fill: THEME.sub }));
  });

  // Right: Kinetic Analytics Signal Card
  const px = 788;
  const py = 36;
  const pw = 444;
  const ph = 272;
  c.add(c.rect(px, py, pw, ph, THEME.surfaceSubtle, ` stroke="${THEME.border}" stroke-width="1"`, 18));

  c.add(c.text(px + 24, py + 32, 'SALES & DATA SYSTEMS', { font: 'Mono-400', size: 11.5, fill: THEME.muted, tracking: '1.6' }));
  c.add(`<circle cx="${px + pw - 96}" cy="${py + 28}" r="4" fill="${THEME.gold}"${c.anim('pulse', 0)}/>`);
  c.add(c.text(px + pw - 24, py + 32, 'ANALYST', { font: 'Mono-700', size: 11.5, fill: THEME.gold, anchor: 'end', tracking: '1.4' }));

  [124, 158, 192].forEach((gy) => {
    c.add(c.line(px + 24, gy, px + pw - 24, gy, THEME.border, 1, ' stroke-dasharray="3 5" opacity="0.7"'));
  });
  c.add(c.line(px + 24, 134, px + pw - 24, 134, THEME.gold, 1, ' stroke-dasharray="4 4" opacity="0.45"'));

  const areaD = `M812 204 C856 196, 876 176, 916 172 C956 168, 976 142, 1020 144 C1064 146, 1084 114, 1130 116 C1168 118, 1188 104, 1208 102 L1208 218 L812 218 Z`;
  const curveD = `M812 204 C856 196, 876 176, 916 172 C956 168, 976 142, 1020 144 C1064 146, 1084 114, 1130 116 C1168 118, 1188 104, 1208 102`;
  const subCurveD = `M812 210 C862 206, 888 190, 926 192 C968 194, 996 174, 1040 166 C1084 158, 1114 148, 1156 138 C1180 132, 1196 128, 1208 126`;

  c.add(`<g clip-path="url(#chartClip)">`);
  c.add(`<path d="${areaD}" fill="url(#areaFill)"/>`);
  // Live micro-volume histogram bars along chart floor
  const volH = [14, 22, 18, 28, 20, 34, 24, 38, 30, 44, 32, 48, 36, 52, 42, 56, 46, 62, 54, 68];
  volH.forEach((vh, vi) => {
    const bx = 816 + vi * 19.6;
    c.add(`<rect x="${num(bx)}" y="${218 - vh}" width="10" height="${vh}" rx="2" fill="${vi % 3 === 0 ? THEME.pink : THEME.cyan}" class="histBar" style="animation-delay:${num(vi * 0.14)}s"/>`);
  });
  c.add(`<path d="${subCurveD}" fill="none" stroke="${THEME.pink}" stroke-width="2" stroke-linecap="round" opacity="0.72"/>`);
  c.add(`<path d="${subCurveD}" fill="none" stroke="#FFE4EE" stroke-width="2.2" stroke-linecap="round" class="traceSub"/>`);
  c.add(`<path d="${curveD}" fill="none" stroke="${THEME.cyan}" stroke-width="2.5" stroke-linecap="round" opacity="0.62"/>`);
  c.add(`<path d="${curveD}" fill="none" stroke="#FFFFFF" stroke-width="2.75" stroke-linecap="round" class="traceCurve"/>`);
  c.add(`<rect x="812" y="96" width="2" height="122" fill="${THEME.cyan}" class="scanLine"/>`);
  c.add(`</g>`);

  [
    [916, 172, 0.4, THEME.cyan],
    [1020, 144, 1.8, THEME.pink],
    [1130, 116, 3.2, THEME.cyan],
    [1208, 102, 4.6, THEME.gold],
  ].forEach(([nx, ny, dly, col]) => {
    c.add(`<circle cx="${nx}" cy="${ny}" r="4.5" fill="${THEME.surfaceSubtle}" stroke="${col}" stroke-width="2.2"${c.anim('pulse', dly)}/>`);
  });

  c.add(c.line(px + 24, 232, px + pw - 24, 232, THEME.border, 1));
  [
    ['TARGET', config.targetRole, THEME.gold, 24],
    ['REPOS', fmt(data.stats.repos), THEME.cyan, 250],
    ['CONTRIBS', fmt(data.total), THEME.pink, 342],
  ].forEach(([lbl, val, col, ox], i) => {
    c.add(c.text(px + ox, 258, lbl, { font: 'Mono-400', size: 10.5, fill: THEME.muted, tracking: '1.4' }));
    c.add(c.text(px + ox, 282, val, { font: i === 0 ? 'Display-600' : 'Mono-700', size: i === 0 ? 15.5 : 17, fill: col }));
  });

  c.add(`<g clip-path="url(#hdrClip)"><rect x="40" y="72" width="130" height="72" fill="url(#shimmer)" class="sweepName"/></g>`);

  return c.finish(`${config.name}: ${config.role}`);
}

/* ---------- 2. focus & background (always legible + traveling cross beam + sequential dot pulse) ---------- */

function about() {
  const c = card(1280, 260, { radius: 20, cycle: 10 });
  c.css.push(
    '.crossH{stroke-dasharray:200 1200;animation:crossH 8s linear infinite}',
    '@keyframes crossH{0%{stroke-dashoffset:200}100%{stroke-dashoffset:-1200}}',
  );

  c.add(c.text(40, 48, 'Focus & Background', { font: 'Display-600', size: 22, fill: THEME.text, tracking: '-0.4' }));
  c.add(c.text(1240, 46, '4 PILLARS', { font: 'Mono-400', size: 12, fill: THEME.muted, anchor: 'end', tracking: '1.6' }));
  c.add(c.line(40, 68, 1240, 68, THEME.border, 1));

  c.add(c.line(640, 88, 640, 232, THEME.border, 1));
  c.add(c.line(40, 160, 1240, 160, THEME.border, 1));
  c.add(c.line(40, 160, 1240, 160, THEME.cyan, 1.5, ' class="crossH"'));

  const accentMap = { cyan: THEME.cyan, pink: THEME.pink, gold: THEME.gold };
  config.focusPillars.slice(0, 4).forEach((item, i) => {
    const colIdx = i % 2;
    const rowIdx = Math.floor(i / 2);
    const x = colIdx === 0 ? 40 : 668;
    const y = rowIdx === 0 ? 104 : 196;
    const col = accentMap[item.accent] ?? THEME.cyan;
    c.add(`<circle cx="${x + 5}" cy="${y - 5}" r="4.5" fill="${col}"${c.anim('pulse', i * 1.2)}/>`);
    c.add(c.text(x + 20, y, item.title, { font: 'Display-600', size: 17, fill: THEME.text, tracking: '-0.2' }));
    c.add(c.text(x + 20, y + 26, item.detail, { font: 'Sans-400', size: 15, fill: THEME.sub }));
  });

  return c.finish(`Focus & Background: ${config.focusPillars.map((p) => p.title).join(', ')}`);
}

/* ---------- 3. core stack (always legible + sequential luminous wave across tiles) ---------- */

function stack() {
  const tools = config.stack.slice(0, 16);
  const rows = Math.ceil(tools.length / 8);
  const c = card(1280, 96 + rows * 124, { radius: 20, cycle: 10 });
  c.add(c.text(40, 48, 'Core Stack', { font: 'Display-600', size: 22, fill: THEME.text, tracking: '-0.4' }));
  c.add(c.text(1240, 46, `${tools.length} TOOLS`, { font: 'Mono-400', size: 12, fill: THEME.muted, anchor: 'end', tracking: '1.6' }));

  const accents = [THEME.cyan, THEME.pink, THEME.gold, THEME.blue];
  tools.forEach((name, i) => {
    const x = 40 + (i % 8) * 151.5;
    const y = 74 + Math.floor(i / 8) * 122;
    const col = accents[i % accents.length];
    c.add(c.rect(x, y, 139, 108, THEME.surfaceSubtle, ` stroke="${THEME.border}" stroke-width="1"`, 14));
    c.add(c.rect(x + 24, y + 0.5, 91, 2, col, c.anim('glow', i * 0.35), 1));
    c.add(`<g${c.anim('glow', i * 0.35)}>${logo(name, x + 51.5, y + 22, 36, '#E2E8F0')}</g>`);
    const display = name === 'Google Apps Script' ? 'Apps Script' : name;
    c.add(c.text(x + 69.5, y + 84, display, { font: 'Sans-500', size: display.length > 11 ? 12.5 : 13.5, fill: THEME.sub, anchor: 'middle' }));
  });

  return c.finish(`Core Stack: ${tools.join(', ')}`);
}

/* ---------- 4. activity overview (always-visible equalizer wells with rhythmic pulse) ---------- */

function stats() {
  const c = card(630, 330, { radius: 20, cycle: 4.5 });
  c.css.push(
    '.peakFloat{animation:peakFloat 4.5s ease-in-out infinite}',
    '@keyframes peakFloat{0%,100%{transform:translateY(0);opacity:.75}45%{transform:translateY(-5px);opacity:1}}',
  );
  c.add(c.text(36, 46, 'Activity Overview', { font: 'Display-600', size: 21, fill: THEME.text, tracking: '-0.4' }));
  if (data.sample) c.add(c.text(594, 44, 'SAMPLE', { font: 'Mono-400', size: 11, fill: THEME.gold, anchor: 'end', tracking: '1.4' }));

  const items = [
    ['Commits', data.stats.commits, THEME.cyan],
    ['Repos', data.stats.repos, THEME.gold],
    ['Stars', data.stats.stars, THEME.pink],
    ['PRs', data.stats.pullRequests, THEME.blue],
    ['Issues', data.stats.issues, THEME.sub],
  ];
  const max = Math.max(1, ...items.map(([, v]) => v));

  items.forEach(([label, value, col], i) => {
    const x = 36 + i * 114;
    const segments = value ? Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * 9)) : 0;
    c.add(c.rect(x, 76, 100, 198, THEME.well, ` stroke="${THEME.border}" stroke-width="1"`, 12));

    for (let b = 0; b < 9; b++) {
      const sy = 248 - b * 17;
      const active = b < segments;
      c.add(c.rect(x + 14, sy, 72, 11, active ? col : THEME.sq[0], active ? c.anim('eqBar', i * 0.25 + b * 0.12) : '', 4));
    }

    if (segments > 0) {
      const capY = 248 - (segments - 1) * 17 - 7;
      c.add(`<rect x="${x + 18}" y="${capY}" width="64" height="3" rx="1.5" fill="#FFFFFF" class="peakFloat" style="animation-delay:${num(i * 0.25)}s"/>`);
    }

    c.add(c.text(x + 50, 248 - segments * 17 - 8, fmt(value), { font: 'Mono-700', size: 18, fill: value ? THEME.text : THEME.muted, anchor: 'middle' }));
    c.add(c.text(x + 50, 302, label, { font: 'Sans-500', size: 13.5, fill: THEME.sub, anchor: 'middle' }));
  });

  return c.finish(`Activity Overview: ${items.map(([l, v]) => `${v} ${l}`).join(', ')}`);
}

/* ---------- 5. languages (always-visible 10x10 rounded matrix with diagonal shimmer) ---------- */

function languageShares() {
  const sorted = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((sum, [, v]) => sum + v, 0);
  if (rest) top.push(['Other', rest]);
  const total = top.reduce((sum, [, v]) => sum + v, 0);
  if (!total) return [];
  const shares = top.map(([name, v]) => ({ name, exact: (v / total) * 100, squares: Math.floor((v / total) * 100) }));
  const left = 100 - shares.reduce((sum, s) => sum + s.squares, 0);
  [...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, left).forEach((s) => s.squares++);
  return shares;
}

function languages() {
  const c = card(630, 330, { radius: 20, cycle: 4.8 });
  c.add(c.text(36, 46, 'Languages', { font: 'Display-600', size: 21, fill: THEME.text, tracking: '-0.4' }));
  const shares = languageShares();
  const colours = THEME.lang;
  const squares = shares.flatMap((s, i) => Array(s.squares).fill(colours[i % colours.length]));

  for (let i = 0; i < 100; i++) {
    const colIdx = i % 10;
    const rowIdx = Math.floor(i / 10);
    const x = 36 + colIdx * 23.5;
    const y = 76 + rowIdx * 22.5;
    c.add(c.rect(x, y, 18, 18, squares[i] ?? THEME.well, squares[i] ? c.anim('radar', (colIdx + rowIdx) * 0.14) : '', 5));
  }

  shares.forEach((s, i) => {
    const y = 96 + i * 38;
    const col = colours[i % colours.length];
    c.add(`<circle cx="316" cy="${y - 5}" r="5" fill="${col}"${c.anim('pulse', i * 0.35)}/>`);
    c.add(c.text(332, y, s.name.length > 14 ? `${s.name.slice(0, 13)}…` : s.name, { font: 'Sans-500', size: 15, fill: THEME.text }));
    c.add(c.text(594, y, s.exact < 1 ? '<1%' : `${Math.round(s.exact)}%`, { font: 'Mono-700', size: 14.5, fill: THEME.sub, anchor: 'end' }));
  });

  if (!shares.length) c.add(c.text(316, 175, 'No language data yet', { font: 'Sans-400', size: 15, fill: THEME.sub }));
  return c.finish(`Languages: ${shares.map((s) => `${s.name} ${Math.round(s.exact)}%`).join(', ')}`);
}

/* ---------- 6. contribution heatmap (always-visible grid + cyan ripple + gold/rose longest streak tracer) ---------- */

function streaks() {
  const days = data.weeks.flat();
  let longest = [];
  let run = [];
  for (const day of days) {
    run = day.count ? [...run, day] : [];
    if (run.length > longest.length) longest = run;
  }
  const past = days.at(-1)?.count ? days : days.slice(0, -1);
  let start = past.length;
  while (start && past[start - 1].count) start--;
  return { longest, current: past.slice(start) };
}

function streak() {
  const T = 7.5;
  const c = card(1280, 298, { radius: 20, cycle: T });
  const { longest, current } = streaks();
  const inLongest = new Set(longest.map((d) => d.date));

  const sweepStart = 24;
  const sweepDist = 1230;
  const sweepFrac = 0.76;

  c.defs.push(
    `<linearGradient id="scanTrail" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stop-color="${THEME.cyan}" stop-opacity="0"/><stop offset="70%" stop-color="${THEME.cyan}" stop-opacity="0.18"/><stop offset="100%" stop-color="${THEME.cyan}" stop-opacity="0.48"/></linearGradient>`,
    `<clipPath id="streakScanClip"><rect x="30" y="90" width="1220" height="162" rx="6"/></clipPath>`,
  );

  c.css.push(
    `.sonarSweep{animation:sonarSweep ${T}s linear infinite}`,
    `@keyframes sonarSweep{0%{transform:translateX(0);opacity:0}2%{opacity:.95}75%{opacity:.95}76%{transform:translateX(${sweepDist}px);opacity:.95}80%,100%{transform:translateX(${sweepDist}px);opacity:0}}`,
    `.sc{animation-duration:${T}s;animation-iteration-count:infinite;animation-timing-function:linear;transform-box:fill-box;transform-origin:center}`,
    '.sc1{animation-name:sc1}.sc2{animation-name:sc2}.sc3{animation-name:sc3}.sc4{animation-name:sc4}.scSt{animation-name:scSt}',
    '@keyframes sc1{0%,24%,100%{opacity:.05;transform:scale(1)}1.5%{opacity:.52;transform:scale(1.01)}7%{opacity:.34}15%{opacity:.14}}',
    '@keyframes sc2{0%,24%,100%{opacity:.07;transform:scale(1)}1.5%{opacity:.74;transform:scale(1.04)}7%{opacity:.48}16%{opacity:.20}}',
    '@keyframes sc3{0%,24%,100%{opacity:.09;transform:scale(1)}1.5%{opacity:.92;transform:scale(1.08)}7%{opacity:.62}17%{opacity:.26}}',
    '@keyframes sc4{0%,24%,100%{opacity:.11;transform:scale(1)}1.5%{opacity:1;transform:scale(1.14)}7%{opacity:.72}18%{opacity:.32}}',
    '@keyframes scSt{0%,24%,100%{opacity:.12;transform:scale(1)}1.5%{opacity:1;transform:scale(1.15)}7%{opacity:.74}18%{opacity:.34}}',
  );

  c.add(c.text(40, 48, 'Contributions', { font: 'Display-600', size: 22, fill: THEME.text, tracking: '-0.4' }));
  c.add(c.text(1240, 46, `${fmt(data.total)} IN LAST YEAR  ·  LONGEST ${longest.length}D  ·  CURRENT ${current.length}D`, { font: 'Mono-400', size: 12, fill: THEME.sub, anchor: 'end', tracking: '1.2' }));

  const gridX = 40;
  const gridY = 98;
  const stepX = 22.8;
  const stepY = 21;

  data.weeks.forEach((week, w) => {
    const first = new Date(`${week[0].date}T00:00:00Z`);
    if (w && first.getUTCDate() <= 7 && w < data.weeks.length - 2) {
      c.add(c.text(gridX + w * stepX, 82, first.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), { font: 'Sans-500', size: 12, fill: THEME.muted }));
    }
    const cellX = gridX + w * stepX;
    const tHit = ((cellX + 4 - sweepStart) / sweepDist) * (sweepFrac * T);
    const delay = -(T - tHit);

    for (const d of week) {
      const dayIdx = new Date(`${d.date}T00:00:00Z`).getUTCDay();
      const y = gridY + dayIdx * stepY;
      // Quiet base square so unlit cells stay grounded in the dark grid
      c.add(c.rect(cellX, y, 16, 16, THEME.sq[0], '', 3.5));
      if (inLongest.has(d.date)) {
        c.add(c.rect(cellX, y, 16, 16, THEME.pink, ` stroke="${THEME.gold}" stroke-width="1.5" class="sc scSt" style="animation-delay:${num(delay)}s"`, 3.5));
      } else if (d.level > 0) {
        c.add(c.rect(cellX, y, 16, 16, THEME.sq[d.level], ` class="sc sc${d.level}" style="animation-delay:${num(delay)}s"`, 3.5));
      }
    }
  });
  c.add(`<g clip-path="url(#streakScanClip)"><g class="sonarSweep"><rect x="${sweepStart - 34}" y="94" width="34" height="152" rx="4" fill="url(#scanTrail)"/><rect x="${sweepStart - 1}" y="94" width="2.5" height="152" rx="1.25" fill="${THEME.cyan}"/></g></g>`);

  c.add(c.text(40, 268, 'Scanner lights up active days by intensity · Rose cells mark the longest streak', { font: 'Sans-400', size: 12.5, fill: THEME.muted }));
  c.add(c.text(1062, 268, 'Less', { font: 'Sans-400', size: 12, fill: THEME.muted }));
  THEME.sq.forEach((col, i) => {
    c.add(c.rect(1098 + i * 20, 256, 14, 14, col, '', 3));
  });
  c.add(c.text(1204, 268, 'More', { font: 'Sans-400', size: 12, fill: THEME.muted }));

  return c.finish(`${fmt(data.total)} contributions, longest streak ${longest.length} days`);
}

/* ---------- 7. selected work (always-visible bento + traveling edge beam) ---------- */

function projectsHeading() {
  const c = card(1280, 48, { transparent: true, cycle: 8 });
  c.add(c.text(8, 33, 'Selected Work', { font: 'Display-600', size: 22, fill: THEME.text, tracking: '-0.4' }));
  const ramp = [THEME.cyan, THEME.pink, THEME.gold];
  for (let i = 0; i < 12; i++) {
    c.add(c.rect(1040 + i * 19, 19, 12, 12, ramp[i % ramp.length], c.anim('pulse', i * 0.22), 3));
  }
  return c.finish('Selected Work');
}

const LANGUAGE_COLOURS = {
  TypeScript: THEME.cyan,
  Python: THEME.gold,
  JavaScript: THEME.pink,
};

function project(p, idx) {
  const c = card(630, 236, { radius: 20, cycle: 10 });
  const langCol = LANGUAGE_COLOURS[p.language] ?? THEME.cyan;
  c.defs.push(
    `<linearGradient id="projBeam_${idx}" x1="0" x2="1" y1="0" y2="0"><stop offset="0%" stop-color="${langCol}" stop-opacity="0"/><stop offset="50%" stop-color="${langCol}" stop-opacity="0.9"/><stop offset="100%" stop-color="${langCol}" stop-opacity="0"/></linearGradient>`,
    `<clipPath id="projClip_${idx}"><rect x="1" y="1" width="628" height="234" rx="19"/></clipPath>`,
  );
  c.css.push(
    `.beam_${idx}{animation:beam_${idx} 10s linear infinite}`,
    `@keyframes beam_${idx}{0%,${idx * 10}%{transform:translateX(-220px);opacity:0}${8 + idx * 10}%{opacity:1}${36 + idx * 10}%{transform:translateX(660px);opacity:1}${44 + idx * 10}%,100%{transform:translateX(660px);opacity:0}}`,
  );

  c.add(`<g clip-path="url(#projClip_${idx})"><rect x="0" y="0.5" width="220" height="2.5" fill="url(#projBeam_${idx})" class="beam_${idx}"/></g>`);

  const titleSize = Math.min(20, Math.floor(500 / (p.name.length * 0.56)));
  c.add(c.text(36, 48, p.name, { font: 'Display-600', size: titleSize, fill: THEME.text, tracking: '-0.3' }));
  c.add(logo('arrow', 576, 28, 18, THEME.muted));

  wrap(p.description, 52, 3).forEach((line, i) => {
    c.add(c.text(36, 86 + i * 25, line, { font: 'Sans-400', size: 15, fill: THEME.sub }));
  });

  c.add(`<circle cx="42" cy="194" r="4.5" fill="${langCol}"${c.anim('pulse', idx * 0.6)}/>`);
  c.add(c.text(56, 199, p.language, { font: 'Sans-500', size: 14, fill: THEME.text }));

  let tx = 594;
  [...p.tags].slice(0, 3).reverse().forEach((tag) => {
    const w = tag.length * 7.8 + 24;
    tx -= w;
    c.add(c.rect(tx, 180, w, 28, THEME.surfaceSubtle, ` stroke="${THEME.border}" stroke-width="1"`, 14));
    c.add(c.text(tx + w / 2, 198, tag, { font: 'Sans-500', size: 12.5, fill: THEME.sub, anchor: 'middle' }));
    tx -= 8;
  });

  return c.finish(`${p.name}: ${p.description}`);
}

/* ---------- 8. connect & kinetic outro bar ---------- */

function linkCard(item, index, width) {
  const accents = [THEME.cyan, THEME.pink, THEME.gold];
  const col = accents[index % accents.length];
  const c = card(width, 76, { radius: 16, cycle: 8 });
  const contentWidth = 30 + item.label.length * 10.5;
  const x = (width - contentWidth) / 2;
  c.add(`<g${c.anim('pulse', index * 0.8)}>${logo(item.key, x, 27, 22, col)}</g>`);
  c.add(c.text(x + 32, 44, item.label, { font: 'Display-600', size: 17, fill: THEME.text }));
  return c.finish(item.label);
}

function footer() {
  const c = card(1280, 108, { transparent: true, cycle: 4.5 });
  const ramp = [THEME.cyan, THEME.blue, THEME.pink, THEME.gold];
  c.add(c.line(8, 14, 1272, 14, THEME.border, 1));
  for (let i = 0; i < 64; i++) {
    const x = 8 + i * 19.8;
    const col = ramp[Math.floor(i / 16)];
    c.add(c.rect(x, 30, 12, 14, col, c.anim('spec', i * 0.055), 3));
  }
  c.add(c.text(8, 76, `${config.name}  ·  ${config.targetRole}`, { font: 'Sans-500', size: 13.5, fill: THEME.sub }));
  c.add(c.text(1272, 76, `github.com/${config.username}  ·  synced daily`, { font: 'Mono-400', size: 12, fill: THEME.muted, anchor: 'end' }));
  return c.finish(`${config.name}: ${config.targetRole}`);
}

/* ---------- write cards + unified dark README.md ---------- */

const links = config.links ?? [];
const linkWidth = Math.floor((1280 - Math.max(0, links.length - 1) * 16) / Math.max(1, links.length));

const cards = [
  ['header', header],
  ['about', about],
  ['stack', stack],
  ['stats', stats],
  ['languages', languages],
  ['streak', streak],
  ['projects', projectsHeading],
  ...config.projects.slice(0, 4).map((p, i) => [`project-${i + 1}`, () => project(p, i)]),
  ...links.map((item, i) => [`link-${item.key}`, () => linkCard(item, i, linkWidth)]),
  ['footer', footer],
];

const outDir = new URL('profile/cards/', root);
await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const labels = {};
for (const [name, draw] of cards) {
  const svg = await draw();
  labels[name] = svg.match(/aria-label="([^"]*)"/)[1];
  await writeFile(new URL(`${name}.svg`, outDir), svg);
}

const img = (name, width) => `<img src="profile/cards/${name}.svg" width="${width}" alt="${labels[name]}">`;
const linked = (name, width, url) => (url ? `<a href="${esc(url)}">${img(name, width)}</a>` : img(name, width));
const row = (...items) => `<p align="center">\n${items.join('\n')}\n</p>`;

const projects = config.projects.slice(0, 4).map((p, i) => linked(`project-${i + 1}`, '49.4%', p.url));
const projectRows = [];
for (let i = 0; i < projects.length; i += 2) projectRows.push(row(...projects.slice(i, i + 2)));

const linkPct = `${Number((98.8 / Math.max(1, links.length)).toFixed(1))}%`;

const readme = [
  '<!-- Generated by profile/render.mjs. Edit profile/config.json, not this file. -->',
  row(img('header', '100%')),
  row(img('about', '100%')),
  row(img('stack', '100%')),
  row(img('stats', '49.4%'), img('languages', '49.4%')),
  row(img('streak', '100%')),
  row(img('projects', '100%')),
  ...projectRows,
  row(...links.map((item) => linked(`link-${item.key}`, linkPct, item.url))),
  row(img('footer', '100%')),
].join('\n\n');

await writeFile(new URL('README.md', root), `${readme}\n`);
console.log(`Rendered ${cards.length} kinetic dark SVG cards and README.md.`);
