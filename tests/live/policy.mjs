// Which sources of the pages the content policy would forbid. "strict" allows only the scripts that the build wrote into the pages.
// Usage: node tests/live/policy.mjs <release> [strict]
import {createHash} from 'node:crypto';
import {contentPolicy} from '../../scripts/content-policy.mjs';
import {loadRecording, visitor} from './answers.mjs';
import {allPages, inParallel} from './pages.mjs';
import {launch, openPage, releaseFile, site} from './site-browser.mjs';

const [release = 'dist', mode] = process.argv.slice(2), {time, recording} = loadRecording(), browser = await launch(), found = new Map(), hashes = new Set();
const guest = visitor(time);
await inParallel(allPages, 8, async path => {
  const state = await openPage(browser, path, {release, recording, time,
    fake: request => {
      if (request.resourceType() !== 'document' || !request.url().startsWith(site)) return guest(request);
      const file = releaseFile(release, new URL(request.url()).pathname);
      if (!file) return null;
      const inline = [...file.body.toString().matchAll(/<script(?![^>]*(?:\bsrc=|ld\+json))[^>]*>([\s\S]*?)<\/script>/g)].map(([, code]) => createHash('sha256').update(code).digest('base64'));
      inline.forEach(hash => hashes.add(hash));
      return {...file, headers: {'content-security-policy': contentPolicy(mode === 'strict' ? inline : null)}};
    },
    before: page => page.addInitScript(() => {
      localStorage.setItem('asgPrivacyConsent', JSON.stringify({version: '2026-04-30', analytics: true, savedAt: Date.now()}));
      window.__forbidden = [];
      document.addEventListener('securitypolicyviolation', event => window.__forbidden.push(`${event.effectiveDirective} ${event.blockedURI.slice(0, 90)} ${event.sourceFile.split('/').pop()}:${event.lineNumber}`));
    })});
  for (const note of new Set(await state.page.evaluate(() => window.__forbidden))) found.set(note, [...found.get(note) || [], path]);
  await state.context.close();
});
await browser.close();
for (const [note, pages] of found) console.log(`${String(pages.length).padStart(3)}  ${note}   ${pages.slice(0, 2).join(' ')}`);
console.log(`${mode || 'observation'}: ${allPages.length} pages, ${found.size} forbidden sources, ${hashes.size} scripts inside pages`);
process.exitCode = found.size ? 1 : 0;
