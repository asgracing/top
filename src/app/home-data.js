// Reads of the home page: the next race with its votes, results and totals of the project.
import {loadNextRace, showRememberedVote} from '../data/next-race.js';
import {loadSportHome} from '../data/sport-home.js';
import {voteStorageKey} from '../data/votes.js';

export function loadHomeBlocks() {
  void loadNextRace();
  void loadSportHome();
  // Another tab of the site voted.
  addEventListener('storage', ({key}) => { if (key === voteStorageKey) showRememberedVote(); });
}
