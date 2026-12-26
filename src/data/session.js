// Who is signed in. The account service keeps the session, the page only asks about it.
import {buildAuthReturnPath, normalizeAuthPayload, safeDiscordAuthorizationUrl, withRatings} from '../features/auth/auth-model.js';
import {createHttpClient} from '../shared/http-client.js';
import {AUTH} from './addresses.js';
import {change, siteState} from './site-state.js';

const client = createHttpClient({defaultTimeoutMs: 8000});
let request = null;

export const signInUrl = () => `${AUTH}auth/steam/start?return_path=${encodeURIComponent(buildAuthReturnPath(location))}`;

function show(auth, signIn = 'ready') {
  if (signIn === 'ready') window.ASGLegal?.sessionReady?.(auth.authenticated);
  const actions = auth.authenticated ? auth.clubsTeams?.membershipActions || [] : [];
  change({
    auth, signIn, viewer: auth.authenticated && auth.linked ? String(auth.driver?.publicId || '') : '',
    invitations: actions.filter(action => action.actionType === 'invitation' && action.resolutionRole === 'subject'),
  });
}

/** Asks again. A failed repeat keeps the pilot who is already shown. */
export async function refreshSession() {
  request?.abort();
  const own = request = new AbortController();
  try {
    const answer = await client.requestJson(AUTH + 'me',
      {credentials: 'include', cache: 'no-store', headers: {Accept: 'application/json'}, signal: own.signal, retries: 1});
    const auth = normalizeAuthPayload(await withRatings(answer));
    if (own === request) show(auth);
  } catch {
    if (own === request && siteState().signIn !== 'ready') show({authenticated: false}, 'error');
  }
}

export function retrySignIn() {
  change({signIn: 'loading'});
  return refreshSession();
}

const send = path => fetch(AUTH + path, {method: 'POST', credentials: 'include', cache: 'no-store',
  headers: {Accept: 'application/json', 'X-CSRF-Token': siteState().auth?.csrfToken || ''}});

export async function signOut() {
  if ((await send('auth/logout')).ok) show({authenticated: false});
}

export function startSession() {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshSession(); });
  setInterval(() => {
    // Rights, numbers and invitations of a pilot can change. A visitor without an account has nothing to refresh.
    if (!document.hidden && (siteState().auth?.authenticated || siteState().signIn === 'error')) void refreshSession();
  }, 30000);
  return refreshSession();
}

/** change: start (link an account), sync (send the roles again) or unlink. Throws when the service refuses. */
export async function changeDiscord(change) {
  const back = change === 'start' ? '?return_path=' + encodeURIComponent(buildAuthReturnPath(location)) : '';
  const response = await send('auth/discord/' + change + back);
  if (!response.ok) throw Error((await response.json().catch(() => null))?.detail || 'HTTP ' + response.status);
  if (change !== 'start') return refreshSession();
  const address = safeDiscordAuthorizationUrl((await response.json())?.authorization_url);
  if (!address) throw Error('Discord: wrong address');
  location.assign(address);
}
