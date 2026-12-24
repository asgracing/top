// Runs before everything else on the home page: asks for the next race while the scripts are still loading.
// src/data/next-race.js takes the answers from here.
window.asgFirstRace = Object.fromEntries(["announcement", "schedule"].map(name => [name,
  fetch("https://data.asgracing.ru/hourly-data/" + name + ".json", {cache: "no-store"})
    .then(reply => reply.ok ? reply.json() : null).catch(() => null)]));
