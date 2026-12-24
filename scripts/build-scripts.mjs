// Bundles all page scripts into /static/. Shared code goes into common files, screens load when they are opened.
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {posix, resolve} from 'node:path';

// Every script a page may start with. Everything else is found through imports.
const entries = {
  'home': 'v2/home.js',
  'home-start': 'v2/home-initial-data-v1.js',
  'bridge': 'v2/bridge.js',
  'site-appearance': 'src/features/site-appearance/site-appearance.js',
  'faq': 'src/pages/faq/faq.js',
  'track-week': 'src/track-week/main.js',
  'moderation-live': 'v2/pages/moderation/moderation-live.js',
  'judging': 'src/v3/judging/judging.js',
};
// sport.js is one classic script made of independent parts; the order is the order of execution.
const sportParts = ['data', 'sr-appeals', 'telemetry-laps', 'menu-and-support', 'driver-names', 'sr-review', 'track-week-votes', 'race-recordings'];
const generated = new Set(['v2/runtime/home.js', 'v2/copy.js', 'v2/pages/control-content.js', 'v2/pages/information-content.js']);

export async function buildScripts({root, outputRoot, read, emit, files}) {
  const source = path => generated.has(path) || path.startsWith('v2/pages/views/')
    ? readFile(resolve(outputRoot, path), 'utf8')
    : read(path);
  const result = await build({
    absWorkingDir: root,
    entryPoints: Object.entries(entries).map(([out, path]) => ({in: path, out})),
    outdir: resolve(outputRoot, 'static'),
    entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
    bundle: true, splitting: true, format: 'esm', platform: 'browser', target: 'es2022',
    write: false, metafile: true, charset: 'utf8', legalComments: 'none',
    minifyWhitespace: true, minifySyntax: false, minifyIdentifiers: false,
    plugins: [{name: 'site-sources', setup(builder) {
      builder.onResolve({filter: /.*/}, args => {
        const specifier = args.path.split('?')[0];
        const path = posix.normalize(specifier.startsWith('/') ? specifier.slice(1)
          : args.importer ? posix.join(posix.dirname(args.importer), specifier) : specifier);
        if (path.startsWith('../') || !path.endsWith('.js')) throw Error('Unexpected import: ' + args.path);
        return {path, namespace: 'site'};
      });
      builder.onLoad({filter: /.*/, namespace: 'site'}, async args =>
        ({contents: await files.replaceStyles(await source(args.path), args.path), loader: 'js'}));
    }}],
  });
  for (const file of result.outputFiles) await emit('static/' + posix.basename(file.path.replaceAll('\\', '/')), file.text);

  const outputs = Object.entries(result.metafile.outputs)
    .map(([file, meta]) => ({address: '/static/' + posix.basename(file.replaceAll('\\', '/')), ...meta}));
  const compiled = path => outputs.find(output => output.entryPoint === 'site:' + path)?.address;
  const containing = path => outputs.find(output => output.inputs['site:' + path]?.bytesInOutput > 0)?.address;
  const scripts = {};
  for (const [name, path] of Object.entries(entries)) scripts[name] = compiled(path);
  Object.assign(scripts, {
    runtime: compiled('v2/runtime/home.js'),
    controller: compiled('v2/pages/controller.js'),
    homeVersion: compiled('v2/home-version.js'),
    support: compiled('v2/pages/project-support.js'),
    driverCard: compiled('src/runtime/page-features/home.js'),
    pageData: containing('v2/pages/data.js'),
  });

  const parts = await Promise.all(sportParts.map(name => read(`src/v3/sport/${name}.js`)));
  const bridge = '/v2/bridge.js';
  const sport = parts.join('');
  if (sport.split(bridge).length !== 2) throw Error('sport.js must import the bridge once');
  scripts.sport = await files.add('sport.js', sport.replace(bridge, scripts.bridge));
  scripts.legal = await files.script('legal.js');
  for (const [name, address] of Object.entries(scripts)) if (!address) throw Error('No compiled script: ' + name);
  return scripts;
}
