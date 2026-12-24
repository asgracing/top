import { bootstrapLegacyPage } from "./legacy-bootstrap.js";
import { applyRandomTrackBackground } from "../features/server-status/track-background.js";

applyRandomTrackBackground(document);

await bootstrapLegacyPage("races");
