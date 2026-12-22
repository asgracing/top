import test from "node:test";
import assert from "node:assert/strict";
import { deliveryStage, followCommand } from "../../src/pages/account/clubs-teams-delivery.js";

const noSleep = async () => {};

function reader(sequence) {
  let index = 0;
  return async id => {
    const next = sequence[Math.min(index, sequence.length - 1)];
    index += 1;
    if (next instanceof Error) throw next;
    return { id, ...next };
  };
}

test("delivery stages map queue statuses", () => {
  assert.equal(deliveryStage("pending"), 0);
  assert.equal(deliveryStage("leased"), 1);
  assert.equal(deliveryStage("applied"), 2);
  assert.equal(deliveryStage("rejected"), 0);
});

test("a command taken by Main and applied reports every stage once", async () => {
  const stages = [];
  const latest = await followCommand("c1", {
    sleep: noSleep,
    onStage: index => stages.push(index),
    read: reader([{ status: "pending", final: false }, { status: "leased", final: false }, { status: "applied", final: true }])
  });
  assert.equal(latest.status, "applied");
  assert.deepEqual(stages, [0, 1, 2]);
});

test("an applied first answer still shows the accepted stage", async () => {
  const stages = [];
  await followCommand("c2", { sleep: noSleep, onStage: index => stages.push(index), read: reader([{ status: "applied", final: true }]) });
  assert.deepEqual(stages, [0, 1, 2]);
});

test("a rejected command stops without claiming it was saved", async () => {
  const stages = [];
  const latest = await followCommand("c3", {
    sleep: noSleep,
    onStage: index => stages.push(index),
    read: reader([{ status: "leased", final: false }, { status: "rejected", final: true, errorCode: "already_member" }])
  });
  assert.equal(latest.status, "rejected");
  assert.equal(latest.errorCode, "already_member");
  assert.deepEqual(stages, [0, 1]);
});

test("a failed read is not a rejection and the window bounds polling", async () => {
  let reads = 0;
  const latest = await followCommand("c4", {
    sleep: noSleep,
    windowMs: 3400,
    read: async () => {
      reads += 1;
      throw new Error("offline");
    }
  });
  assert.equal(latest.status, "pending");
  assert.equal(latest.final, false);
  // 400 ms first, then every 1000 ms: 0.4, 1.4, 2.4, 3.4 s.
  assert.equal(reads, 4);
});
