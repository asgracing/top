// Rows belong to positions in the timing table. A lap, a stop or an overtake can change
// individual cells while the user is swiping across the table or following a link.
function updateTiming(table, next) {
  const rows = table.rows;
  const incoming = [...next.rows];
  while (rows.length > incoming.length) table.deleteRow(-1);
  for (const [index, row] of incoming.entries()) {
    const current = rows[index];
    if (!current) {
      table.tBodies[0].append(row);
    } else if (current.className !== row.className) {
      // The empty message takes the place of the first driver and spans all columns.
      current.replaceWith(row);
    } else {
      for (const [column, cell] of [...row.cells].entries()) {
        const old = current.cells[column];
        if (old.isEqualNode(cell)) continue;
        // Lap count and PIT share a cell with the link the pilot may be touching.
        if (cell.classList.contains('pilot-identity')) {
          const meta = cell.querySelector('.pilot-meta');
          old.querySelector('.pilot-meta').replaceWith(meta.cloneNode(true));
          if (old.isEqualNode(cell)) continue;
        }
        old.replaceWith(cell);
      }
    }
  }
}

// Never detach either scroll container. Reapplying scrollTop and scrollLeft after a redraw
// cannot restore an active touch gesture, kinetic scrolling or keyboard focus.
export function refreshServerDialog(body, html, animated) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const next = template.content;
  const focused = body.contains(document.activeElement) ? document.activeElement : null;
  const href = focused?.getAttribute('href');

  // The admission warning and circuit are optional. Other sections stay in the same order.
  for (const selector of ['.server-parameter-row', '.server-sr-warning', '.server-search-note',
    '.server-delivery', '.server-track-map', '.server-roster-heading', '.server-updated']) {
    const current = body.querySelector(selector);
    const part = next.querySelector(selector);
    if (!part) {
      current?.remove();
    } else if (!current) {
      body.querySelector(selector === '.server-track-map' ? '.server-roster-heading' : '.server-search-note').before(part);
    } else if (selector === '.server-track-map') {
      // During live playback the animation owns the markers and caption on this circuit.
      const path = current.querySelector('.track-outline')?.getAttribute('d');
      if (animated && path && part.querySelector('.track-outline')?.getAttribute('d') === path) continue;
      if (!current.isEqualNode(part)) current.replaceWith(part);
    } else if (!current.isEqualNode(part)) {
      current.replaceWith(part);
    }
  }
  updateTiming(body.querySelector('.server-roster-table'), next.querySelector('.server-roster-table'));
  if (focused && !focused.isConnected) {
    const target = href ? [...body.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === href)
      : focused.matches('.track-map-summary') && body.querySelector('.track-map-summary');
    if (target) target.focus({preventScroll:true});
  }
}
