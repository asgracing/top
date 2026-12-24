// Public scripts and styles carry a hash of their content in the name: /static/home-1a2b3c4d5e.css.
// A changed file gets a new address, so browsers may keep every address for a year and nobody edits versions by hand.
import {createHash} from 'node:crypto';
import {basename, extname} from 'node:path';

const site = 'https://asgracing.ru';
const styleLiteral = /(["'`])(\/(?:src|styles|v2)\/[^"'`?$\s]+\.css)(?:\?v=[\w.-]+)?\1/g;
const contentHash = text => createHash('sha256').update(text).digest('hex').slice(0, 10);

export const cleanPath = address => new URL(address, site).pathname;

// One style sheet without @import. Addresses of pictures become absolute, because the file moves to /static/.
export async function inlineStyle(path, read, parents = []) {
  if (parents.includes(path)) throw Error('CSS import cycle: ' + path);
  const folder = site + '/' + path;
  let css = await read(path);
  for (const [statement, address, layer] of [...css.matchAll(/@import\s+url\(["']([^"']+)["']\)\s*(?:layer\(([\w-]+)\)\s*)?;/g)]) {
    const imported = new URL(address, folder);
    if (imported.origin !== site) throw Error('External CSS import: ' + path);
    const content = await inlineStyle(imported.pathname.slice(1), read, [...parents, path]);
    css = css.replace(statement, () => layer ? `@layer ${layer} {\n${content}\n}` : content);
  }
  if (/@import\b/.test(css)) throw Error('CSS import was not included: ' + path);
  return css.replace(/@charset\s+["'][^"']+["'];/gi, '').replace(/url\((["']?)([^)"']+)\1\)/g, (match, quote, value) => {
    if (/^(?:data:|blob:|#)/i.test(value)) return match;
    const url = new URL(value, folder);
    return `url("${url.origin === site ? url.pathname + url.search + url.hash : url.href}")`;
  });
}

export function createStaticFiles({read, emit}) {
  const files = new Map();
  async function add(path, content) {
    const extension = extname(path);
    const address = `/static/${basename(path, extension)}-${contentHash(content)}${extension}`;
    await emit(address.slice(1), content);
    files.set('/' + path, address);
    return address;
  }
  // The same promise is returned for a second request, so a style used by ten pages is written once.
  const pending = new Map();
  function once(path, create) {
    if (!pending.has(path)) pending.set(path, create().then(content => add(path, content)));
    return pending.get(path);
  }
  const style = address => {
    const path = cleanPath(address).slice(1);
    return once(path, () => inlineStyle(path, read));
  };
  const script = (path, change = text => text) => once(path, async () => change(await read(path)));
  // Scripts add some styles by themselves; their addresses are replaced with the hashed ones.
  async function replaceStyles(code, owner) {
    for (const [literal, quote, path] of [...code.matchAll(styleLiteral)]) {
      code = code.replaceAll(literal, quote + await style(path) + quote);
    }
    // import sheet from './….css' is not an address: the bundler puts the text there.
    const addresses = code.replace(/^import \w+ from [^\n]+\.css';$/gm, '').match(/["'`][^"'`\s]*\/[\w-]+\.css[^"'`\s]*["'`]/g) || [];
    const missed = addresses.find(address => !address.includes('/static/'));
    if (missed) throw Error(`Style address without a hash in ${owner}: ${missed}`);
    return code;
  }
  return {files, add, style, script, replaceStyles};
}
