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

let read, until = 0;
/** One copy serves the whole page for 12 seconds. */
export function front() {
  if (!read || Date.now() > until) {
    until = Date.now() + 12000;
    const early = window.asgFirstFront;
    delete window.asgFirstFront;
    read = Promise.resolve(early).then(answer => answer || sportJson('front/compact'))
      .then(openColumns, () => sportJson('front'))
      .then(answer => { useFront(answer); return answer; })
      .catch(error => { until = 0; throw error; });
  }
  return read;
}
