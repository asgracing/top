// What the account service publishes about any pilot: the Steam picture and the chosen title.
import {safeAvatarUrl} from '../features/auth/auth-model.js';
import {normalizePublicDriverTitle} from '../pages/driver/achievements-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {AUTH} from './addresses.js';

const client = createHttpClient({defaultTimeoutMs: 12000});

// One request for a pilot; a failed one can be repeated.
function once(part, read) {
  const known = new Map();
  return async id => {
    if (!id) return null;
    if (!known.has(id)) {
      known.set(id, client.requestJson(`${AUTH}drivers/${encodeURIComponent(id)}/${part}`, {cache: 'no-store', retries: 1})
        .then(read).catch(error => { known.delete(id); throw error; }));
    }
    return known.get(id);
  };
}
export const steamAvatar = once('steam-profile', answer => safeAvatarUrl(answer?.avatar_url));
export const pilotTitle = once('title', normalizePublicDriverTitle);
