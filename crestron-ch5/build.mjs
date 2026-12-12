// Builds the Crestron touch panel (CH5 / HTML5) version of the bedside Room Control.
//
// The iPad Room Control in ../index.html stays the single source of truth and is never edited:
// this script copies its styles and its Room Control code into a stand-alone 1280 x 800 panel
// project, adds a small host (room state, scenes, languages) and a bridge to the Crestron
// processor (CrComLib joins), and writes two ready-to-archive folders:
//   dist/crestron  joins to the room processor (production)
//   dist/demo      shares the live demo state with the iPad, reception and engineering screens
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'index.html'), 'utf8');
const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const joins = JSON.parse(readFileSync(join(here, 'joins.json'), 'utf8'));
const fail = m => { console.error('build: ' + m); process.exit(1); };

/* ---------- 1. take the pieces from the iPad app ---------- */
const styles = [...src.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const main = scripts.find(s => s.includes('function freshRoom'));
let rc = scripts.find(s => s.includes('/* Room Control tablet'));
if (!main || !rc || !styles) fail('could not find the app styles, main script or Room Control script in ../index.html');

// Copy one top-level statement (const X=..., function f(){...}) by matching brackets.
function grab(code, start) {
  const i = code.indexOf(start);
  if (i < 0) fail('missing in main script: ' + start);
  let d = 0, q = null, k = i;
  for (; k < code.length; k++) {
    const c = code[k];
    if (q) { if (c === '\\') { k++; continue } if (c === q) q = null; continue }
    if (c === '"' || c === "'" || c === '`') { q = c; continue }
    if ('([{'.includes(c)) d++;
    else if (')]}'.includes(c)) { d--; if (d === 0 && c === '}' && start.startsWith('function')) return code.slice(i, k + 1) }
    else if (c === ';' && d === 0) return code.slice(i, k + 1);
  }
  fail('unterminated: ' + start);
}
const shared = ['const ZONES=', 'const L=', 'const SCENES=', 'const T=', 'function freshRoom'].map(s => grab(main, s)).join('\n');

// Small, assertion-checked patches to the copied Room Control code (the iPad file is untouched):
function patch(from, to) { if (rc.split(from).length !== 2) fail('patch target not found once: ' + from.slice(0, 60)); rc = rc.replace(from, to) }
// On a real panel the processor reports area temperatures; stop the built-in temperature simulation there.
patch('setInterval(()=>{const r=R();let ch=false;ZN.forEach(', 'setInterval(()=>{if(window.CH5_LIVE)return;const r=R();let ch=false;ZN.forEach(');
// ...and the processor reports curtain positions while they move.
patch('setInterval(()=>{const r=R();if(!r.cm)return;', 'setInterval(()=>{if(window.CH5_LIVE)return;const r=R();if(!r.cm)return;');
// Requests and acknowledgements name the device they came from.
rc = rc.split('bedside iPad').join('bedside touch panel');
// The panel fills the screen: no "back to guest panel" or "full panel" links.
patch("if(d.page==='full'){location.hash='#suite';return}", "if(d.page==='full'){return}");
// Panel sizing replaces the iPad's own 4:3 fit (see fitJs below).
patch("function fit(){const root=$('rcRoot')", "function fit(){if(window.CH5_FIT)return window.CH5_FIT();const root=$('rcRoot')");

/* ---------- 2. panel page ---------- */
const fontFaces = [['Jost', 'jost', [300, 400, 500, 600]], ['Cormorant Garamond', 'cormorant-garamond', [500, 600]]]
  .flatMap(([fam, id, ws]) => ws.map(w => `@font-face{font-family:'${fam}';font-style:normal;font-weight:${w};font-display:block;src:url(fonts/${id}-latin-${w}-normal.woff2) format('woff2')}`)).join('\n');

const panelCss = `
html,body{margin:0;width:100%;height:100%;background:#070707;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
body>*:not(#rcRoot):not(#langpick):not(#ch5status){display:none!important}
#rcRoot{position:fixed;left:0;top:0;width:100vw;height:100vh;overflow:hidden;background:radial-gradient(120% 90% at 85% 45%,#1d1810 0%,#0d0c0b 55%,#070707 100%)}
#rcRoot .rc-stage{margin:0!important;border-radius:0!important;box-shadow:none!important;overflow:hidden}
#rcRoot .rc{border:0!important;border-radius:0!important}
#rcRoot [data-go]{visibility:hidden!important}
#rcRoot .rc-back{display:none!important}
#rcRoot .rc-sub{margin-left:0!important}
#rcRoot .rc-nav{left:44px!important}
#rcRoot .rc-sim,#rcRoot .rc-note,#rcRoot [data-page=full]{display:none!important}
#ch5status{position:fixed;right:10px;bottom:8px;z-index:50;font:500 11px/1 Jost,system-ui,sans-serif;letter-spacing:.04em;color:#8a7e68;opacity:.75;pointer-events:none}
#ch5status.off{color:#e3405f;opacity:1}
`;

// Fit: the Room Control is laid out on a 1024 x 768 canvas. A 16:10 panel (1280 x 800) is wider,
// so the canvas is widened to the panel's shape and scaled to its height; the layout's right-hand
// climate dial takes up the extra width.
const fitJs = `
(function(){function fit(){var root=document.getElementById('rcRoot');if(!root)return;var stg=root.querySelector('.rc-stage'),c=stg&&stg.firstElementChild;if(!stg||!c)return;
 var W=root.clientWidth||1280,H=root.clientHeight||800,s=H/768,lw=Math.max(1024,Math.round(W/s));
 stg.style.width=W+'px';stg.style.height=H+'px';c.style.width=lw+'px';c.style.height='768px';c.style.transform='scale('+s+')'}
 window.CH5_FIT=fit;fit();})();
`;

const host = readFileSync(join(here, 'src', 'host.js'), 'utf8');
const bridge = readFileSync(join(here, 'src', 'bridge.js'), 'utf8');

const js = code => transformSync(code, { loader: 'js', target: 'chrome69', charset: 'utf8', minifyWhitespace: false }).code;

function page(mode) {
  const cfg = { mode, version: pkg.version, built: new Date().toISOString().slice(0, 16).replace('T', ' '), demoUrl: 'https://crockfords-grms.vercel.app', suite: '2808', joins };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Crockfords Room Control</title>
<style>
${fontFaces}
${styles}
${panelCss}
</style>
</head>
<body data-v="ch5">
<div id="rcRoot"></div>
<div id="ch5status" aria-hidden="true"></div>
${mode === 'crestron' ? '<script src="lib/cr-com-lib.js"></script>' : ''}
<script>window.CH5_CONFIG=${JSON.stringify(cfg)};</script>
<script>
${js(shared + '\n' + host)}
</script>
<script>
${js(rc)}
</script>
<script>
${js(fitJs)}
</script>
<script>
${js(bridge)}
</script>
</body>
</html>
`;
}

/* ---------- 3. write dist/crestron and dist/demo ---------- */
rmSync(join(here, 'dist'), { recursive: true, force: true });
for (const mode of ['crestron', 'demo']) {
  const out = join(here, 'dist', mode);
  mkdirSync(join(out, 'fonts'), { recursive: true });
  writeFileSync(join(out, 'index.html'), page(mode));
  for (const [id, ws] of [['jost', [300, 400, 500, 600]], ['cormorant-garamond', [500, 600]]])
    for (const w of ws) copyFileSync(join(here, 'node_modules', '@fontsource', id, 'files', `${id}-latin-${w}-normal.woff2`), join(out, 'fonts', `${id}-latin-${w}-normal.woff2`));
  if (mode === 'crestron') {
    mkdirSync(join(out, 'lib'), { recursive: true });
    const lib = join(here, 'node_modules', '@crestron', 'ch5-crcomlib', 'build_bundles', 'umd', 'cr-com-lib.js');
    if (!existsSync(lib)) fail('run npm install first (CrComLib missing)');
    copyFileSync(lib, join(out, 'lib', 'cr-com-lib.js'));
  }
  console.log('built dist/' + mode);
}

/* ---------- 4. join map for the processor programmer ---------- */
const TY = { d: 'Digital', a: 'Analog', s: 'Serial' }, DIR = { both: 'Panel ⇄ processor', out: 'Panel → processor', fb: 'Processor → panel' };
const groups = [['General', 1, 99], ['Lighting', 100, 199], ['AV', 200, 299], ['Climate (HVAC)', 300, 399], ['Curtains and shades', 400, 499], ['Guest services', 500, 599], ['Alarm clock', 600, 699]];
let md = `# Crockfords Room Control — CH5 join map\n\nGenerated by \`npm run build\` from \`joins.json\` (v${pkg.version}). Join ranges follow the Wave-AVI convention: one range per subsystem.\n\n` +
  `**Conventions**\n\n- Digital joins marked *level* stay high or low (the panel holds the state the guest chose; the processor drives the same join with the real state).\n` +
  `- Digital joins marked *pulse* go high for 200 ms when pressed.\n- Lighting levels and curtain positions: 0–65535 = 0–100 %. Temperatures: °C × 10.\n` +
  `- The panel only reads feedback after \`Csig.All_Control_Systems_Online\` goes high. Drive every *Processor → panel* join with the current value whenever the panel connects.\n- The processor is the source of truth: after a scene pulse, send back the new levels, curtain positions and the active scene.\n\n`;
for (const [name, a, b] of groups) {
  const rows = joins.filter(j => j.join >= a && j.join <= b).sort((x, y) => 'dsa'.indexOf(x.type) - 'dsa'.indexOf(y.type) || x.join - y.join);
  if (!rows.length) continue;
  md += `## ${name} (${a}–${b})\n\n| Type | Join | Direction | Function |\n|---|---|---|---|\n` + rows.map(j => `| ${TY[j.type]} | ${j.join} | ${DIR[j.dir]} | ${j.desc} |`).join('\n') + '\n\n';
}
md += `## Reserved\n\n| Type | Join | Direction | Function |\n|---|---|---|---|\n| Digital | Csig.All_Control_Systems_Online | Processor → panel | Connection state (built in). The panel shows "Processor offline" when low. |\n`;
writeFileSync(join(here, 'JOIN-MAP.md'), md);
writeFileSync(join(here, 'joins.csv'), 'type,join,direction,key,function\n' + joins.map(j => [TY[j.type], j.join, DIR[j.dir], j.key, '"' + j.desc.replace(/"/g, '""') + '"'].join(',')).join('\n') + '\n');
console.log('wrote JOIN-MAP.md and joins.csv');
