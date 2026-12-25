// Subscriptions that wait for the pilot or for the end of another subscription, and the rewards of events.
import {prizeName} from '../../src/features/one-shot/prize-name.js';
import {formatMoscowDateTime} from '../../src/shared/time.js';
import {siteHref} from '../site-routing.js';

/** One line for every grant that is not simply the tier shown above. start: null when the pilot may not press. */
export function grantLines(grants, {text, language, start}) {
  const when = value => formatMoscowDateTime(value, language === 'en' ? 'en-GB' : 'ru-RU');
  return grants.filter(grant => grant.event || grant.state !== 'active').map(grant => {
    const line = document.createElement('p'), title = document.createElement('b'), message = document.createElement('small');
    line.className = 'support-grant';
    message.setAttribute('role', 'status');
    title.textContent = grant.days ? prizeName({kind: grant.tier, days: grant.days}, text, language) : grant.tier.toUpperCase();
    line.append(title);
    if (grant.event) {
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = siteHref('one-shot/event/', language) + '?id=' + encodeURIComponent(grant.slug);
      link.textContent = `«${grant.event[language] || grant.event.ru}», ${grant.place}${text(' место', ' place')}`;
      line.append(link);
    }
    message.textContent = grant.state === 'active' ? text('Действует до ', 'Works until ') + when(grant.ends_at)
      : grant.state === 'claim' ? text('Включи до ', 'Start before ') + when(grant.claim_until)
        : text('Начнётся сама, когда закончится текущая подписка. Дни не сгорают.', 'Starts by itself when the current subscription ends. No days are lost.');
    line.append(message);
    if (grant.state === 'claim' && start) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button primary';
      button.textContent = text('Включить', 'Start');
      button.onclick = async () => {
        button.disabled = true;
        if (await start(grant, message) === false) button.disabled = false;
      };
      line.append(button);
    }
    return line;
  });
}
