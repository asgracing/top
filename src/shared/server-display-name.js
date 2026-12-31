// Strip the website prefix and command/advertising suffix from ACC names.
export function trimServerNameAffixes(value) {
  return String(value || '').trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?asgracing\.ru\s*\|\s*/i, '')
    .replace(/\s*(?:\|\s*)?!rank\b.*$/i, '')
    .trim();
}

// Preserve the circuit when it is not already part of the public server name.
export function raceVenue(race, circuit) {
  const server = trimServerNameAffixes(race.server_name);
  if (!server || server === 'ASG Racing') return circuit;
  if (!circuit || server.toLowerCase().includes(circuit.toLowerCase())) return server;
  return circuit + ' · ' + server;
}
