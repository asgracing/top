import test from "node:test";
import assert from "node:assert/strict";
import { normalizeNotifications, notificationTarget } from "../../src/features/auth/personal-notifications.js";
import { sanctionAppeal, sanctionTerm } from "../../v2/reports/notification-copy.js";

test("private inbox allowlists event types and strips identity and arbitrary links", () => {
  const payload = normalizeNotifications({ linked: true, unread_count: 2, latest_id: 4, next_before: 2, items: [
    { id: 4, event_type: "invitation.team", actionable: true, details: { target_display_name: "Team <script>", initiated_by_public_id: "drv_abc", steam_id: "secret", url: "javascript:alert(1)" } },
    { id: 3, event_type: "ban.issued", read: true, details: { active_strikes: 0 } },
    { id: 2, event_type: "unknown" }, { id: -1, event_type: "ban.issued" },
  ] });
  assert.equal(payload.items.length, 2);
  assert.equal(payload.items[0].details.name, "Team <script>");
  assert.equal(payload.items[0].details.senderId, "drv_abc");
  assert.equal(payload.items[1].details.strikes, 0);
  assert.equal(payload.items[1].read, true);
  assert.doesNotMatch(JSON.stringify(payload), /steam_id|javascript:|secret/);
});
test("navigation uses verified profile and fixed account routes", () => {
  assert.equal(notificationTarget({ type: "ban.issued" }, "drv_abc", "en"), "/en/driver/?id=drv_abc");
  assert.equal(notificationTarget({ type: "invitation.team" }, "drv_abc"), "/account/");
  assert.equal(normalizeNotifications({ unread_count: -5 }).unread, 0);
});
test("sanction cards show the term and the way to appeal", () => {
  const card = (event_type, details = {}) => normalizeNotifications({ items: [{ id: 1, event_type, details }] }).items[0];
  const id = `rpt_${"a".repeat(24)}`;
  const one = card("strike.issued", { strike_term: { state: "scheduled", dates: ["2027-02-20T21:15:50Z"] }, appeal_report_id: id });
  assert.equal(sanctionTerm(one, "ru"), "Сгорит 21.02.2027");
  assert.deepEqual(card("ban.issued", { reason_codes: ["cheating", 5, "other"] }).details.reasonCodes, ["cheating", "other"]);
  assert.equal(sanctionAppeal(one, "en").href, `/en/reports/?id=${id}`);
  const two = card("strike.issued", { strike_term: { state: "scheduled", dates: ["2027-02-20T21:15:50Z", "2027-04-21T21:15:50Z", "bad"] } });
  assert.equal(sanctionTerm(two, "ru"), "Сгорят по очереди: 21.02.2027 и 22.04.2027");
  assert.equal(sanctionAppeal(two, "ru").href, "/#rules");
  assert.match(sanctionTerm(card("strike.issued", { strike_term: { state: "paused", dates: [] } }), "ru"), /Отсчёт остановлен/);
  assert.match(sanctionTerm(card("ban.issued"), "ru"), /Бессрочно/);
  const timed = card("ban.issued", { comment: "Бан на 21 день, до 12.01.2027 00:15 МСК. Таран на старте" });
  assert.equal(sanctionTerm(timed, "ru"), "Срок: 21 день, до 12.01.2027 00:15 МСК");
  assert.equal(sanctionTerm(timed, "en"), "Term: 21 days, until 12.01.2027 00:15 Moscow time");
  assert.equal(sanctionTerm(card("strike.issued"), "ru"), "");
  assert.equal(sanctionTerm(card("strike.revoked"), "ru"), "");
  assert.equal(sanctionAppeal(card("strike.revoked"), "ru"), null);
  assert.equal(sanctionAppeal(card("ban.issued", { appeal_report_id: "javascript:alert(1)" }), "ru").href, "/#rules");
});
