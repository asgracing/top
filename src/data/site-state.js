// What every page knows about the site now. Each module of src/data fills its own part,
// the pages only read it and subscribe to changes.
let state = {
  loading: {home: true, hourly: true, homeError: false},
  signIn: 'loading', auth: null, viewer: '', invitations: [],
  news: [], unreadNews: 0,
  servers: [], serversStale: true, updatedAt: null,
  announcement: null, schedule: null, targetMs: null, voteDisabled: true,
  votes: {count: null, voted: false, pending: false, error: false},
  donations: null, donationsLoading: false, donationsError: false,
  day: null, stats: null, winner: null, leaderboard: [], safety: [], tracks: [], online: [], onlineDays: [],
  clubs: null, clubsError: false, affiliationsRevision: 0,
};
let announced = false, waiting = false;
const listeners = new Set();

export const siteState = () => state;

/** Several changes in a row reach the pages as one. */
export function change(part) {
  state = {...state, ...part};
  if (waiting) return;
  waiting = true;
  queueMicrotask(() => {
    waiting = false;
    announced = true;
    for (const listener of listeners) listener(state);
  });
}

/** Calls the listener now, if the page already has something, and after every change. */
export function subscribe(listener) {
  listeners.add(listener);
  if (announced) listener(state);
  return () => listeners.delete(listener);
}
