// Addresses of the pages. Names, descriptions and rights are in page-registry.js, which only the build reads:
// its texts are too large for every page. A test checks that both lists are equal.
export const pageRoutes = new Set([
  '', 'hourly/', 'one-shot/', 'one-shot/event/', 'races/', 'race/', 'championships/', 'hourly/championship/', 'hourly/championship/history/',
  'servers/', 'servers/track-week/', 'driver/', 'teams/', 'clubs/', 'teams/detail/', 'cars/', 'fun-stats/', 'bans/',
  'news/', 'news/article/', 'community/', 'about/', 'instructions/', 'join/', 'faq/', 'documents/', 'privacy/', 'cookies/', 'support/',
  'polls/', 'polls/view/', 'reports/', 'account/', 'account/settings/', 'moderation/', 'moderation/polls/', 'portal-ops/', 'site-admin/', '404/',
]);
