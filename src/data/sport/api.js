// Requests to the V3 sports data of this site.
export async function sportJson(path) {
  const response = await fetch('/v3/api/' + path, {cache: path === 'revision' ? 'no-store' : 'no-cache'});
  if (!response.ok) throw Error('Sport V3 unavailable');
  return response.json();
}

// How many counted races a pilot has: now, and at the time of each race. Needed for the calibration mark.
async function startsJson(scope = '') {
  const response = await fetch('/v3/live/experience' + (scope && '/' + scope), {cache: 'no-cache'});
  return response.ok ? response.json() : null;
}
/** scope: a pilot, a race, or nothing for everybody. */
export async function readStarts(scope = '') {
  const known = /^(drv_[a-f0-9]{12}|[a-f0-9]{64})$/.test(scope);
  const answer = known && await startsJson(scope) || await startsJson();
  if (!answer) throw Error('Experience unavailable');
  return answer;
}

/** Everything the window of a race shows in one answer: protocol, qualifying, names and numbers of races of its pilots. */
export async function readRaceWindow(sha) {
  const response = await fetch('/v3/live/race/' + sha, {cache: 'no-cache'});
  if (!response.ok) throw Error('Race unavailable');
  return response.json();
}

export const isDriverId = id => /^drv_[a-f0-9]{12}$/.test(id);
export const isRaceId = id => /^hist_[a-f0-9]{64}$/.test(id);
