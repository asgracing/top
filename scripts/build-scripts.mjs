// Bundles all page scripts into /static/. The bundler alone would cut the shared code into dozens of small files,
// so code that is always loaded together is first put into one file. Screens load when they are opened.
import {build, transform} from 'esbuild';
import {posix, resolve} from 'node:path';

// Scripts of the pages made from the common template.
const pageScripts = ['v2/home.js', 'v2/page.js', 'src/features/site-appearance/site-appearance.js', 'src/pages/faq/faq.js', 'src/track-week/main.js',
  'v2/pages/moderation/moderation-live.js', 'src/judging/judging.js'];
// Pages of their own do not load the shared files.
const separateScripts = ['account/asg-lab/app.js', 'hourly/team/app.js', 'src/features/site-appearance/site-appearance.js'];
// Shared files: what every page needs; what the home page and the pages with data need; the rest of the pages with data.
const sharedFiles = {
  common: ['v2/page.js'],
  sport: ['v2/home.js', 'v2/pages/controller.js'],
  views: ['v2/pages/controller.js'],
};

const nameOf = file => posix.basename(file.replaceAll('\\', '/'));
const plainPath = path => path.replace(/^site:/, '');

/** Returns legal: the address of the script about cookies; separate: addresses for pages of their own, by path;
    start(…paths): addresses of these page scripts and of everything they import, the common file first; address(path). */
export async function buildScripts({root, read, emit, files}) {
  const loading = new Map();
  const source = path => loading.get(path) ?? loading.set(path, (async () => files.replaceStyles(await read(path), path))()).get(path);
  /** Where a module of a shared file is: path → {file, prefix, names}. */
  const shared = new Map();
  const isShared = address => [...shared.values()].some(({file}) => file === address);

  // import {esc} from './page-tools.js' becomes import {m7_esc as esc} from './common.js'.
  const fromShared = (code, owner) => code.replace(/\b(import|export)\s*(\w+)?\s*(?:\{([^{}]*)\})?\s*from\s*(['"])(\.[^'"]+)\4/g, (line, word, whole, list = '', quote, address) => {
    const place = shared.get(posix.join(posix.dirname(owner), address));
    if (!place) return line;
    const names = [...whole ? ['default as ' + whole] : [], ...list.split(',').map(item => item.trim()).filter(Boolean)];
    return `${word} {${names.map(name => place.prefix + name + (/\sas\s/.test(name) ? '' : ' as ' + name)).join(',')}} from ${JSON.stringify(place.file)}`;
  });

  /** modules: code to use instead of a file, by its path; whole: without the shared files. */
  const bundle = (entryPoints, {modules = {}, whole = false, ...options} = {}) => build({
    absWorkingDir: root,
    entryPoints,
    outdir: resolve(root, 'dist/static'),
    entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
    bundle: true, splitting: true, format: 'esm', platform: 'browser', target: 'es2022',
    write: false, metafile: true, charset: 'utf8', legalComments: 'none', minify: true,
    plugins: [{name: 'site-sources', setup(builder) {
      builder.onResolve({filter: /.*/}, args => {
        if (isShared(args.path)) return {path: args.path, external: true};
        const path = args.importer && args.path.startsWith('.') ? posix.join(posix.dirname(args.importer), args.path) : posix.normalize(args.path);
        if (path.startsWith('../') || !/\.(js|css)$/.test(path)) throw Error(`Unexpected import in ${args.importer}: ${args.path}`);
        return {path, namespace: 'site'};
      });
      builder.onLoad({filter: /.*/, namespace: 'site'}, async ({path}) => {
        // Styles of a tree of its own: the script gets them as a text.
        if (path.endsWith('.css')) return {contents: (await transform(await source(path), {loader: 'css', minify: true, charset: 'utf8'})).code, loader: 'text'};
        const place = !whole && shared.get(path), code = modules[path] ?? await source(path);
        // A shared module that somebody loads by import('…'): its names are only passed on.
        if (place) return {contents: `export {${place.names.map(name => `${place.prefix}${name} as ${name}`).join(',')}} from ${JSON.stringify(place.file)};`, loader: 'js'};
        return {contents: whole ? code : fromShared(code, path), loader: 'js'};
      });
    }}],
    ...options,
  });

  const {metafile: {inputs}} = await bundle(pageScripts, {whole: true});
  const importsOf = (path, kind) => inputs['site:' + path].imports.filter(item => item.kind === kind).map(item => plainPath(item.path));
  /** The module and everything it imports, in the order of execution. */
  function withImports(path, found = new Set(), visited = new Set()) {
    if (visited.has(path)) return found;
    visited.add(path);
    for (const next of importsOf(path, 'import-statement')) withImports(next, found, visited);
    return found.add(path);
  }

  const results = [];
  for (const [name, users] of Object.entries(sharedFiles)) {
    const [first, ...others] = users.map(path => withImports(path)), chosen = new Set();
    for (const path of first) {
      if (shared.has(path) || !others.every(list => list.has(path)) || importsOf(path, 'dynamic-import').length) continue;
      // A shared file may import only earlier shared files, otherwise a module would exist twice.
      if (importsOf(path, 'import-statement').every(next => chosen.has(next) || shared.has(next))) chosen.add(path);
    }
    const paths = [...chosen];
    const {metafile: {outputs}} = await bundle(paths, {whole: true, splitting: false});
    const exported = path => Object.values(outputs).find(({entryPoint}) => plainPath(entryPoint) === path).exports;
    // Names of different modules may be equal, so here they get the number of the module.
    const prefix = path => `m${shared.size + paths.indexOf(path)}_`;
    const code = paths.map(path => `import '${path}';\nexport {${exported(path).map(item => `${item} as ${prefix(path)}${item}`).join(',')}} from '${path}';`).join('\n');
    const result = await bundle([name + '.js'], {modules: {[name + '.js']: code}, splitting: false});
    const places = paths.map(path => [path, {file: './' + nameOf(result.outputFiles[0].path), prefix: prefix(path), names: exported(path)}]);
    for (const [path, place] of places) shared.set(path, place);
    results.push(result);
  }
  const pages = await bundle(pageScripts), separate = await bundle(separateScripts, {whole: true});
  results.push(pages);
  for (const {outputFiles} of [...results, separate]) for (const file of outputFiles) await emit('static/' + nameOf(file.path), file.text);

  const addressOf = file => '/static/' + nameOf(file);
  const compiled = ({metafile: {outputs}}) => new Map(Object.entries(outputs).filter(([, {entryPoint}]) => entryPoint)
    .map(([file, {entryPoint}]) => [plainPath(entryPoint), addressOf(file)]));
  const addresses = compiled(pages);
  const needs = new Map(results.flatMap(({metafile: {outputs}}) => Object.entries(outputs).map(([file, output]) =>
    [addressOf(file), output.imports.filter(({kind}) => kind === 'import-statement').map(({path}) => addressOf(path))])));
  function address(path) {
    if (!addresses.has(path)) throw Error('No compiled script: ' + path);
    return addresses.get(path);
  }
  function start(...paths) {
    const found = new Set([addressOf(shared.get('v2/page-tools.js').file)]);
    const add = file => {
      if (found.has(file)) return;
      found.add(file);
      needs.get(file).forEach(add);
    };
    for (const path of paths) add(address(path));
    return [...found];
  }
  return {legal: await files.script('legal.js'), separate: compiled(separate), address, start};
}
