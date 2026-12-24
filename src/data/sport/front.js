// The first answer of V3: the top of every table, the last races and the pilots that are visible in them.
import {sportJson} from './api.js';
import {useFront} from './state.js';

// The safety table comes as columns: it is four times smaller than rows.
function openColumns(front) {
  const columns = front.safety, people = {...front.people}, now = {...front.now};
  const fields = Object.keys(columns).filter(name => !/^(person_|known$|now$)/.test(name));
  const safety = (columns.pilot || []).map((pilot, i) => {
    if (columns.known[i]) people[pilot] =
      {pilot, driver: columns.person_driver[i], code: columns.person_code[i], race_number: columns.person_race_number[i]};
    if (columns.now[i] != null) now[pilot] = columns.now[i];
    return Object.fromEntries(fields.map(name => [name, columns[name][i]]));
  });
  return {...front, safety, people, now};
}

let read, until = 0, everybody = false;
/**
 * The short answer has ten lines of the safety table and only the pilots that are visible before the first click.
 * whole: the table and the numbers of races of everybody, 150 KB more. After it was needed once, the page keeps asking for it.
 * One copy serves the whole page for 12 seconds.
 */
export function front({whole = false} = {}) {
  if (whole && !everybody) {
    everybody = true;
    read = null;
  }
  if (!read || Date.now() > until) {
    until = Date.now() + 12000;
    const early = everybody ? null : window.asgFirstFront, all = everybody;
    delete window.asgFirstFront;
    const longer = () => sportJson('front/compact').then(openColumns, () => sportJson('front'));
    read = (all ? longer() : Promise.resolve(early).then(answer => answer || sportJson('front/short')).catch(longer))
      // The whole answer that was asked for meanwhile knows more pilots.
      .then(answer => { if (all === everybody) useFront(answer); return answer; })
      .catch(error => { until = 0; throw error; });
  }
  return read;
}
