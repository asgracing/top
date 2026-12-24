import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

import {
  applyRandomTrackBackground,
  normalizeTrackBackgroundCode,
  resolveTrackBackgroundFile,
  selectRandomTrackBackgroundFile,
  TRACK_BACKGROUND_CAROUSEL_FILES
} from "../../src/features/server-status/track-background.js";

test("resolves server backgrounds directly from ACC track codes", () => {
  assert.equal(resolveTrackBackgroundFile("monza"), "monza.jpg");
  assert.equal(resolveTrackBackgroundFile("mount_panorama"), "mount_panorama.jpg");
  assert.equal(resolveTrackBackgroundFile("Mount Panorama"), "mount_panorama.jpg");
  assert.equal(resolveTrackBackgroundFile("nurburgring_24h"), "nurburgring_24h.jpg");
});

test("normalizes safe aliases and rejects unknown assets", () => {
  assert.equal(normalizeTrackBackgroundCode(" Laguna-Seca "), "laguna_seca");
  assert.equal(resolveTrackBackgroundFile("lagunaseca"), "laguna_seca.jpg");
  assert.equal(resolveTrackBackgroundFile("../../private"), null);
  assert.equal(resolveTrackBackgroundFile("unknown_track"), null);
});

test("the carousel shows every track that has a picture, once", () => {
  assert.equal(TRACK_BACKGROUND_CAROUSEL_FILES.length, 25);
  assert.equal(new Set(TRACK_BACKGROUND_CAROUSEL_FILES).size, 25);
  for (const file of TRACK_BACKGROUND_CAROUSEL_FILES) {
    assert.equal(resolveTrackBackgroundFile(file.replace(".jpg", "")), file);
    assert.ok(existsSync(new URL("../../assets/" + file, import.meta.url)), file);
  }
});

test("selects deterministic carousel boundaries from an injected random source", () => {
  assert.equal(selectRandomTrackBackgroundFile(() => 0), "barcelona.jpg");
  assert.equal(selectRandomTrackBackgroundFile(() => 0.5), "nurburgring.jpg");
  assert.equal(selectRandomTrackBackgroundFile(() => 1), "zolder.jpg");
  assert.equal(selectRandomTrackBackgroundFile(() => Number.NaN), "barcelona.jpg");
  assert.equal(selectRandomTrackBackgroundFile(() => 0, "barcelona.jpg"), "brands_hatch.jpg");
  assert.notEqual(selectRandomTrackBackgroundFile(() => 0.5, "nurburgring.jpg"), "nurburgring.jpg");
});

test("applies a random background and persists it to prevent an immediate repeat", () => {
  const properties = new Map();
  const values = new Map([["asgLastTrackBackground", "barcelona.jpg"]]);
  const documentRef = {
    body: {
      dataset: {},
      style: {
        setProperty(name, value) {
          properties.set(name, value);
        }
      }
    }
  };
  const storage = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    }
  };

  assert.equal(applyRandomTrackBackground(documentRef, storage, () => 0), "brands_hatch.jpg");
  assert.equal(documentRef.body.dataset.pageTrackBackground, "brands_hatch.jpg");
  assert.match(properties.get("--page-track-background"), /assets\/track-scenes\/v1\/\d+\/brands_hatch-morning-dry\.webp/);
  assert.equal(values.get("asgLastTrackBackground"), "brands_hatch.jpg");
});
