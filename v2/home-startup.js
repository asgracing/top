// Inlined only into homepage <head>, before its body can be painted.
(() => {
  const root = document.documentElement;
  let resolveConfig, requestTimer, safetyTimer, settled = false, expired = false;
  const config = new Promise(resolve => { resolveConfig = resolve; });
  const settle = value => {
    if (settled) return;
    settled = true;
    clearTimeout(requestTimer);
    if (value?.home_version === 'membership') {
      // The large desktop picture would otherwise start only after the panel's script and CSS.
      const picture = document.createElement('link');
      picture.rel = 'preload';
      picture.as = 'image';
      picture.media = '(min-width: 1280px)';
      picture.fetchPriority = 'high';
      picture.href = '/v2/membership/mustang-panorama.webp';
      document.head.append(picture);
      for (const address of panelScripts) {
        const code = document.createElement('link');
        code.rel = 'modulepreload';
        code.href = address;
        document.head.append(code);
      }
      for (const address of ['/v2/membership/home.css','/v2/membership/native-pass.css','/v2/membership/badges.css']) {
        const preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'style';
        preload.href = address;
        document.head.append(preload);
      }
    }
    resolveConfig(value);
  };
  const finish = () => {
    clearTimeout(safetyTimer);
    root.classList.remove('asg-home-layout-pending', 'home-booting');
    root.dataset.homeLayoutState = expired && root.dataset.homeVersion !== 'membership' ? 'fallback' : 'ready';
    const loader = document.querySelector('.home-loader');
    if (loader) loader.hidden = true;
    const shell = document.getElementById('v2-site-shell');
    if (shell && !document.querySelector('dialog[open]')) shell.inert = false;
  };
  const panelScripts = document.currentScript?.dataset.panel?.split(' ') || [];
  root.classList.add('asg-home-layout-pending');
  root.dataset.homeLayoutState = 'pending';
  window.asgHomeStartup = {config, finish, get expired() { return expired; }};
  safetyTimer = setTimeout(() => {
    expired = true;
    settle(null);
    root.dataset.homeVersion = 'current';
    finish();
  }, 20000);
  const frame = window.frameElement;
  if (frame?.hasAttribute('data-asg-home-preview')) {
    settle({home_version: frame.getAttribute('data-asg-home-preview')});
    return;
  }
  const controller = new AbortController();
  requestTimer = setTimeout(() => { controller.abort(); settle(null); }, 8000);
  try {
    Promise.resolve(fetch('https://auth.asgracing.ru/v1/public/site-appearance', {
      credentials: 'omit', cache: 'no-store', signal: controller.signal
    })).then(response => {
      if (!response.ok) throw Error('site_config_unavailable');
      return response.json();
    }).then(settle, () => settle(null));
  } catch { settle(null); }
})();
