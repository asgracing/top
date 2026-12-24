// Texts kept as HTML and JSON files in v2-source/: for the pages and as modules for their scripts.
import {nodes} from './seo/html-source.mjs';

const inner = (html, node) => html.slice(node.openEnd, node.close).trim();
const plain = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** A guide or a document: <h1>, an introduction and sections that start with <h2>. */
export function readInformation(html, path) {
  const all = nodes(html);
  const title = all.find(node => node.name === 'h1');
  const sections = all.filter(node => node.name === 'section');
  if (!title || !sections.length) throw Error('Incomplete text: ' + path);
  return {
    title: plain(inner(html, title)),
    intro: html.slice(title.end, sections[0].start).trim(),
    sections: sections.map((section, index) => {
      const heading = all.find(node => node.name === 'h2' && node.start > section.start && node.end < section.end);
      if (!heading) throw Error('A section without <h2>: ' + path);
      return {id: 'section-' + (index + 1), title: plain(inner(html, heading)), html: html.slice(heading.end, section.close).trim()};
    }),
  };
}

/** Guides and documents, the pages of information-pages.mjs. */
export async function readTexts(read) {
  const information = async name => readInformation(await read(`v2-source/information/${name}.html`), name);
  const guides = {}, documents = {};
  for (const id of ['join', 'about']) {
    guides[id] = {ru: await information(id + '.ru'), en: await information(id + '.en')};
    for (const guide of Object.values(guides[id])) guide.intro = plain(guide.intro);
  }
  for (const id of ['privacy', 'cookies']) {
    const {intro, ...document} = await information(id);
    documents[id] = {...document, intro_html: intro};
  }
  return {guides, documents};
}

/** Modules that have no file of their own: {address: code}. */
export async function createTextModules(read) {
  const forms = {
    moderation: await read('v2-source/control/moderation.html'),
    ops: await read('v2-source/control/ops.html'),
  };
  const copy = JSON.parse(await read('v2-source/copy.json'));
  const module = value => `export default ${JSON.stringify(value)};\n`;
  return new Map([
    ['v2/copy.js', module({ru: copy.ru.labels, en: copy.en.labels})],
    ['v2/guide-texts.js', module({ru: copy.ru.guide, en: copy.en.guide})],
    ['v2/pages/control-content.js', module(forms)],
  ]);
}
