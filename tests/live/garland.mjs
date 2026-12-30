// Start the hidden game through its real entry point. No requests leave the browser.
import assert from "node:assert/strict";
import { launch, openPage } from "./site-browser.mjs";
import { loadRecording } from "./answers.mjs";

const browser = await launch();
const leaders = Array.from({ length: 10 }, (_, i) => ({
  place: i + 1, name: "Pilot " + (i + 1), best: 140 + 10 * i, attempts: 18 + i
}));

async function play(guest) {
  const calls = [];
  let attempts = 6;
  function fake(request) {
    const headers = { "access-control-allow-origin": "https://asgracing.ru", "access-control-allow-credentials": "true" };
    if (request.url().includes("/v1/public/site-appearance")) return { json: { new_year_enabled: true }, headers };
    if (!request.url().endsWith("/v1/garland")) return;
    const body = request.postDataJSON();
    calls.push(body);
    if (body?.start) return { json: { ticket: "fixture", delay: 5100 }, headers };
    if (body) attempts++;
    const me = { place: 18, name: "Pilot 18", mine: true, best: 301, attempts };
    return { json: { csrf_token: guest ? null : "fixture", signed: !guest, rows: guest ? leaders : [...leaders, me] }, headers };
  }
  const { page, context } = await openPage(browser, guest ? "/en/" : "/", {
    release: "dist", recording: loadRecording().recording, fake, scroll: false
  });
  const lights = page.locator(".asg-new-year-lights").first();
  await lights.waitFor();
  const close = page.locator(".news-banner:popover-open button");
  if (await close.isVisible()) await close.click();
  const bounds = await lights.boundingBox();
  const wire = await lights.locator("span").first().boundingBox();
  assert.equal(calls.length, 0);
  const move = (x, y) => page.mouse.move(bounds.x + x * wire.width / 1500, bounds.y + y * bounds.height / 107);
  const progress = page.locator(".asg-trail");
  const hint = page.locator(".asg-trail-hint");
  await page.emulateMedia({ reducedMotion: guest ? "reduce" : "no-preference" });
  for (let attempt = 1; attempt <= 3; attempt++) {
    await move(240, 75);
    await move(695, 65);
    await progress.waitFor({ timeout: 2500 });
    assert.equal(await progress.locator(".is-lit").count(), 2);
    await move(240, 75); // Visiting the same red again does not advance the counter.
    await move(397, 55); // Just inside the painted edge of the green bulb.
    assert.equal(await progress.locator(".is-lit").count(), 2);
    await move(1240, 65);
    assert.equal(await progress.locator(".is-lit").count(), 3);
    await move(420, 55);
    assert.equal(await lights.locator(".asg-new-year-bulb-held").count(), 0);
    assert.equal(await progress.evaluate(el => el.classList.contains("is-missed")), true);
    const flashes = await progress.locator(".is-lit").first().evaluate(el =>
      el.getAnimations().map(animation => animation.effect.getTiming().iterations));
    assert.deepEqual(flashes, guest ? [] : [2]);
    assert.equal(await hint.count(), attempt === 3 ? 1 : 0);
    await progress.waitFor({ state: "detached", timeout: 2000 });
  }
  assert.match(await hint.innerText(), guest ? /red bulbs/i : /Только красные/);
  assert.equal(calls.length, 0);
  await hint.waitFor({ state: "detached", timeout: 3500 });
  await move(240, 75);
  assert.equal(await progress.count(), 0);
  for (const [x, y] of [[695, 65], [1240, 65], [1740, 75], [2195, 65]]) await move(x, y);
  assert.equal(await hint.count(), 0);
  const board = page.locator(".asg-grid-times");
  await page.locator(".asg-start-row .is-lit").first().waitFor();
  assert.equal(await board.locator("tbody tr").count(), guest ? 10 : 11);
  assert.ok(await board.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.keyboard.press("Space");
  await page.locator('[data-ending="jump"]').waitFor();
  if (guest) {
    assert.match(await board.innerText(), /Steam/);
    assert.equal(calls.length, 1);
  } else {
    await board.locator(".is-mine td:last-child").filter({ hasText: /^7$/ }).waitFor();
    assert.deepEqual(calls.slice(1), [{ start: true }, { ticket: "fixture", ms: null }]);
  }
  await page.keyboard.press("Escape");
  await board.waitFor({ state: "detached" });
  await context.close();
}
try {
  await play(false);
  await play(true);
} finally {
  await browser.close();
}
