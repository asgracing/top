import test from "node:test";
import assert from "node:assert/strict";

import {
  canUploadEntityLogo,
  LogoUploadError,
  inspectLogoFile,
  normalizeAssetResponse,
  validateLogoFile
} from "../../src/pages/account/logo-upload-model.js";

const file = (overrides = {}) => ({ type: "image/png", size: 1024, ...overrides });

test("allows logo upload only to approved heads and captains", () => {
  assert.equal(canUploadEntityLogo({ type: "club", role: "head", status: "approved", pendingRevision: false }, true), true);
  assert.equal(canUploadEntityLogo({ type: "team", role: "captain", status: "approved", pendingRevision: false }, true), true);
  assert.equal(canUploadEntityLogo({ type: "club", role: "member", status: "approved", pendingRevision: false }, true), false);
  assert.equal(canUploadEntityLogo({ type: "team", role: "member", status: "approved", pendingRevision: false }, true), false);
  assert.equal(canUploadEntityLogo({ type: "team", role: "captain", status: "pending", pendingRevision: false }, true), false);
  assert.equal(canUploadEntityLogo({ type: "club", role: "head", status: "approved", pendingRevision: true }, true), false);
  assert.equal(canUploadEntityLogo({ type: "club", role: "head", status: "approved", pendingRevision: false }, false), false);
});

test("accepts only bounded PNG, JPEG and WebP files", () => {
  assert.deepEqual(validateLogoFile(file()), { mediaType: "image/png", byteSize: 1024 });
  assert.deepEqual(validateLogoFile(file({ type: "image/jpeg" })).mediaType, "image/jpeg");
  assert.throws(() => validateLogoFile(file({ type: "image/gif" })), /image_media_type_not_allowed/);
  assert.throws(() => validateLogoFile(file({ size: 5 * 1024 * 1024 + 1 })), /image_too_large/);
  assert.throws(() => validateLogoFile(file({ size: 0 })), /image_empty/);
});

test("decodes square dimensions and closes the temporary bitmap", async () => {
  let closed = false;
  const source = file();
  const result = await inspectLogoFile(source, {
    decode: async () => ({ width: 512, height: 512, close() { closed = true; } })
  });
  assert.deepEqual(result, {
    mediaType: "image/png", byteSize: 1024, width: 512, height: 512, recommendedSizeMet: true, file: source
  });
  assert.equal(closed, true);
  await assert.rejects(() => inspectLogoFile(file(), { decode: async () => ({ width: 512, height: 256 }) }), LogoUploadError);
  await assert.rejects(() => inspectLogoFile(file(), { decode: async () => ({ width: 9000, height: 9000 }) }), /image_dimensions_too_large/);
});

test("redraws large and WebP pictures to at most 1024 before upload", async () => {
  const calls = [];
  const redraw = async (_bitmap, side, mediaType) => { calls.push([side, mediaType]); return { size: 900000, type: mediaType }; };
  const run = (type, width) => inspectLogoFile(file({ type }), { redraw, decode: async () => ({ width, height: width }) });
  assert.equal((await run("image/png", 4096)).file.type, "image/png");
  await run("image/jpeg", 2048);
  await run("image/webp", 600);
  assert.deepEqual(calls, [[1024, "image/png"], [1024, "image/jpeg"], [600, "image/png"]]);
  await assert.rejects(() => inspectLogoFile(file(), { redraw: async () => null, decode: async () => ({ width: 2048, height: 2048 }) }), /image_decode_failed/);
});

test("normalizes asset queue responses without retaining raw receipt data", () => {
  const result = normalizeAssetResponse({ asset: {
    asset_id: "cta_123", status: "rejected",
    receipt: { signature: "secret", error: { code: "version_conflict", message: "raw backend text" } }
  } });
  assert.deepEqual(result, { id: "cta_123", status: "rejected", final: true, errorCode: "version_conflict" });
  assert.equal(JSON.stringify(result).includes("raw backend"), false);
  assert.throws(() => normalizeAssetResponse({ asset: { asset_id: "<bad>", status: "pending" } }), /invalid_asset_response/);
});
