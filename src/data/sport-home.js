// The sport part of the home page: the top of the tables, the pilot of the day, the last winner, activity by days.
import {change, siteState} from './site-state.js';
import {home} from './sport/ratings.js';

export async function loadSportHome() {
  try {
    const {online, ...answer} = await home(), days = online.filter(day => day?.date);
    change({...answer, onlineDays: days,
      loading: {...siteState().loading, home: false, homeError: false}});
  } catch (error) {
    console.error('Sport data of the home page unavailable', error);
    change({loading: {...siteState().loading, home: false, homeError: true}});
  }
}
