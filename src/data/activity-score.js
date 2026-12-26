// 100 is the busiest day of the list; pilots weigh the most, races the least.
export function withScore(days) {
  const entries = day => Number(day.race_participants_total) || Number(day.entries)
    || (Number(day.races) || 0) * (Number(day.avg_players_per_race) || 0);
  const share = value => {
    const top = Math.max(1, ...days.map(day => value(day) || 0));
    return day => Math.round((value(day) || 0) / top * 100);
  };
  const pilots = share(day => Number(day.unique_players)), starts = share(entries), races = share(day => Number(day.races));
  return days.map(day => ({...day, activity_score: Math.round(pilots(day) * 0.45 + starts(day) * 0.4 + races(day) * 0.15)}));
}
