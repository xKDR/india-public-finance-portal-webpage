/* State directory and search use the published major-head index. */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const input = $('#query');
  const list = $('#states');
  const status = $('#lmeta');

  // Cloudflare redirects .html links. Keep file names for plain static previews.
  const suffix = location.hostname === 'indiapublicfinancelab.info' ? '' : '.html';

  function warmOnIntent(target, state) {
    const network = navigator.connection;
    if (network?.saveData || ['slow-2g', '2g'].includes(network?.effectiveType)) return;
    // Both views use the same index. Store shares requests and evicts failures.
    const warm = () => Store.index(state.st).catch(() => {});
    let timer;
    target.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') timer = setTimeout(warm, 100);
    });
    target.addEventListener('pointerleave', () => clearTimeout(timer));
    target.addEventListener('focus', warm);
  }

  function row(state, code, name) {
    const root = PORTAL.root + state.st + '/';
    const account = code ? state.name + ' · ' + code + ' · ' + name : state.name;
    const link = (page, hash, text) => {
      const a = document.createElement('a');
      warmOnIntent(a, state);
      a.href = root + page + suffix + (code ? hash + encodeURIComponent(code) : '');
      a.textContent = text;
      a.setAttribute('aria-label', text === state.name ? account : text + ' · ' + account);
      return a;
    };
    const item = document.createElement('div');
    item.className = 'state-row';
    const label = document.createElement('div');
    const title = document.createElement('strong');
    title.append(link('explore', '#open=', state.name));
    const detail = document.createElement('span');
    detail.textContent = code ? code + ' · ' + name : state.first + ' to ' + state.last;
    if (!code && state.n_years < parseInt(state.last) - parseInt(state.first) + 1) {
      detail.title = state.n_years + ' available budget years in this range';
    }
    label.append(title, detail);
    if (!code && state.pending) {
      const note = document.createElement('a');
      note.href = PORTAL.root + 'extraction-coverage.html#' + state.st;
      note.textContent = 'Gaps';
      note.title = state.pending.text;
      note.setAttribute('aria-label', 'Gaps in ' + state.name + ' data');
      detail.append(' · ', note);
    }
    item.append(label);
    if (!code && state.be) {
      const estimate = document.createElement('div');
      estimate.className = 'estimate';
      estimate.textContent = '₹' + Engine.nfIN(state.be.cr) + ' crore';
      const year = document.createElement('span');
      year.textContent = state.be.fy + ' budget estimate';
      estimate.append(year);
      item.append(estimate);
    }
    const views = document.createElement('div');
    views.className = 'state-views';
    views.append(link('explore', '#open=', 'Explore'), link('series', '#sel=', 'Time series'));
    item.append(views);
    return item;
  }

  function directory(states) {
    let heads = null;
    function render() {
      const q = input.value.trim().toLowerCase();
      const words = q.split(/\s+/);
      const results = [];
      for (const state of states) {
        const names = [state.name, state.native, state.st].filter(Boolean).join(' ').toLowerCase();
        if (!q || names.includes(q)) results.push([state]);
        else if (heads && q.length >= 2) {
          for (const [code, , byState] of heads) {
            if (!byState[state.st]) continue;
            const name = byState[state.st][0];
            const text = code + ' ' + name.toLowerCase();
            if (words.some(w => text.includes(w)) &&
                words.every(w => names.includes(w) || text.includes(w))) {
              results.push([state, code, name]);
            }
          }
        }
      }
      const show = limit => {
        list.replaceChildren(...results.slice(0, limit).map(args => row(...args)));
        if (results.length > limit) {
          const more = document.createElement('button');
          more.className = 'btn sm';
          more.textContent = 'Show all ' + results.length + ' results';
          more.onclick = () => show(results.length);
          list.append(more);
        }
      };
      show(8);
      status.textContent = !q ? '' : results.length
        ? results.length + (results.length === 1 ? ' result' : ' results')
        : !heads ? 'Loading accounts…'
        : q.length < 2 ? 'Enter at least two characters.'
        : 'No match. Try a state, a major account name or its code.';
    }

    input.addEventListener('input', render);
    window.addEventListener('pageshow', event => { if (event.persisted) render(); });
    $('#budget-search').addEventListener('submit', event => {
      event.preventDefault();
      const first = list.querySelector('a[href*="/explore"]');
      if (list.childElementCount === 1) first.click();
      else first?.focus();
    });
    render();
    Store.compareIndex().then(index => {
      heads = index.entries;
      render();
    }).catch(() => {
      heads = [];
      input.disabled = true;
      input.value = '';
      render();
      status.textContent = 'Search unavailable. Choose a state below.';
    });
  }

  Store.states().then(({states}) => {
    directory(states.sort((a, b) => a.name.localeCompare(b.name)));
    const desktop = matchMedia('(width > 920px)');
    const loadMap = () => Store.asset('india_states.json')
      .then(map => drawMap(map, new Map(states.map(s => [s.code, s]))))
      .catch(() => $('#imap-host').hidden = true);
    if (desktop.matches) loadMap();
    else desktop.addEventListener('change', loadMap, {once: true});
  }).catch(() => { status.textContent = 'Could not load states. Reload to retry.'; });

  function drawMap(map, live) {
    const host = $('#imap-host');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', map.viewBox);
    svg.setAttribute('class', 'imap');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', 'Map of India; states with data are '
      + 'highlighted');
    const tip = document.createElement('div');
    tip.className = 'maptip';
    host.style.position = 'relative';

    // Anchor points and label positions in the bundled map's viewBox.
    const positions = {
      BR: [368, 252, 437, 192],
      MH: [169, 390, 63, 354],
      KA: [177, 498, 75, 504],
      TN: [220, 584, 320, 584],
    };
    const labels = Engine.el('g', {class: 'map-labels', 'aria-hidden': 'true'});
    for (const [code, st] of Object.entries(map.states)) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', st.d);
      const rec = live.get(code);
      if (rec) {
        p.setAttribute('class', 'live');
        warmOnIntent(p, rec);
        const openState = () => { location.href = PORTAL.root + rec.st + '/explore' + suffix; };
        if (positions[code]) {
          const [x, y, tx, ty] = positions[code];
          const label = Engine.el('text', {
            x: tx, y: ty - 7, 'text-anchor': tx < x ? 'middle' : 'start'
          }, rec.name);
          warmOnIntent(label, rec);
          label.addEventListener('click', openState);
          labels.append(
            Engine.el('line', {x1: x, y1: y, x2: tx, y2: ty}),
            Engine.el('circle', {cx: x, cy: y, r: 4}),
            label
          );
        }
        p.setAttribute('tabindex', 0);
        p.setAttribute('role', 'link');
        p.setAttribute('aria-label', st.name + '; open the budget explorer');
        p.addEventListener('click', openState);
        p.addEventListener('keydown', e => {
          if (e.key === 'Enter') openState();
        });
      }
      p.addEventListener('mousemove', ev => {
        p.classList.toggle('hot', !!rec);
        tip.innerHTML = '';
        const b = document.createElement('b');
        b.textContent = st.name;
        tip.append(b);
        const d = document.createElement('span');
        d.className = 'd';
        d.textContent = rec
          ? rec.n_years + ' years · ' + rec.first + ' → ' + rec.last
            + (rec.be ? ' · BE ' + rec.be.fy + ' ₹'
               + Engine.nfIN(rec.be.cr) + ' cr' : '')
          : 'coming soon';
        tip.append(d);
        tip.classList.add('on');
        const hr = host.getBoundingClientRect();
        tip.style.left = Math.min(ev.clientX - hr.left + 14,
          hr.width - 220) + 'px';
        tip.style.top = (ev.clientY - hr.top + 8) + 'px';
      });
      p.addEventListener('mouseleave', () => {
        p.classList.remove('hot');
        tip.classList.remove('on');
      });
      svg.append(p);
    }
    svg.append(labels);
    host.append(svg, tip);
  }

})();
