// What the account service answers about the visitor, checked and brought to one form.
import { normalizeClubsTeamsAuthState } from "./clubs-teams-auth-model.js";

const MIN_TITLE_DEFINITIONS_VERSION = 6;
const AVATAR_HOSTS = new Set(["steamcdn-a.akamaihd.net"]);

function safeText(value, maxLength = 160) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function objectValue(value) {
  return value && typeof value === "object" ? value : null;
}

function safeMetric(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeDriverTitle(raw) {
  if (!raw || typeof raw !== "object") return null;
  const achievementId = safeText(raw.achievement_id, 128);
  const title = safeText(raw.title, 180);
  if (!achievementId || !/^[a-z0-9_]+$/.test(achievementId) || !title) return null;
  return {
    achievementId,
    title,
    description: safeText(raw.description, 360),
    icon: safeText(raw.icon, 16),
    earnedAt: safeText(raw.earned_at, 64) || null
  };
}

export function eloCategoryId(value) {
  const rating = safeMetric(value);
  if (rating === null) return null;
  if (rating >= 1350) return 1;
  if (rating >= 1250) return 2;
  if (rating >= 1150) return 3;
  if (rating >= 1050) return 4;
  if (rating >= 950) return 5;
  return 6;
}

export function srCategory(value, explicit = "") {
  const normalized = safeText(explicit, 1).toUpperCase();
  if (["A", "B", "C"].includes(normalized)) return normalized;
  const rating = safeMetric(value);
  if (rating === null) return null;
  if (rating >= 5) return "A";
  if (rating >= 2.5) return "B";
  return "C";
}

export function safeAvatarUrl(value) {
  try {
    const url = new URL(String(value || ""));
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    if (!AVATAR_HOSTS.has(host) && !host.endsWith(".steamstatic.com")) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function safeDriverProfileUrl(value, language = "en") {
  const raw = safeText(value, 512);
  if (!raw.startsWith("/driver/?id=")) return null;
  try {
    const url = new URL(raw, "https://asgracing.ru");
    if (url.origin !== "https://asgracing.ru" || url.pathname !== "/driver/") return null;
    const safeUrl = `${url.pathname}${url.search}`;
    return language === "ru" ? `/ru${safeUrl}` : safeUrl;
  } catch {
    return null;
  }
}

export function safeDiscordAuthorizationUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (
      url.protocol !== "https:"
      || url.hostname !== "discord.com"
      || url.port
      || url.username
      || url.password
      || url.pathname !== "/oauth2/authorize"
    ) return null;
    return url.href;
  } catch {
    return null;
  }
}

// The sign-in service knows who the pilot is; the place and the ratings come from the sport data.
export async function withRatings(payload) {
  const id = payload?.linked && payload.driver?.public_id;
  if (!/^drv_[a-f0-9]{12}$/.test(id || "")) return payload;
  const summary = await fetch(`/v3/api/profile/${id}/summary`, { credentials: "omit", signal: AbortSignal.timeout(3500) })
    .then(response => response.ok ? response.json() : null).catch(() => null);
  if (summary?.public_id !== id) return payload;
  const { rank, elo, sr } = summary;
  return { ...payload, driver: { ...payload.driver, rank, elo, sr, sr_category: null } };
}

export function normalizeAuthPayload(payload) {
  if (!payload || payload.authenticated !== true) return { authenticated: false };
  const rawDriver = payload.linked === true && objectValue(payload.driver)
    ? {
        publicId: safeText(payload.driver.public_id, 160),
        displayName: safeText(payload.driver.display_name, 160),
        profileUrl: safeDriverProfileUrl(payload.driver.profile_url),
        rank: safeMetric(payload.driver.rank),
        elo: safeMetric(payload.driver.elo),
        sr: safeMetric(payload.driver.sr),
        srCategory: srCategory(payload.driver.sr, payload.driver.sr_category)
      }
    : null;
  const driver = rawDriver?.publicId && rawDriver.displayName && rawDriver.profileUrl ? rawDriver : null;
  const steam = objectValue(payload.steam)
    ? {
        personaName: safeText(payload.steam.persona_name, 128),
        avatarUrl: safeAvatarUrl(payload.steam.avatar_url)
      }
    : { personaName: "", avatarUrl: null };
  const rawDiscord = objectValue(payload.discord);
  const syncStatus = ["pending", "synced", "error", "unlink_pending"].includes(rawDiscord?.sync_status)
    ? rawDiscord.sync_status
    : null;
  const discord = {
    linked: rawDiscord?.linked === true,
    syncStatus
  };
  const rawPreferences = objectValue(payload.preferences) ?? {};
  const rawRaceNumber = safeMetric(rawPreferences.race_number);
  const raceNumber = Number.isInteger(rawRaceNumber) && rawRaceNumber >= 1 && rawRaceNumber <= 999
    ? rawRaceNumber
    : null;
  const rawPending = objectValue(rawPreferences.pending_request);
  const pendingNumber = safeMetric(rawPending?.race_number);
  const retention = rawPreferences.retention ?? {};
  const supportProtection = retention.support_protected_indefinitely === true
    || safeText(retention.support_protected_until, 64);
  const preferences = {
    raceNumber,
    pendingRequest: rawPending && Number.isInteger(pendingNumber) && pendingNumber >= 1 && pendingNumber <= 999
      ? {
          requestId: safeText(rawPending.request_id, 160),
          raceNumber: pendingNumber,
          status: rawPending.status === "pending" ? "pending" : null,
          requestedAt: safeText(rawPending.requested_at, 64)
        }
      : null,
    canChange: rawPreferences.can_change === true,
    ...(Array.isArray(rawPreferences.number_operations) && rawPreferences.number_operations.length
      ? { numberProcessing: true } : {}),
    permanent: retention.permanent === true,
    ...(supportProtection && {supportProtection}),
    expiresAt: retention.activity_verified === true ? safeText(retention.expires_at, 64) || null : null,
    nextChangeAt: safeText(rawPreferences.next_change_at, 64) || null,
    blockedReason: ["driver_banned", "driver_profile_required"].includes(rawPreferences.blocked_reason)
      ? rawPreferences.blocked_reason
      : null
  };
  const rawTitles = objectValue(payload.titles) ?? {};
  const definitionsVersion = safeMetric(rawTitles.definitions_version);
  const currentTitleCatalog = definitionsVersion !== null
    && definitionsVersion >= MIN_TITLE_DEFINITIONS_VERSION;
  const availableTitles = (currentTitleCatalog && Array.isArray(rawTitles.available) ? rawTitles.available : [])
    .map(normalizeDriverTitle)
    .filter(Boolean)
    .slice(0, 100);
  const selectedAchievementId = safeText(rawTitles.selected_achievement_id, 128);
  const titles = {
    enabled: rawTitles.enabled === true && currentTitleCatalog,
    definitionsVersion,
    revision: safeText(rawTitles.revision, 160) || null,
    selectedAchievementId: availableTitles.some(item => item.achievementId === selectedAchievementId)
      ? selectedAchievementId
      : null,
    active: currentTitleCatalog ? normalizeDriverTitle(rawTitles.active) : null,
    available: availableTitles
  };
  const permissions = {
    moderationIssue: payload.permissions?.moderation_issue === true,
    portalManage: payload.permissions?.portal_manage === true,
    ...(payload.permissions?.support_manage === true ? {supportManage:true} : {}),
    ...(payload.permissions?.support_finance_manage === true ? {supportFinanceManage:true} : {}),
    ...(payload.permissions?.support_grants_manage === true ? {supportGrantsManage:true} : {}),
    siteAppearanceManage: payload.permissions?.site_appearance_manage === true
  };
  return {
    authenticated: true,
    ...(payload.driver_names_enabled === true ? {driverNamesEnabled: true} : {}),
    linked: Boolean(driver),
    driver,
    steam,
    discord,
    preferences,
    titles,
    permissions,
    clubsTeams: normalizeClubsTeamsAuthState(payload.clubs_teams),
    csrfToken: safeText(payload.csrf_token, 256)
  };
}

export function buildAuthReturnPath(locationRef = globalThis.location) {
  const pathname = String(locationRef?.pathname || "/");
  const search = String(locationRef?.search || "");
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.includes("\\")) return "/";
  const value = `${pathname}${search}`;
  return value.length <= 1800 ? value : pathname.slice(0, 1800) || "/";
}
