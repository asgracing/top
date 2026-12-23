import test from "node:test";
import assert from "node:assert/strict";
import { reasonChoice, reasonFields, reasonText, reasonsOf } from "../../v2/reports/model.js";

const ru = value => value;

test("one violation keeps the old field alone, several add the list with the main one first", () => {
  assert.deepEqual(reasonFields(["cheating"]), { reason_code: "cheating" });
  assert.deepEqual(reasonFields(["cheating", "other"]), { reason_code: "cheating", reason_codes: ["cheating", "other"] });
  assert.deepEqual(reasonsOf({ reason_code: "cheating" }), ["cheating"]);
  assert.deepEqual(reasonsOf({ reason_code: "cheating", reason_codes: ["cheating", "other"] }), ["cheating", "other"]);
});

test("violations are shown by name, an unknown code as other", () => {
  assert.equal(reasonText({ reason_code: "dangerous_driving", reason_codes: ["dangerous_driving", "abusive_behavior"] }, ru), "Опасное вождение; Оскорбления");
  assert.equal(reasonText({ reason_code: "<script>" }, ru), "Другое");
});

test("the choice keeps the order in which violations were marked", () => {
  const html = reasonChoice("reason", ["abusive_behavior", "dangerous_driving"], ru, true);
  assert.match(html, /data-order="abusive_behavior dangerous_driving"/);
  assert.equal(html.match(/ checked/g).length, 2);
  assert.match(html, /Не уверен/);
});
