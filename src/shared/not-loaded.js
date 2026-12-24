// For data a page can do without: the visitor keeps the page, the reason stays in the console.
export const notLoaded = (what, value = null) => error => {
  console.warn('Not loaded: ' + what + '.', error?.message || error || '');
  return value;
};
