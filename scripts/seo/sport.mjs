// The VPS combines the changing V3 catalogue with these templates. Keep the shared scripts, styling
// and navigation in the site release, so a race needs only its own short head and introduction on disk.
export function sportPage(page) {
  const key = page.screen === 'race' ? 'id' : 'slug';
  const target = language => page.target[language] + '?' + key + '=@@KEY@@';
  return {...page, indexable: true, sportType: page.screen === 'race' ? 'SportsEvent' : 'SportsTeam',
    target: {ru: target('ru'), en: target('en')},
    title: {ru: '@@TITLE@@', en: '@@TITLE@@'}, description: {ru: '@@TEXT@@', en: '@@TEXT@@'}};
}

export async function emitSportTemplate(emit, html, page, language) {
  const folder = `_search/${language}/${page.screen}`;
  const at = marker => {
    const index = html.indexOf(marker);
    if (index < 0) throw Error(`Missing ${marker} in ${folder}`);
    return index;
  };
  const head = at('<title>'), metaEnd = at('<meta name="author"');
  const panel = at('<section class="panel page-seo" data-introduction>');
  const end = html.indexOf('</section>', panel) + '</section>'.length;
  const parts = {start: html.slice(0, head), middle: html.slice(metaEnd, panel), end: html.slice(end)};
  for (const [name, content] of Object.entries(parts)) {
    if (content.includes('@@')) throw Error('Record data in shared ' + name);
    await emit(`${folder}/${name}.html`, content);
  }
  const include = name => `<!--# include virtual="/${folder}/${name}.html" -->`;
  // JSON strings and HTML text have different escape rules.
  const metadata = html.slice(head, metaEnd).replace(/<script type="application\/ld\+json">.*?<\/script>/s,
    json => json.replaceAll('@@TITLE@@', '@@JSON_TITLE@@').replaceAll('@@TEXT@@', '@@JSON_TEXT@@'));
  await emit(`${folder}/record.txt`, include('start') + metadata + include('middle') + html.slice(panel, end) + include('end'));
}
