import { readFile, readdir, stat } from "node:fs/promises";
import { extname, resolve } from "node:path";
import {readClassicQuality} from '../../scripts/classic-quality-source.mjs';

const root = resolve(import.meta.dirname, "../..");
const budgets = JSON.parse(await readFile(resolve(root, "performance-budgets.json"), "utf8"));

async function fileBytes(path) {
  return (await stat(resolve(root, path))).size;
}

async function textBytes(path) {
  const source = await readFile(resolve(root, path), "utf8");
  return Buffer.byteLength(source.replace(/\r\n/g, "\n"));
}

async function treeBytes(path, extensions) {
  const directory = resolve(root, path);
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const child = `${path}/${entry.name}`;
    if (entry.isDirectory()) total += await treeBytes(child, extensions);
    else if (extensions.has(extname(entry.name))) total += await textBytes(child);
  }
  return total;
}

const [html, appSource, featureLoaderSource] = await Promise.all([
  readClassicQuality('index.html'),
  readFile(resolve(root, "app.js"), "utf8"),
  readFile(resolve(root, "src/runtime/page-feature-loader.js"), "utf8"),
]);
const videos = [
  "media/background.mp4",
  "media/background_nurb24h.mp4",
  "media/background2607.mp4",
];
const moderationJavaScriptBytes =
  await textBytes("src/pages/moderation/moderation-model.js")
  + await textBytes("src/pages/moderation/moderation-page.js")
  + await textBytes("src/pages/moderation/race-number-review.js");
// Motto review is a separate panel with its own cap, like the race number picker.
const mottoReviewJavaScriptBytes = await textBytes("src/pages/moderation/motto-review.js");
const sanctionDecisionsJavaScriptBytes = await textBytes("src/pages/moderation/sanction-decisions.js");
const moderationStylesheetBytes = await textBytes("styles/components/moderation.css");
const racingRulesJavaScriptBytes = await treeBytes("src/features/rules", new Set([".js"]));
const racingRulesStylesheetBytes = await textBytes("styles/components/racing-rules.css");
// Portal Operations is loaded only on its private route. Include every module
// in its own cap so new management views cannot escape the feature budget.
const portalSupportModules = (await Promise.all(
  ['support-budget','support-members','support-grants'].map(name=>textBytes('src/pages/portal-ops/'+name+'.js')),
)).reduce((sum,bytes)=>sum+bytes,0);
const portalOpsJavaScriptBytes = await treeBytes("src/pages/portal-ops", new Set([".js"])) - portalSupportModules;
const portalSupportJavaScriptBytes = portalSupportModules + await textBytes("v2/pages/support-funding.js");
const portalSupportStylesheetBytes = await textBytes("styles/components/project-support.css");
const portalOpsStylesheetBytes = await textBytes("styles/components/portal-ops.css")
  + await textBytes("styles/components/portal-ops-clubs.css");
const driverOverlayJavaScriptBytes = await textBytes("account/driver-overlay.js")
  + await textBytes("overlay/driver/model.js")
  + await textBytes("overlay/driver/app.js");
const raceResultContextJavaScriptBytes = await textBytes("src/shared/race-result-context.js")
  + await textBytes("src/shared/race-result-links.js");
