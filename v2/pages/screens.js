// Pages with a script of their own. All other pages with data are drawn by controller.js.
// Each function gets the tools of the page and the element to fill.
export const ownScreens = {
  'site-admin': async ({view, language, subscribe}) => (await import('./site-appearance-admin.js')).mountAppearanceAdmin({view, language, subscribe}),
  polls: showPolls,
  poll: showPolls,
  'polls-admin': async ({view, language, subscribe}) => (await import('./polls.js')).mountPollsPage({view, language, subscribe, admin: true}),
  reports: async ({view}) => {
    const {mountReportsPage} = await import('../reports/index.js');
    view.className = 'panel report-section';
    await mountReportsPage(view);
  },
  servers: async tools => {
    const hint = tools.center.querySelector('[data-faq-context]');
    const drawn = (await import('../server-directory.js')).startServerDirectory(tools);
    tools.view.querySelector('.server-directory-head')?.after(hint);
    await drawn;
  },
  'one-shot': async tools => (await import('./one-shot.js')).startOneShotPage(tools),
  'one-shot-event': async tools => (await import('./one-shot.js')).startOneShotPage(tools),
  support: async tools => (await import('./project-support.js')).startSupportPage(tools),
  account: async tools => (await import('./account.js')).startAccountPage(tools),
  settings: showControl,
  moderation: showControl,
  ops: showControl,
};

/** Parts of controller.js for single screens: files of views/. */
export const screenParts = {
  championships: 'championships', championship: 'championships', seasons: 'history', catalog: 'entities', club: 'entities', team: 'entities',
  cars: 'cars', fun: 'fun', bans: 'bans', news: 'editorial', article: 'editorial', community: 'editorial', driver: 'driver-tools',
};

/** Polls and, above them, the statistics of the project. */
async function showPolls({view, language, subscribe}) {
  const [{mountPollsPage}, {mountPollStats}, {mountStats}, {loadSportHome}] = await Promise.all([
    import('./polls.js'), import('./poll-stats.js'), import('../home/stats.js'), import('../../src/data/sport-home.js')]);
  const polls = document.createElement('div');
  view.append(polls);
  mountStats();
  mountPollStats({stats: view.querySelector('.stats-panel'), language});
  void loadSportHome();
  await mountPollsPage({view: polls, language, subscribe, admin: false});
}
async function showControl(tools) {
  await (await import('./control.js')).startControlPage(tools);
}
