// The sample of a decorated profile on the page "Support": the real code of the profile page in a closed corner
// of the page, with invented data and without requests. Returns its script and its styles.
import {build, transform} from 'esbuild';
import {posix} from 'node:path';

// Styles of the profile page that the sample needs.
const styles = ['v2/styles/design.css', 'v2/home.css', 'v2/pages/views/pages.css', 'v2/pages/views/r24-pages.css', 'styles/components/project-support.css',
  'v2/pages/profile-appearance.css', 'v2/pages/profile-trophies.css', 'v2/pages/profile-badges-podium.css', 'v2/pages/profile-effects-art.css', 'v2/driver-support.css'];
const ownStyles = `
:host{display:block;contain:paint;isolation:isolate;color:#edf2fa;font:13px/1.45 Barlow,"Segoe UI",sans-serif;--text:#edf2fa;--muted:#a8b8cb;--line:#354658;--red:#ef2440;--panel:#111d2a;--studio-surface:#121a26;--studio-line:#344252;--studio-muted:#b3c0d0;--layer-background:-1}
.native-demo-content{min-width:0}
#page-view{display:block!important;padding:0!important}
.profile-workspace{display:block!important}
.profile-main{min-width:0}
.profile-analysis{margin-top:16px;padding:18px}
.profile-appearance-editor{margin-top:22px}
.native-open-editor{margin-top:15px}
.page-help{color:#91a7bb;font-size:12px}
`;

// Changes that keep the sample inside its corner: [what is written in the file, what the sample gets].
const changes = {
  'v2/pages/profile-effects.js': ['loadStyles(),', 'Promise.resolve(),'],
  'v2/pages/profile-studio-layout.js': ['root.ownerDocument.body.classList.toggle', 'root.getRootNode().host.classList.toggle'],
  'v2/pages/profile-racing-pass.js': [/const profileUrl=profile=>[^;]+;/, 'const profileUrl=profile=>"#profile";'],
};

/** Rules for the element <html> and for the blocks of the home page never match inside the sample. */
const pageOnly = selector => selector.replace(/\((?:[^()]|\([^()]*\))*\)/g, '()').split(',').every(part => /^html(?![\w-])|#v2-/.test(part.trim()));

async function buildStyles(read) {
  let css = '';
  for (const file of styles) {
    css += '\n' + (await read(file)).replace(/@import[^;]+;/g, '').replace(/url\((['"]?)([^)'"\s]+)\1\)/g, (all, quote, url) =>
      /^(?:data:|#|https?:)/.test(url) ? all : `url("${new URL(url, 'https://asgracing.ru/' + file).pathname}")`);
  }
  css = css.replace(/body((?:\[[^\]]+\]|\.[\w-]+)+)/g, ':host($1)').replace(/\bbody\b(?![\w.-])/g, ':host') + '\n' + ownStyles;
  return (await transform(css, {loader: 'css', minify: true})).code.replace(/(?<=^|[{}])([^{}@;]+)\{[^{}]*\}/g, (rule, selector) => pageOnly(selector) ? '' : rule);
}

async function buildScript(read) {
  const hero = await read('v2-source/membership/demo-hero.html');
  const assets = `export const nativeCss=await fetch('/v2/membership/profile-demo.css').then(r=>{if(!r.ok)throw Error('demo_styles');return r.text()});export const nativeHero=${JSON.stringify(hero)},trackAssets={};`;
  const code = async path => {
    let text = await read(path);
    if (changes[path]) {
      const changed = text.replace(...changes[path]);
      if (changed === text) throw Error('The sample of the profile needs a new change for ' + path);
      text = changed;
    }
    return text;
  };
  const {outputFiles: [script]} = await build({
    entryPoints: ['v2-source/membership/profile-demo-source.js'],
    bundle: true, format: 'esm', target: 'es2022', minify: true, charset: 'utf8', legalComments: 'none', write: false,
    plugins: [{name: 'profile-sample', setup(builder) {
      builder.onResolve({filter: /.*/}, args => {
        if (args.path === 'native-demo-assets') return {path: args.path, namespace: 'sample'};
        const path = args.importer ? posix.join(posix.dirname(args.importer), args.path) : posix.normalize(args.path);
        // Instead of requests the sample answers itself.
        return {path: path === 'src/shared/http-client.js' ? 'v2/membership/demo-state.js' : path, namespace: 'sample'};
      });
      builder.onLoad({filter: /.*/, namespace: 'sample'}, async ({path}) => ({contents: path === 'native-demo-assets' ? assets : await code(path), loader: 'js'}));
    }}],
  });
  return script.text;
}

/** read: text of a file of the repository. Returns {path: text} for files that exist only in the build. */
export const buildProfileSample = async read => ({
  'v2/membership/profile-demo.css': await buildStyles(read),
  'v2/membership/profile-demo.js': await buildScript(read),
});
