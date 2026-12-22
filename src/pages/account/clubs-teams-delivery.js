// Follows one club/team command from the queue to Main and back, so the driver sees each stage.
// Main takes commands within 1-3 s (CLUB-11); 20 s covers a busy minute without polling forever.
// A command still pending after the window is not an error: it stays queued and applies later.

export const DELIVERY_STAGES = Object.freeze(["sent", "accepted", "saved"]);
const STAGE_BY_STATUS = Object.freeze({ pending: 0, leased: 1, applied: 2 });

export function deliveryStage(status) {
  return STAGE_BY_STATUS[status] ?? 0;
}

/**
 * Polls `read(id)` until the command is final or the window ends.
 * `onStage(index)` is called whenever the reached stage grows (0 sent, 1 accepted by Main, 2 saved).
 */
export async function followCommand(id, { read, onStage = () => {}, windowMs = 20000, intervalMs = 1000, firstDelayMs = 400, sleep } = {}) {
  const wait = sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  let latest = { id, status: "pending", final: false, errorCode: null };
  let reached = 0;
  onStage(0);
  let elapsed = 0;
  let delay = firstDelayMs;
  // Each round: wait, read once; a failed read keeps the last known state (unknown is not rejected).
  while (!latest.final && elapsed + delay <= windowMs) {
    await wait(delay);
    elapsed += delay;
    delay = intervalMs;
    try {
      const next = await read(id);
      if (next) latest = next;
    } catch {
      continue;
    }
    const stage = latest.final && latest.status !== "applied" ? reached : deliveryStage(latest.status);
    if (stage > reached) {
      for (let index = reached + 1; index <= stage; index += 1) onStage(index);
      reached = stage;
    }
  }
  return latest;
}

/**
 * The stage box in the corner of the page. Text comes from the caller (localized).
 * Returns { stage(index), finish(kind, text) }; the box removes itself a few seconds after finish.
 */
export function createDeliveryStatus(documentRef, { title, labels }) {
  documentRef.querySelector(".ct-sync")?.remove();
  const box = documentRef.createElement("div");
  box.className = "ct-sync";
  box.setAttribute("role", "status");
  box.setAttribute("aria-live", "polite");
  const heading = documentRef.createElement("strong");
  heading.textContent = title;
  const list = documentRef.createElement("ol");
  const items = labels.map(label => {
    const item = documentRef.createElement("li");
    item.textContent = label;
    list.append(item);
    return item;
  });
  const result = documentRef.createElement("p");
  result.hidden = true;
  box.append(heading, list, result);
  documentRef.body.append(box);
  return {
    stage(index) {
      items.slice(0, index + 1).forEach(item => item.classList.add("is-done"));
    },
    finish(kind, text) {
      box.dataset.kind = kind;
      if (text) {
        result.textContent = text;
        result.hidden = false;
      }
      setTimeout(() => box.remove(), kind === "error" ? 9000 : 5000);
    }
  };
}