const raceResultContextStylesheetBytes = await textBytes("styles/components/race-result-context.css");
const personalNotificationsJavaScriptBytes = await textBytes("src/features/auth/personal-notifications.js");
const personalNotificationsStylesheetBytes = await textBytes("styles/components/personal-notifications.css");
const raceNumberPickerJavaScriptBytes = await textBytes('src/pages/account/race-number-picker.js');
const raceNumberPickerStylesheetBytes = await textBytes('styles/components/race-number-picker.css');
// The account club section keeps its leader panel and delivery status in their own capped modules.
const accountClubsTeamsJavaScriptBytes = await textBytes('src/pages/account/clubs-teams-manage.js') + await textBytes('src/pages/account/clubs-teams-delivery.js');
const raceNumberValidityJavaScriptBytes = await textBytes('src/shared/race-number-validity.js');
const raceNumberValidityStylesheetBytes = await textBytes('styles/components/race-number-validity.css');
const serverTrackMapJavaScriptBytes = await textBytes("src/features/server-status/track-map.js");
// The live transport/clock/animation is a separately capped feature, like the map.
const serverLiveTelemetryJavaScriptBytes = (await Promise.all(
  ['live-stream','live-clock','live-map','continuity'].map(name => textBytes(`src/features/server-status/${name}.js`))
)).reduce((sum,bytes) => sum+bytes,0);
// The guided intake and judicial editor load only after a user opens them.
// Keep the original 32KB cap for the common report code and cap both lazy
// modules AND the full feature so splitting cannot hide additional payload.
const reportsIntakeJavaScriptBytes=await textBytes('v2/reports/intake.js');
const reportsJudicialJavaScriptBytes=await textBytes('v2/reports/judicial.js');
const reportsScreensJavaScriptBytes=(await Promise.all(['case','registry','statistics','help','presentation'].map(name=>textBytes('v2/reports/'+name+'.js')))).reduce((a,b)=>a+b,0);
const reportsTotalJavaScriptBytes=await treeBytes('v2/reports',new Set(['.js']));
const siteAppearanceBootstrapBytes = await textBytes('src/features/site-appearance/site-appearance.js');
const newYearJavaScriptBytes = await treeBytes('src/features/site-appearance', new Set(['.js'])) - siteAppearanceBootstrapBytes;
const siteAppearanceAdminJavaScriptBytes = await textBytes('v2/pages/site-appearance-admin.js');
const faqJavaScriptBytes = await treeBytes('src/pages/faq', new Set(['.js']));
// The driver route loads the strike clock separately from the shared controller.
const driverStrikeStatusJavaScriptBytes = await textBytes('src/pages/driver/strike-status.js');
const v3ScriptsBytes = await treeBytes('src/data', new Set(['.js'])) + await treeBytes('src/ui', new Set(['.js'])) + await treeBytes('src/judging', new Set(['.js'])) + await treeBytes('src/track-week', new Set(['.js']));
const metrics = {
  membershipJavaScriptBytes: await treeBytes('v2/membership',new Set(['.js'])) + await treeBytes('v2-source/membership',new Set(['.js'])) + await textBytes('v2/home-version.js') + await textBytes('v2/site-config.js') + await textBytes('v2/support-trial.js'),
  membershipStylesheetBytes: await treeBytes('v2/membership',new Set(['.css'])),
  membershipArtworkBytes: (await Promise.all(['mustang-panorama.webp','mustang-panorama-mobile.webp','mustang-rear.webp'].map(name=>fileBytes('v2/membership/'+name)))).reduce((a,b)=>a+b,0),
  appJavaScriptBytes: await textBytes("app.js"),
  // Scripts that were added to the site after the V1 modules: sport data, shared parts, judging, "Track of the week".
  v3ScriptsBytes,
  sourceModulesBytes: await treeBytes("src", new Set([".js", ".mjs"])) - v3ScriptsBytes - moderationJavaScriptBytes - mottoReviewJavaScriptBytes - sanctionDecisionsJavaScriptBytes - portalOpsJavaScriptBytes - portalSupportModules - raceResultContextJavaScriptBytes - personalNotificationsJavaScriptBytes - racingRulesJavaScriptBytes - serverTrackMapJavaScriptBytes - serverLiveTelemetryJavaScriptBytes - raceNumberPickerJavaScriptBytes - accountClubsTeamsJavaScriptBytes - raceNumberValidityJavaScriptBytes - siteAppearanceBootstrapBytes - newYearJavaScriptBytes - faqJavaScriptBytes - driverStrikeStatusJavaScriptBytes,
  driverStrikeStatusJavaScriptBytes,
  faqJavaScriptBytes,
  faqStylesheetBytes: await treeBytes('src/pages/faq', new Set(['.css'])),
  siteAppearanceBootstrapBytes,
  siteAppearanceOptionalJavaScriptBytes: newYearJavaScriptBytes + siteAppearanceAdminJavaScriptBytes,
  siteAppearanceStylesheetBytes: await textBytes('src/features/site-appearance/new-year.css')
    + await textBytes('v2/pages/site-appearance-admin.css'),
  siteAppearanceArtworkBytes: (await Promise.all(['garland', 'snowbank', 'ornaments', 'crystals']
    .map(name => fileBytes(`src/features/site-appearance/assets/${name}.webp`)))).reduce((sum, bytes) => sum + bytes, 0),
  serverLiveTelemetryJavaScriptBytes,
  serverTrackMapJavaScriptBytes,
  serverTrackMapAssetBytes: await treeBytes("assets/track-maps", new Set([".js"])),
  stylesheetsBytes: await treeBytes("styles", new Set([".css"])) + await textBytes("styles.css") + await textBytes("legal.css") - moderationStylesheetBytes - portalOpsStylesheetBytes - raceResultContextStylesheetBytes - personalNotificationsStylesheetBytes - racingRulesStylesheetBytes - raceNumberPickerStylesheetBytes - raceNumberValidityStylesheetBytes - portalSupportStylesheetBytes,
  racingRulesJavaScriptBytes,
  racingRulesStylesheetBytes,
  personalNotificationsJavaScriptBytes,
  personalNotificationsStylesheetBytes,
  reportsJavaScriptBytes: reportsTotalJavaScriptBytes-reportsIntakeJavaScriptBytes-reportsJudicialJavaScriptBytes-reportsScreensJavaScriptBytes,
  reportsScreensJavaScriptBytes,
  reportsIntakeJavaScriptBytes,
  reportsJudicialJavaScriptBytes,
  reportsTotalJavaScriptBytes,
  reportsStylesheetBytes: await textBytes('v2/reports/reports.css'),
  raceNumberPickerJavaScriptBytes,
  accountClubsTeamsJavaScriptBytes,
  raceNumberPickerStylesheetBytes,
  raceNumberValidityJavaScriptBytes,
  raceNumberValidityStylesheetBytes,
  raceResultContextJavaScriptBytes,
  raceResultContextStylesheetBytes,
  moderationJavaScriptBytes,
  mottoReviewJavaScriptBytes,
  sanctionDecisionsJavaScriptBytes,
  moderationNavigationBytes: await textBytes("v2/pages/moderation/moderation-live.js"),
  moderationBoardBytes: await textBytes("v2/pages/moderation/board-live.js"),
  moderationStylesheetBytes,
  portalOpsJavaScriptBytes,
  portalOpsStylesheetBytes,
  portalSupportJavaScriptBytes,
  portalSupportStylesheetBytes,
  driverAchievementsJavaScriptBytes:
    await textBytes("src/pages/driver/achievements-model.js")
    + await textBytes("src/pages/driver/achievements-widget.js"),
  driverAchievementsStylesheetBytes: await textBytes("styles/components/driver-achievements.css"),
  driverOverlayJavaScriptBytes,
  driverOverlayStylesheetBytes: await textBytes("overlay/driver/styles.css"),
  labAccountJavaScriptBytes: await textBytes("account/asg-lab/app.js"),
  labAccountStylesheetBytes: await textBytes("account/asg-lab/page.css"),
  homeHtmlBytes: Buffer.byteLength(html.replace(/\r\n/g, "\n")),
  backgroundVideoBytes: Math.max(...await Promise.all(videos.map(fileBytes))),
  backgroundPlaylistBytes: (await Promise.all(videos.map(fileBytes))).reduce((sum, bytes) => sum + bytes, 0),
  homeStylesheetRequests: [...html.matchAll(/<link\s+[^>]*rel="stylesheet"/g)].length,
  homeBlockingScriptRequests: [...html.matchAll(/<script\s+[^>]*src="[^"]+"[^>]*>/g)]
    .filter(([tag]) => !/(?:\sdefer(?:\s|>)|\sasync(?:\s|>)|type="module")/.test(tag)).length,
};

const failures = [];
for (const [metric, limit] of Object.entries(budgets)) {
  if (!(metric in metrics)) failures.push(`Unknown performance budget: ${metric}`);
  else if (metrics[metric] > limit) failures.push(`${metric}: ${metrics[metric]} exceeds ${limit}`);
}

if (!html.includes('preload="none"') || /<video[^>]+(?:src=|<source)/s.test(html)) {
  failures.push("Background video must remain source-free with preload=none in initial HTML");
}
if (/__asgBgVideoPreloader|preloadNextBackgroundVideo/.test(appSource)) {
  failures.push("Background playlist must not eagerly preload the next video");
}
for (const page of ["bans", "cars", "community", "driver", "fun-stats", "news", "races"]) {
  if (!featureLoaderSource.includes(`import('./page-features/${page}.js')`)) failures.push(`Missing route split for ${page}`);
}

console.log("Performance budgets:");
for (const [metric, value] of Object.entries(metrics)) console.log(`  ${metric}: ${value} / ${budgets[metric]}`);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Performance budget check passed.");
}
