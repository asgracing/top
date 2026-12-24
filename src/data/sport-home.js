// The sport part of the home page: the top of the tables, the pilot of the day, the last winner, activity by days.
import {change, siteState} from './site-state.js';
import {home} from './sport/ratings.js';

// 100 is the busiest day of the list; pilots weigh the most, races the least.
function withScore(days) {
  const entries = day => Number(day.race_participants_total) || Number(day.entries)
    || (Number(day.races) || 0) * (Number(day.avg_players_per_race) || 0);
  const share = value => {
    const top = Math.max(1, ...days.map(day => value(day) || 0));
    return day => Math.round((value(day) || 0) / top * 100);
  };
  const pilots = share(day => Number(day.unique_players)), starts = share(entries), races = share(day => Number(day.races));
  return days.map(day => ({...day, activity_score: Math.round(pilots(day) * 0.45 + starts(day) * 0.4 + races(day) * 0.15)}));
}

const lastWeek = days => [...days].sort((a, b) => a.date.localeCompare(b.date)).slice(-7).map(({date, unique_players: pilots}) =>
  ({date, label: date.slice(8, 10) + '.' + date.slice(5, 7), value: Number(pilots) || 0}));

export async function loadSportHome() {
  try {
    const {online, ...answer} = await home(), days = online.filter(day => day?.date);
    change({...answer, online: lastWeek(days), onlineDays: withScore(days),
      loading: {...siteState().loading, home: false, homeError: false}});
  } catch (error) {
    console.error('Sport data of the home page unavailable', error);
    change({loading: {...siteState().loading, home: false, homeError: true}});
  }
}
