// The buttons for the Discord account of the signed-in pilot.
import {tr} from './format.js';

/** What the pilot can do now, as pairs [change for changeDiscord, text of the button]. */
export function discordActions({linked, discord}) {
  if (!linked) return [];
  if (!discord?.linked) return [['start', tr('Привязать Discord', 'Link Discord')]];
  const unlink = ['unlink', tr('Отвязать Discord', 'Unlink Discord')];
  if (discord.syncStatus === 'unlink_pending') return [];
  return discord.syncStatus === 'error' ? [['sync', tr('Повторить обновление ролей', 'Retry role update')], unlink] : [unlink];
}
