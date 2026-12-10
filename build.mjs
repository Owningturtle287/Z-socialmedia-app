import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const assets = {
  './assets/z.svg': 'image/svg+xml',
  './assets/after-hours.webp': 'image/webp',
  './assets/profiles.webp': 'image/webp',
  './assets/banners.webp': 'image/webp',
};
const site = new URL('./site/', import.meta.url);
const read = (path, encoding) => readFile(new URL(path, site), encoding);
const [html, styles, bundle, embedded, world] = await Promise.all([
  read('index.html', 'utf8'),
  read('styles.css', 'utf8'),
  build({ entryPoints: [new URL('app.js', site).pathname], bundle: true, write: false, format: 'iife', minify: true }),
  Promise.all(Object.entries(assets).map(async ([path, mime]) =>
    [path, 'data:' + mime + ';base64,' + (await read(path)).toString('base64')])),
  read('world.json', 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '{}';
  }),
]);

const page = html
  .replace('</head>', () => '<script type="application/json" id="z-world">' + world.replaceAll('<', '\\u003c') + '</script>\n</head>')
  .replace('<link rel="stylesheet" href="./styles.css">', () => '<style>\n' + styles + '\n</style>')
  .replace('<script type="module" src="./app.js"></script>', () => '<script defer>\n' +
    'window.addEventListener("DOMContentLoaded", () => {\n' + bundle.outputFiles[0].text + '\n});\n</script>');
const standalone = embedded.reduce((contents, [path, data]) => contents.replaceAll(path, data), page);

await mkdir(new URL('./dist/', import.meta.url), { recursive: true });
await writeFile(new URL('./dist/Z.html', import.meta.url), standalone);
