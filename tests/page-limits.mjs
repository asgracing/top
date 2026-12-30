// Both checks count compressed sizes in KiB, rounded to the nearest whole number.
const pagePath = address => address.split('?')[0].replace(/^\/en\//, '/');
const simplePages = new Set(['/about/', '/instructions/', '/join/', '/faq/', '/documents/', '/privacy/', '/cookies/', '/404/']);

// The build follows static imports and counts each script and stylesheet once.
export function buildLimits(address) {
  const page = pagePath(address);
  if (page === '/') return {kilobytes: 370, files: 42};
  if (simplePages.has(page)) return {kilobytes: 270, files: 34};
  return {kilobytes: 470, files: 44};
}

// Chrome also sees dynamically loaded code and data before the visitor scrolls.
const defaults = {requests: 150, code: 530, data: 300, shift: 0.1, observers: 2};
const overrides = {
  '/driver/': {requests: 160, code: 550, data: 520, shift: 0.15},
  '/servers/track-week/': {requests: 210, code: 520},
  '/support/': {code: 680},
  // On the judges' page the case list moves as the computer finishes loading it.
  '/moderation/': {shift: 1},
};

export function browserLimits(address) {
  return {...defaults, ...overrides[pagePath(address)]};
}

// Report every failing metric so one run tells us which limits were crossed.
export function exceededLimits(address, spent, limits) {
  return Object.entries(limits)
    .filter(([name, limit]) => spent[name] > limit)
    .map(([name, limit]) => `${address}: ${name} ${spent[name]}, the limit is ${limit}`);
}
