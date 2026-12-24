// Runs before everything else on the driver page: asks for the profile while the scripts are still loading.
// The profile code takes these answers from window.asgFirstProfile; after 15 seconds they are too old.
(() => {
  const id = new URLSearchParams(location.search).get("id");
  if (!/^drv_[a-f0-9]{12}$/.test(id)) return;
  const read = url => fetch(url, {credentials: "omit", cache: "no-cache", signal: AbortSignal.timeout(12000)})
    .then(reply => reply.ok ? reply.json() : null)
    .catch(() => null);
  const first = {id, read: read("/v3/api/profile/" + id + "/brief")};
  window.asgFirstProfile = first;
  first.read.then(profile => {
    if (!profile?.revision || profile.public_id !== id) return;
    first.history = read("/v3/api/driver/" + id);
    first.experience = read("/v3/live/experience/" + id);
    first.awards = read("/v3/api/career/" + id);
  });
  setTimeout(() => { delete window.asgFirstProfile; }, 15000);
})();
