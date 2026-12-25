const TIERS = {pro: 'PRO', vip: 'VIP', supporter: 'Supporter'};

const term = (days, text) => days === 30 ? text('месяц', '1 month') : days % 30 === 0 && days < 365 ? text(days / 30 + ' мес.', days / 30 + ' months') : text(days + ' дн.', days + ' days');

/** Name of a reward: the title of a prize or the level with its term. */
export function prizeName(prize, text, language) {
  if (prize.kind === 'prize') return prize.title?.[language] || text('Приз', 'Prize');
  return (TIERS[prize.kind] || prize.kind) + (prize.days ? ', ' + term(prize.days, text) : '');
}
