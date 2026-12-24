// Why a signed-in pilot cannot enter a server: an empty line when nothing prevents it.
import {siteState} from '../src/data/site-state.js';
import {serverSrRestriction} from './models.js';
import {text} from './page-tools.js';

export function serverAdmission(server) {
  const restriction = serverSrRestriction(server, siteState().auth);
  if (!restriction) return '';
  const actual = restriction.actual.toFixed(2), required = restriction.required.toFixed(2);
  return text(`Вашего SR недостаточно для входа: ваш SR ${actual}, требуется SR ${required}.`,
    `Your SR is too low to join: your SR ${actual}, required SR ${required}.`);
}
