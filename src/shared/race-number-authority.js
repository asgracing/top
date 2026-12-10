const PUBLICATION = 'https://auth.asgracing.ru/v1/race-number-publication';
let lastPublication;
let activeRead;

// The same confirmed number overlays archive and static profiles, including removals.
export async function confirmedRaceNumber(publicId, request = globalThis.fetch) {
  if (!/^drv_[0-9a-f]{12}$/u.test(publicId || '')) return undefined;
  if (!activeRead) {
    activeRead = (async () => {
      try {
        const response = await request(PUBLICATION, { credentials: 'omit', signal: AbortSignal.timeout(3500) });
        if (response.status === 404 && !lastPublication) return undefined;
        if (!response.ok) return lastPublication ?? null;
        const result = await response.json();
        if (!Number.isSafeInteger(result?.revision) || !Array.isArray(result.assignments) || result.assignments.length > 999) return lastPublication;
        const matches = new Map();
        const used = new Set();
        for (const row of result.assignments) {
          if (!/^drv_[0-9a-f]{12}$/u.test(row?.publicId || '') || !Number.isInteger(row.number)
              || row.number < 1 || row.number > 999 || matches.has(row.publicId) || used.has(row.number)) return lastPublication;
          matches.set(row.publicId, row.number);
          used.add(row.number);
        }
        if (!lastPublication || result.revision >= lastPublication.revision) lastPublication = { revision: result.revision, matches };
        return lastPublication;
      } catch {
        return lastPublication ?? null;
      }
    })().finally(() => { activeRead = undefined; });
  }
  const current = await activeRead;
  return current === undefined ? undefined : current?.matches.get(publicId) ?? null;
}

// Keep the original operation ID. Polling only reads its receipt and can stop while Main is offline.
export async function readNumberOutcome(operation, read, delay = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  if (!operation) return null;
  let receipt = operation;
  for (let attempt = 0; attempt < 3 && receipt.status === 'queued'; attempt++) {
    await delay(1500);
    try {
      const newer = await read(operation.operationId);
      if (newer?.operationId !== operation.operationId) break;
      receipt = newer;
    } catch {
      break;
    }
  }
  if (receipt.status === 'rejected') {
    const error = new Error(receipt.code);
    error.code = receipt.code;
    throw error;
  }
  return receipt;
}
