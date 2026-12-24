// Runs before everything else on the home page and in the archive: asks for the first answer of the sport data
// while the scripts are still loading. src/data/sport/front.js takes it from here.
window.asgFirstFront = fetch("/v3/api/front/compact", {cache: "no-cache"}).then(reply => reply.ok ? reply.json() : null).catch(() => null);
