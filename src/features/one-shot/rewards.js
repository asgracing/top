// Who is rewarded for an event. The places come from the table that the pilots see, the prizes from the rules of the event.

/**
 * awards: what has been given already. ready: who can be rewarded now; wrong: rewards that no longer agree with the table,
 * because the judges have corrected it. A crew has no profile, so it stands in its group and cannot be rewarded by the button.
 */
export function rewardPlan(event, results, awards) {
  const given = new Map(awards.map(award => [award.public_id, award]));
  const finishers = results.rows.filter(row => row.finished).map(row => ({id: row.id, name: row.name, place: row.position, prize: row.prize, award: given.get(row.id) || null}));
  const agrees = pilot => !pilot.award || pilot.award.place === pilot.place;
  const groups = event.prizes.map(prize => ({prize, pilots: finishers.filter(pilot => pilot.prize === prize)}));
  if (event.badge) groups.push({prize: null, pilots: finishers.filter(pilot => !pilot.prize)});
  return {
    groups: groups.filter(group => group.pilots.length),
    ready: finishers.filter(pilot => pilot.id && !pilot.award && (pilot.prize || event.badge)),
    wrong: awards.filter(award => !finishers.some(pilot => pilot.id === award.public_id && agrees(pilot)))
      .map(award => ({...award, name: results.rows.find(row => row.id === award.public_id)?.name || award.public_id})),
  };
}
