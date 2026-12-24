// From where a page of the site may take scripts, data, pictures and frames (Content-Security-Policy).
// nginx sends contentPolicy() in the mode of observation: tools/production/vps/site/nginx/asg-site-release.conf in the V3 repository.
// With the hashes of the scripts that stand in the pages the same rules can be switched on: tests/live/policy.mjs checks both.
const metrika = 'https://mc.yandex.ru https://mc.yandex.com';

export const contentPolicy = hashes => Object.entries({
  'default-src': "'self'",
  'script-src': `'self' ${hashes ? hashes.map(hash => `'sha256-${hash}'`).join(' ') : "'unsafe-inline'"} ${metrika} https://yastatic.net`,
  'style-src': "'self' 'unsafe-inline'",
  // Avatars of Steam and logos of clubs come from many addresses.
  'img-src': "'self' https: data: blob:",
  'connect-src': `'self' https://*.asgracing.ru wss://*.asgracing.ru https://community-likes.asgracing.workers.dev ${metrika}`,
  'frame-src': "'self' https://player.twitch.tv https://www.youtube.com https://mc.yandex.ru",
  'media-src': "'self' blob:",
  'worker-src': "'self' blob:",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self' https://auth.asgracing.ru",
}).map(([name, value]) => name + ' ' + value).join('; ');
