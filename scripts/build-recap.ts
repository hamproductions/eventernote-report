import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RECAP_PALETTES } from '../src/components/recap/recapPalettes';

const root = join(import.meta.dir, '../src/components/recap/viewer');
const selected = join(root, 'selected');
const read = (path: string) => readFile(join(root, path), 'utf8');
const timeline = JSON.parse(await read('selected.timeline.json'));
const scenes = (await readdir(selected)).filter(name => /^s[01].*\.js$/.test(name)).sort();
const modules = ['selected/places.js', 'selected/facts.js', 'primitives.js', 'selected/kit.js', 'selected/palettes.js', 'selected/identity.js', 'selected/wrap.js', 'selected/engine.js', 'selected/moment.js', ...scenes.map(name => `selected/${name}`), 'selected/geo.js', 'selected/audio.js', 'selected/metric.js', 'selected/controls.js', 'selected/ties.js', 'selected/records.js', 'selected/data-targets.js', 'selected/scene-scroll.js', 'selected/crop.js', 'selected/player.js'];
const constants = {
  PALETTES: Object.fromEntries(RECAP_PALETTES.map(({ id, blue, cyan, cyanLight, cyanDeep }) => [id, { blue, cyan, cyanLight, cyanDeep }])),
  AUDIO: Object.fromEntries(Object.entries({ music: timeline.music.file, ...timeline.samples }).map(([key, name]) => [key, `/recap/audio/${name}`])),
  JAPAN_MAP: JSON.parse(await read('japan-map.json')),
  HOLIDAYS: JSON.parse(await read('holidays.json')),
  TIMELINE: timeline,
  METRICS: JSON.parse(await read('metrics.json'))
};
const head = Object.entries(constants).map(([key, value]) => `const ${key}=${JSON.stringify(value)};`).join('\n');
const body = (await Promise.all(modules.map(read))).join('\n');
const script = `${await read('errors.js')}
${head}
let booted = false;
window.addEventListener('message', (event) => {
  if (booted || event.origin !== location.origin || event.source !== window.parent || event.data?.type !== 'recap:init') return;
  const LOG = event.data.log;
  const INITIAL = { locale: event.data.locale, theme: event.data.theme };
  if (!LOG || !Array.isArray(LOG.events) || !Number.isInteger(LOG.year)) return;
  booted = true;
  ${body}
});
window.parent.postMessage({ type: 'recap:ready' }, location.origin);
`;
const html = (await read('selected/page.html')).replace('/*SCRIPT*/', script.replace(/<\/script/gi, '<\\/script'));
const out = join(import.meta.dir, '../public/recap-viewer.html');
await mkdir(join(import.meta.dir, '../public'), { recursive: true });
await writeFile(out, html);
console.log(`Built recap viewer (${Buffer.byteLength(html)} bytes)`);
