/* Portfolio interactions. Plain JS, no libraries.
   Everything degrades to the final, static state if JS is off or motion is reduced. */
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.nextFrame = f => setTimeout(() => f(performance.now()), 16);
  document.documentElement.classList.add('js');

  /* ---------- Table of contents: highlight current section ---------- */
  const links = [...document.querySelectorAll('.toc a[href^="#"]')];
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const tocObs = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) {
      links.forEach(a => a.classList.remove('on'));
      const a = byId.get(e.target.id); if (a) a.classList.add('on');
      // On a phone the contents bar scrolls sideways: bring the current section's link into view.
      const bar = a && a.closest('.toc');
      if (bar && bar.scrollWidth > bar.clientWidth) {
        const back = bar.querySelector('.toc-back'), edge = back ? back.getBoundingClientRect().right + 14 : bar.getBoundingClientRect().left + 20;
        bar.scrollTo({ left: Math.max(0, bar.scrollLeft + a.getBoundingClientRect().left - edge), behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  }, { rootMargin: '-20% 0px -70% 0px' });
  byId.forEach((a, id) => { const el = document.getElementById(id); if (el) tocObs.observe(el); });

  /* ---------- Run a callback once an element scrolls into view ---------- */
  const onView = (el, fn, threshold = 0.35) => {
    if (reduce) { fn(true); return; }
    const o = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) { o.disconnect(); fn(false); }
    }, { threshold });
    o.observe(el);
  };

  /* ---------- Fade-up for sections and figures ---------- */
  for (const el of document.querySelectorAll('.reveal')) onView(el, () => el.classList.add('in'), 0.15);

  /* ---------- Before/after bars: grow and count up ---------- */
  for (const fig of document.querySelectorAll('.ba')) {
    onView(fig, instant => {
      fig.classList.add('in');
      for (const b of fig.querySelectorAll('[data-v]')) {
        const v = parseFloat(b.dataset.v), dec = (b.dataset.v.split('.')[1] || '').length;
        if (instant) { b.textContent = v.toFixed(dec) + '%'; continue; }
        const t0 = performance.now(), dur = 1200;
        const tick = now => {
          const p = Math.min(1, (now - t0) / dur), k = 1 - (1 - p) ** 3;
          b.textContent = (v * k).toFixed(dec) + '%';
          if (p < 1) nextFrame(tick);
        };
        nextFrame(tick);
      }
    });
  }

  /* ---------- Wipe reveal: figures that show time running downwards ---------- */
  for (const el of document.querySelectorAll('.wipe')) onView(el, () => el.classList.add('in'), 0.3);

  /* ---------- Inverse cellular automaton, simulated live ---------- */
  // Rule: each cell writes (left, centre, right); a cell becomes
  // f(left)[2] + f(self)[1] + f(right)[0]. Values with no rule write (0,0,0).
  const RULES = {
    a: { 0: [0, 1, 0], 1: [1, -1, 1] },
    b: { 0: [-1, 0, 1], 1: [1, -1, -1] },
  };
  const PAL = { '-3': '#1f3b73', '-2': '#2f5fa8', '-1': '#7fa6d6', '0': '#f4f1ea', '1': '#e9b99c', '2': '#c4553a', '3': '#7a1d22' };
  const colour = v => PAL[Math.max(-3, Math.min(3, v))];
  const step = (row, f) => {
    const n = row.length, out = new Array(n), Z = [0, 0, 0], g = v => f[v] || Z;
    for (let i = 0; i < n; i++) {
      const l = i > 0 ? g(row[i - 1]) : Z, c = g(row[i]), r = i < n - 1 ? g(row[i + 1]) : Z;
      out[i] = l[2] + c[1] + r[0];
    }
    return out;
  };

  for (const box of document.querySelectorAll('.ca-live')) {
    const cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
    const W = +box.dataset.width || 201, T = +box.dataset.steps || 100;
    let rule = box.dataset.rule || 'a', timer = null, rows = [], t = 0;
    const loop = box.hasAttribute('data-loop');
    cv.width = W; cv.height = T;
    // Simulate T extra cells on each side so the edges of a finite row never reach the visible part:
    // the grid behaves as if it were infinite, as in the paper.
    const P = T;
    const reset = () => {
      const r = new Array(W + 2 * P).fill(0); r[P + (W >> 1)] = 1; rows = [r]; t = 0;
      ctx.fillStyle = colour(0); ctx.fillRect(0, 0, W, T);
      draw(0);
    };
    const draw = y => { const r = rows[y]; for (let x = 0; x < W; x++) { ctx.fillStyle = colour(r[x + P]); ctx.fillRect(x, y, 1, 1); } };
    const finish = () => { while (t < T - 1) { rows.push(step(rows[t], RULES[rule])); t++; draw(t); } };
    const run = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        if (t >= T - 1) { clearInterval(timer); if (loop) setTimeout(() => { reset(); run(); }, 2500); return; }
        rows.push(step(rows[t], RULES[rule])); t++; draw(t);
      }, 40);
    };
    reset();
    for (const b of box.querySelectorAll('[data-set-rule]')) b.addEventListener('click', () => {
      rule = b.dataset.setRule;
      box.querySelectorAll('[data-set-rule]').forEach(x => x.setAttribute('aria-pressed', x === b));
      const cap = box.querySelector('.rule-text'); if (cap) cap.innerHTML = b.dataset.label;
      reset(); reduce ? finish() : run();
    });
    const rp = box.querySelector('[data-replay]');
    if (rp) rp.addEventListener('click', () => { reset(); reduce ? finish() : run(); });
    onView(box, instant => instant ? finish() : run(), 0.2);
  }

  /* ---------- Kyiv night-light animation: loops on its own over the days around the dip ---------- */
  for (const pl of document.querySelectorAll('.kyiv')) {
    const FW = 203, FH = 130, RX = 179, RY = 41, WAR = 54;
    // Only the days around the dip are played (data-from / data-to, day of 2022 counted from 0).
    const FROM = +(pl.dataset.from || 0), TO = +(pl.dataset.to || 88);
    const canv = [...pl.querySelectorAll('canvas[data-src]')];
    const labels = canv.map(c => c.dataset.labels ? JSON.parse(c.dataset.labels) : []);
    const sheets = canv.map(c => { const im = new Image(); im.src = c.dataset.src; return im; });
    const label = pl.querySelector('.date');
    const cursor = pl.querySelector('.cursor');
    const cline = pl.querySelector('.cursor-line');
    const start = new Date(2022, 0, 1);
    let i = FROM, timer = null, hold = 0;
    const fmt = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const show = k => {
      i = k;
      const d = new Date(start); d.setDate(d.getDate() + k);
      if (label) label.textContent = fmt(d) + (k >= WAR ? ' · day ' + (k - WAR + 1) + ' of the invasion' : ' · before the invasion');
      canv.forEach((c, j) => {
        const ctx = c.getContext('2d'), s = sheets[j];
        if (!s.complete || !s.naturalWidth) return;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(s, 0, k * FH, FW, FH, 0, 0, c.width, c.height);
        const sc = c.width / FW;
        ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc((RX + 0.5) * sc, (RY + 0.5) * sc, 4.5 * sc, 0, 7); ctx.stroke();
        // Town labels, placed from their coordinates (data-labels, in frame pixels).
        for (const L of labels[j]) {
          const x = L.x * sc, y = L.y * sc;
          ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
          ctx.font = '600 26px Helvetica Neue, Helvetica, Arial, sans-serif';
          ctx.textBaseline = 'middle';
          ctx.font = '700 26px Helvetica Neue, Helvetica, Arial, sans-serif';
          const tx = L.left ? x - 14 - ctx.measureText(L.n).width : x + 10, ty = y;
          ctx.font = '700 26px Helvetica Neue, Helvetica, Arial, sans-serif';
          const w = ctx.measureText(L.n).width;
          ctx.fillStyle = '#fff'; ctx.fillRect(tx - 6, ty - 18, w + 12, 36);
          ctx.fillStyle = '#111'; ctx.fillText(L.n, tx, ty);
        }
        // Label the ringed pixel that the plot below tracks.
        { const rx = (RX + 0.5) * sc, ry = (RY + 0.5) * sc, t = 'Tracked pixel, 4 km NE of Brovary';
          ctx.font = '700 26px Helvetica Neue, Helvetica, Arial, sans-serif'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(t).width, tx = rx - tw - 40, ty = ry - 50;
          ctx.fillStyle = '#fff'; ctx.fillRect(tx - 8, ty - 18, tw + 16, 36);
          ctx.fillStyle = '#111'; ctx.fillText(t, tx, ty);
          ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx + tw + 8, ty); ctx.lineTo(rx - 3.2 * sc, ry - 3.2 * sc); ctx.stroke(); }
        if (k === WAR) {   // the day of the invasion: say so on the frame
          const t = '24 Feb 2022: Russian invasion begins';
          ctx.font = '700 30px Helvetica Neue, Helvetica, Arial, sans-serif'; ctx.textBaseline = 'middle';
          const tw = ctx.measureText(t).width, bx = (c.width - tw) / 2 - 16;
          ctx.fillStyle = '#a31f34'; ctx.fillRect(bx, c.height - 70, tw + 32, 52);
          ctx.fillStyle = '#fff'; ctx.fillText(t, bx + 16, c.height - 44);
        }
        ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 2;
      });
      if (cursor) cursor.style.left = ((236 + 14.4375 * k) / 1600 * 100) + '%';
      if (cline) { const x = (54 + 834 * k / 88).toFixed(1); cline.setAttribute('x1', x); cline.setAttribute('x2', x); }
      if (slider && +slider.value !== k) slider.value = k;
    };
    // Scrub with the slider, or click / drag on the brightness plot; playback carries on from there.
    const slider = pl.querySelector('.day-slider'), plot = pl.querySelector('.pixplot');
    let dragging = false;
    if (slider) {
      slider.addEventListener('input', () => { dragging = true; hold = 0; show(+slider.value); });
      slider.addEventListener('change', () => { dragging = false; });
      slider.addEventListener('pointerup', () => { dragging = false; });
    }
    if (plot) {
      const dayAt = e => { const r = plot.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * 900;
        return Math.max(0, Math.min(88, Math.round((x - 54) / 834 * 88))); };
      plot.addEventListener('pointerdown', e => { dragging = true; hold = 0; plot.setPointerCapture(e.pointerId); show(dayAt(e)); });
      plot.addEventListener('pointermove', e => { if (dragging) show(dayAt(e)); });
      const up = () => { dragging = false; };
      plot.addEventListener('pointerup', up); plot.addEventListener('pointercancel', up);
    }
    canv.forEach(c => { c.width = FW * 4; c.height = FH * 4; });
    sheets.forEach(s => s.addEventListener('load', () => show(i)));
    let warHold = 0;
    const tick = () => {
      if (dragging) return;
      if (i === WAR && warHold < 13) { warHold++; return; }   // linger about 2 s on the day of the invasion
      if (i !== WAR) warHold = 0;
      if (i < TO) { show(i + 1); return; }
      if (++hold > 8) { hold = 0; show(FROM); }   // pause briefly on the last day, then loop
    };
    show(reduce ? TO : FROM);
    if (!reduce) {
      // Run only while the figure is on screen.
      new IntersectionObserver(es => {
        for (const e of es) {
          if (e.isIntersecting && !timer) timer = setInterval(tick, 140);
          if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
        }
      }, { threshold: 0.2 }).observe(pl);
    }
  }
}

/* ---------- Inverse CA figures replayed from the paper's own simulation output ----------
   Each canvas[data-ca] loads a JSON file made by running Max's code (cells as palette
   indices, base64). Rows are drawn one time step at a time; canvases in one figure share
   a clock. Figures with data-rules also get a zoomed-in panel (.ca-zoom) that shows the
   1-to-3 rule being applied to one cell for the current step. Click the diagram to pick
   another cell; drag the slider to step through by hand. */
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const load = url => fetch(url).then(r => r.json()).then(d => {
    const bin = atob(d.cells), cells = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) cells[i] = bin.charCodeAt(i);
    const rgb = d.colors.map(hexRGB), img = new ImageData(d.w, d.h);
    for (let i = 0; i < cells.length; i++) { const c = rgb[cells[i]]; img.data.set([c[0], c[1], c[2], 255], i * 4); }
    const ghost = document.createElement('canvas'); ghost.width = d.w; ghost.height = d.h;
    ghost.getContext('2d').putImageData(img, 0, 0);
    return { ...d, cells, img, ghost };
  });
  const fmt = v => (v < 0 ? '−' + (-v) : '' + v);
  const legend = (el, d) => {
    if (!el) return;
    el.innerHTML = d.values.map((v, i) => `<span><i style="background:${d.colors[i]}"></i>${fmt(v)}</span>`).join('');
  };
  // Pick black or white text for a background colour.
  const ink = hex => { const [r, g, b] = hexRGB(hex); return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111' : '#fff'; };

  for (const fig of document.querySelectorAll('.ca-anim')) {
    const panels = [...fig.querySelectorAll('canvas[data-ca]')];
    const ctxs = panels.map(c => c.getContext('2d'));
    const dur = +(fig.dataset.duration || 2500);
    const zoom = fig.querySelector('.ca-zoom');
    const slider = fig.querySelector('.ca-step');
    const playBtn = fig.querySelector('[data-replay]');
    let rules = fig.dataset.rules ? JSON.parse(fig.dataset.rules) : null;
    let focus = fig.dataset.focus != null ? +fig.dataset.focus : null;
    let datas = [], timer = 0, started = false, shown = 0; // rows 0..shown are drawn

    const H = () => Math.min(...datas.map(d => d.h));
    const value = (d, t, x) => d.values[d.cells[t * d.w + (((x % d.w) + d.w) % d.w)]];
    const colourOf = (d, v) => { const i = d.values.indexOf(v); return i < 0 ? '#ddd' : d.colors[i]; };

    // The finished diagram, faint, underneath; the animation fills it in row by row.
    const base = (c, d) => { c.fillStyle = '#fff'; c.fillRect(0, 0, d.w, d.h); c.globalAlpha = 0.22; c.drawImage(d.ghost, 0, 0); c.globalAlpha = 1; };
    const drawTo = t => {
      datas.forEach((d, i) => {
        const c = ctxs[i];
        if (t < shown) { base(c, d); c.putImageData(d.img, 0, 0, 0, 0, d.w, t + 1); }
        else c.putImageData(d.img, 0, 0, 0, shown, d.w, t + 1 - shown);
      });
      shown = t;
      if (slider) slider.value = t;
      showZoom(t);
    };

    const cell = (d, v, extra = '') => {
      const bg = colourOf(d, v);
      return `<b class="zc ${extra}" style="background:${bg};color:${ink(bg)}">${fmt(v)}</b>`;
    };
    const HW = 3; // magnified window: 7 cells wide, 4 steps tall
    const placeMark = (m, d, j, R0, R1) => {
      if (!m) return;
      m.style.left = ((j - HW) / d.w * 100) + '%'; m.style.width = ((2 * HW + 1) / d.w * 100) + '%';
      m.style.top = (R0 / d.h * 100) + '%'; m.style.height = ((R1 - R0 + 1) / d.h * 100) + '%';
      m.hidden = false;
    };
    const magnify = (d, j, s, show = fmt) => {
      const R0 = Math.max(0, s - 2), R1 = s + 1;
      let h = '';
      // Always four rows tall, so the panel keeps its height at the first steps.
      for (let r = s - 2; r < R0; r++) for (let x = j - HW; x <= j + HW; x++) h += '<i class="mc empty"></i>';
      for (let r = R0; r <= R1; r++) for (let x = j - HW; x <= j + HW; x++) {
        const v = value(d, r, x), bg = colourOf(d, v);
        const cls = (r === s && Math.abs(x - j) <= 1) ? ' src' : (r === s + 1 && x === j) ? ' dst' : '';
        h += `<i class="mc${cls}" style="background:${bg};color:${ink(bg)}">${show(v)}</i>`;
      }
      return { R0, R1, html: `<div class="mag" style="grid-template-columns:repeat(${2 * HW + 1},1fr)">${h}</div>` };
    };
    const blank = '<b class="zc blank"></b>';
    // One neighbour's three outputs as a single boxed group, shifted so it lines up with
    // the cells it writes into; the output that lands on the outlined cell is highlighted.
    const trip = (k, tr, show) => `<span class="trip" style="grid-column:${k + 2} / span 3">` +
      tr.map((v, m) => `<b class="zc out ${k + 1 + m === 2 ? 'hit' : 'dim'}">${show(v)}</b>`).join('') + '</span>';

    // Arrow diagrams: how three cells become one.
    const CX = [50, 130, 210];
    const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const arrow = (x1, y1, x2, y2, cls) => {
      const a = Math.atan2(y2 - y1, x2 - x1), L = 8, W = 4.5;
      const bx = x2 - L * Math.cos(a), by = y2 - L * Math.sin(a);
      const p = [[x2, y2], [bx - W * Math.sin(a), by + W * Math.cos(a)], [bx + W * Math.sin(a), by - W * Math.cos(a)]].map(q => q.join(',')).join(' ');
      return `<g class="ar ${cls}"><line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}"/><polygon points="${p}"/></g>`;
    };
    const box = (x, y, w, h, bg, txt, cls = '', fs = 15) =>
      `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${bg}"/>` +
      `<text x="${x + w / 2}" y="${y + h / 2 + fs * 0.36}" font-size="${fs}" fill="${ink(bg)}" text-anchor="middle">${esc(txt)}</text>`;
    const srcRow = (d, a, show) => a.map((v, i) => box(CX[i] - 28, 8, 56, 32, colourOf(d, v), show(v), i === 1 ? 'fs me' : 'fs')).join('');
    // Inverse: every cell writes three numbers (left, below, right); the three that land on the
    // target cell are added.
    const flowInv = (d, a, f, next, show) => {
      const wide = show === pad3;
      let g = srcRow(d, a, show), lab = '';
      a.forEach((v, i) => {
        const tr = f(v), c = CX[i], none = tr.every(x => x === 0);
        const cl = `rulelab${none ? ' none' : ''}${wide ? ' wide' : ''}`;
        if (none) lab += `<text class="${cl}" x="${c}" y="10" text-anchor="middle">${esc(show(v))}: no rule</text>`;
        else if (wide || (show(v) + ' → (' + tr.map(show).join(', ') + ')').length > 13) lab += `<text class="${cl}" x="${c}" y="10" text-anchor="middle">${esc(show(v))} →</text><text class="${cl}" x="${c}" y="22" text-anchor="middle">${esc(wide ? tr.map(show).join(' ') : '(' + tr.map(show).join(', ') + ')')}</text>`;
        else lab += `<text class="${cl}" x="${c}" y="10" text-anchor="middle">${esc(show(v) + ' → (' + tr.map(show).join(', ') + ')')}</text>`;
        g += `<rect class="tripbox${none ? ' none' : ''}" x="${c - 37}" y="${50}" width="74" height="24" rx="3"/>`;
        g += arrow(c, 40, c, 49, 'thin');
        tr.forEach((o, m) => {
          const mx = c - 24 + 24 * m, hit = i + m === 2, bg = hit ? 'var(--accent)' : '#fff';
          g += `<text class="mini ${hit ? 'hit' : ''}${wide ? ' wide' : ''}" x="${mx}" y="${66}" text-anchor="middle">${esc(show(o))}</text>`;
          if (hit) { const dx = 130 - mx, dy = 110 - 76, L = Math.hypot(dx, dy), r = 14 / L; g += arrow(mx, 76, 130 - dx * r, 110 - dy * r, 'hit'); }
          else { const tx = c + (m - 1) * 80; g += arrow(mx, 76, mx + (tx - mx) * 0.45, 112, 'miss'); }
        });
      });
      g += `<circle class="plus" cx="130" cy="110" r="12"/><text class="plus" x="130" y="115.5" text-anchor="middle">+</text>`;
      g += arrow(130, 122, 130, 137, 'hit');
      g += box(102, 138, 56, 32, colourOf(d, next), show(next), 'tgt');
      const dy = 30;  // fixed, so the panel never changes height
      return `<svg class="flow" viewBox="0 0 260 ${176 + dy}">${lab}<g transform="translate(0,${dy})">${g}</g></svg>`;
    };
    // Standard: three cells are read together and looked up in the rule table.
    const flowStd = (d, a, key, next) => {
      let g = srcRow(d, a, fmt);
      CX.forEach(c => { g += arrow(c, 40, 130 + (c - 130) * 0.35, 76, 'hit'); });
      g += `<rect class="rulechip" x="70" y="78" width="120" height="28" rx="14"/><text class="rulechip" x="130" y="97" text-anchor="middle">${key} → ${next}</text>`;
      g += arrow(130, 106, 130, 136, 'hit');
      g += box(102, 138, 56, 32, colourOf(d, next), fmt(next), 'tgt');
      return `<svg class="flow" viewBox="0 0 260 176">${g}</svg>`;
    };
    const marks = [...fig.querySelectorAll('.ca-mark')];
    const pad3 = v => String(v).padStart(3, '0');

    // Standard rule 110 and its inverse emulation, compared step by step.
    const RULE110 = { '111': 0, '110': 1, '101': 1, '100': 0, '011': 1, '010': 1, '001': 1, '000': 0 };
    const INV110 = { 110: [1, 10, 100], 101: [1, 10, 100], 11: [1, 10, 100], 10: [1, 10, 100], 1: [1, 10, 100] };
    const showEquiv = (s, j) => {
      const dS = datas[0], dI = datas[1], k = j + 1; // inverse cell k encodes standard cell j
      const mS = magnify(dS, j, s), mI = magnify(dI, k, s, pad3);
      placeMark(marks[0], dS, j, mS.R0, mS.R1); placeMark(marks[1], dI, k, mI.R0, mI.R1);
      const a = [-1, 0, 1].map(o => value(dS, s, j + o)), key = a.join(''), next = value(dS, s + 1, j);
      const table = Object.entries(RULE110).map(([p, o]) =>
        `<span class="${p === key ? 'on' : ''}">${p}&nbsp;→&nbsp;${o}</span>`).join('');
      const b = [-1, 0, 1].map(o => value(dI, s, k + o)), fI = v => INV110[v] || [0, 0, 0];
      const nextI = value(dI, s + 1, k), contrib = [fI(b[0])[2], fI(b[1])[1], fI(b[2])[0]];
      const outRow = (o) => trip(o, fI(b[o + 1]), pad3);
      const cellI = (v, extra = '') => { const bg = colourOf(dI, v); return `<b class="zc ${extra}" style="background:${bg};color:${ink(bg)}">${pad3(v)}</b>`; };
      const decoded = Math.floor(nextI / 10) % 10;
      zoom.innerHTML = `
        <div class="eq-col">
          <div class="zl ztitle">(a) Standard: read three cells, write one</div>
          ${mS.html}
          <div class="zl zstep">Step ${s} → ${s + 1}: read three cells, look up the pattern</div>
          ${flowStd(dS, a, key, next)}
          <div class="r110">${table}</div>
        </div>
        <div class="eq-col">
          <div class="zl ztitle">(b) Inverse: each cell writes three, overlaps add</div>
          ${mI.html}
          <div class="zl zstep">Step ${s} → ${s + 1}: each cell writes three numbers, the three arrows into the cell add up</div>
          ${flowInv(dI, b, fI, nextI, pad3)}
          <p class="zsum">${contrib.map(pad3).join(' + ')} = ${pad3(nextI)}<br>middle digit: ⌊${nextI}&nbsp;/&nbsp;10⌋ mod 10 = ${decoded}</p>
        </div>
        <p class="eq-verdict ${decoded === next ? 'ok' : ''}">Both give ${next} for this cell at step ${s + 1}${decoded === next ? '.' : ' (mismatch)'}</p>`;
    };

    // A standard automaton on its own: three cells are read and looked up in the figure's rule table.
    const tableRows = [...fig.querySelectorAll('.rs-row[data-key]')];
    const showStd = (d, s, j) => {
      const mg = magnify(d, j, s);
      placeMark(marks[0], d, j, mg.R0, mg.R1);
      const a = [-1, 0, 1].map(o => value(d, s, j + o)), key = a.join(''), next = value(d, s + 1, j);
      tableRows.forEach(r => r.classList.toggle('on', r.dataset.key === key));
      zoom.innerHTML = `
        <div class="zl ztitle">Zoomed in on the box</div>
        ${mg.html}
        <div class="zl ztitle zstep">Step ${s} → ${s + 1}: read three cells and look up the pattern in the rule table</div>
        ${flowStd(d, a, key, next)}`;
    };

    const showZoom = t => {
      if (!zoom || !datas.length) return;
      const d = datas[0], j = focus ?? (d.w >> 1);
      const s = Math.max(0, Math.min(t - 1, d.h - 2));   // transition s -> s+1, ending at the newest row
      if (fig.dataset.mode === 'equiv') { if (datas.length > 1) showEquiv(s, j); return; }
      if (fig.dataset.mode === 'std') { showStd(d, s, j); return; }
      if (!rules) return;
      const mg = magnify(d, j, s);
      placeMark(marks[0], d, j, mg.R0, mg.R1);
      const a = [-1, 0, 1].map(k => value(d, s, j + k));
      const f = v => rules[v] || [0, 0, 0];
      const next = value(d, s + 1, j);
      const rowCells = (k) => trip(k, f(a[k + 1]), fmt);
      const name = ['left neighbour', 'cell', 'right neighbour'];
      const has = v => (rules[v] ? '' : ' <em>no rule</em>');
      zoom.innerHTML = `
        <div class="zl ztitle">${fig.id === 'rule-sets' ? '(b) ' : ''}Zoomed in on the box</div>
        ${mg.html}
        <div class="zl ztitle zstep">Step ${s} → ${s + 1}: each cell writes three numbers, and the three red arrows into the outlined cell add up</div>
        ${flowInv(d, a, f, next, fmt)}`;
    };

    const play = () => {
      clearInterval(timer); started = true;
      const h = H();
      if (reduce) { drawTo(h - 1); return; }
      drawTo(0);
      const per = Math.max(8, dur / h);
      let t = 0;
      if (playBtn) playBtn.textContent = 'Pause';
      timer = setInterval(() => {
        t = Math.min(h - 1, shown + 1); drawTo(t);
        if (t >= h - 1) { clearInterval(timer); timer = 0; if (playBtn) playBtn.textContent = 'Replay'; }
      }, per);
    };
    const pause = () => { clearInterval(timer); timer = 0; if (playBtn) playBtn.textContent = 'Play'; };

    const loadSet = srcs => Promise.all(srcs.map(load)).then(ds => {
      datas = ds; shown = 0;
      datas.forEach((d, i) => { panels[i].width = d.w; panels[i].height = d.h; base(ctxs[i], d); });
      legend(fig.querySelector('.ca-legend'), ds[ds.length - 1]);
      if (slider) { slider.max = H() - 1; slider.value = 0; }
      if (started) play(); else drawTo(0);
    });
    loadSet(panels.map(c => c.dataset.ca));

    for (const b of fig.querySelectorAll('[data-set-ca]')) b.addEventListener('click', () => {
      fig.querySelectorAll('[data-set-ca]').forEach(x => x.setAttribute('aria-pressed', x === b));
      panels[0].dataset.ca = b.dataset.setCa;
      if (b.dataset.rules) rules = JSON.parse(b.dataset.rules);
      const cap = fig.querySelector('.rule-text'); if (cap) cap.textContent = b.dataset.label;
      clearInterval(timer); started = true; loadSet([b.dataset.setCa]);
    });
    // Carry on from the current step.
    const resume = () => {
      if (reduce || timer) return;
      const h = H(); if (shown >= h - 1) return;
      started = true; if (playBtn) playBtn.textContent = 'Pause';
      const per = Math.max(8, dur / h);
      timer = setInterval(() => { const t = Math.min(h - 1, shown + 1); drawTo(t); if (t >= h - 1) { clearInterval(timer); timer = 0; if (playBtn) playBtn.textContent = 'Replay'; } }, per);
    };
    if (playBtn) playBtn.addEventListener('click', () => {
      if (timer) pause();
      else if (shown >= H() - 1 || !started) play();
      else resume();
    });
    if (slider) {
      // scrubbing holds playback; it carries on afterwards only if it was playing before
      let slidePlaying = null;
      slider.addEventListener('input', () => { if (slidePlaying === null) slidePlaying = !!timer; pause(); started = true; drawTo(+slider.value); });
      slider.addEventListener('change', () => { const was = slidePlaying; slidePlaying = null; if (was) resume(); });
    }
    // Drag (or click) anywhere on a diagram to move the box in space and time.
    if (zoom) panels.forEach((cv, pi) => {
      const pick = e => {
        const r = cv.getBoundingClientRect(), d = datas[pi]; if (!d) return;
        let col = Math.floor((e.clientX - r.left) / r.width * d.w);
        const row = Math.floor((e.clientY - r.top) / r.height * d.h);
        if (fig.dataset.mode === 'equiv' && pi === 1) col -= 1;   // inverse cell k encodes standard cell k-1
        focus = Math.max(1, Math.min(datas[0].w - 2, col));
        pause(); started = true;
        drawTo(Math.max(1, Math.min(H() - 1, row + 1)));
      };
      let down = false, wasPlaying = false;
      cv.addEventListener('pointerdown', e => { down = true; wasPlaying = !!timer || !started; cv.setPointerCapture(e.pointerId); pick(e); });
      cv.addEventListener('pointermove', e => { if (down) pick(e); });
      // Letting go carries on playing from the step under the box, unless it was paused before.
      const up = () => { if (down) { down = false; if (wasPlaying) resume(); } };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
    });
    // Arrow keys move the box once the figure has focus.
    if (zoom) fig.addEventListener('keydown', e => {
      if (e.target.matches('input')) return;
      const d = datas[0]; if (!d) return;
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!mv) return;
      e.preventDefault(); pause(); started = true;
      focus = Math.max(1, Math.min(d.w - 2, (focus ?? (d.w >> 1)) + mv[0]));
      drawTo(Math.max(1, Math.min(H() - 1, shown + mv[1])));
    });

    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); if (datas.length) play(); else started = true; }
    }, { threshold: 0.3 });
    io.observe(fig);
  }
}

/* ---------- Videos: play only while on screen ---------- */
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vids = document.querySelectorAll('video.lazy-video');
  const io = new IntersectionObserver(es => {
    for (const e of es) {
      const v = e.target;
      if (e.isIntersecting) { if (v.preload === 'none') v.preload = 'auto'; if (!reduce) v.play().catch(() => {}); }
      else v.pause();
    }
  }, { threshold: 0.25 });
  vids.forEach(v => { if (reduce) v.controls = true; io.observe(v); });
}

/* ---------- Bachelor thesis: Hough transform sweep ----------
   The figure loads data/ring-event.json, made by running Max's Hough transform
   code on a toy event: the detector's pixel layout, the hit pixels and one vote histogram
   (64 x 64, base64 bytes) per trial radius. */
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RED = '#a31f34', INK = '#111';
  const cache = {};
  const load = url => cache[url] || (cache[url] = fetch(url).then(r => r.json()).then(d => {
    d.hough.bytes = d.hough.frames.map(f => { const b = atob(f), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; });
    return d;
  }));
  const S = 480, M = 82;                      // canvas size; detector spans about ±78 mm, drawn in ±M mm
  const px = x => (x + M) / (2 * M) * S, py = y => S - (y + M) / (2 * M) * S, pr = r => r / (2 * M) * S;
  const nearest = (d, r) => d.hyp.reduce((a, b) => Math.abs(b.r - r) < Math.abs(a.r - r) ? b : a);
  const drawGrid = (ctx, d, hits) => {
    ctx.clearRect(0, 0, S, S);
    const on = new Set(hits);
    d.pixels.forEach((p, i) => {
      const [x, y, w, h] = p;
      ctx.fillStyle = on.has(i) ? INK : '#f1efe9';
      ctx.fillRect(px(x - w / 2) + 0.6, py(y + h / 2) + 0.6, pr(w) - 1.2, pr(h) - 1.2);
    });
  };
  const circle = (ctx, x, y, r, col, dash, lw = 3) => {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.arc(px(x), py(y), Math.max(pr(r), 1), 0, 7); ctx.stroke(); ctx.restore();
  };
  // Colour ramp for the vote histogram: paper -> red -> black.
  const ramp = t => {
    const a = [244, 241, 234], b = [163, 31, 52], c = [17, 17, 17];
    const [p, q, k] = t < 0.6 ? [a, b, t / 0.6] : [b, c, (t - 0.6) / 0.4];
    return p.map((v, i) => Math.round(v + (q[i] - v) * k));
  };

  /* Figure 1: Hough sweep */
  for (const fig of document.querySelectorAll('.ring-hough')) {
    const gc = fig.querySelector('.ring-grid').getContext('2d'), ac = fig.querySelector('.ring-acc');
    const actx = ac.getContext('2d'), svg = fig.querySelector('.ring-peak');
    const out = fig.querySelector('.ring-readout'), slider = fig.querySelector('.ring-r'), btn = fig.querySelector('[data-replay]');
    load(fig.dataset.src).then(d => {
      const H = d.hough, B = H.bins, N = H.r.length;
      slider.max = N - 1;
      const ghost = document.createElement('canvas'); ghost.width = ghost.height = B;
      const gctx = ghost.getContext('2d'), img = gctx.createImageData(B, B);
      // Peak-height plot (static), with a cursor line.
      // On a narrow screen the plot gets a narrower coordinate box, so its labels stay readable.
      const VW = svg.getBoundingClientRect().width < 560 ? 420 : 900, PW = VW - 66;
      svg.setAttribute('viewBox', `0 0 ${VW} 190`);
      const vmin = Math.min(...H.peak) * 0.9, X = r => 54 + (r - H.r[0]) / (H.r[N - 1] - H.r[0]) * PW, Y = v => 160 - (v - vmin) / (1 - vmin) * 136;
      let s = `<line x1="54" x2="${VW - 12}" y1="160" y2="160" stroke="#d9d9d9"/>`;
      for (const r of [20, 30, 40, 50, 60]) s += `<text x="${X(r)}" y="180" text-anchor="${r === 60 ? 'end' : r === 20 ? 'start' : 'middle'}">${r} mm</text>`;
      s += `<text x="46" y="24" text-anchor="end">tallest</text><text x="46" y="40" text-anchor="end">peak</text>`;
      for (const h of d.hyp) s += `<line x1="${X(h.r)}" x2="${X(h.r)}" y1="14" y2="160" stroke="${h.name === 'kaon' ? RED : '#999'}" stroke-dasharray="4 4"/><text x="${X(h.r) + (h.name === 'pion' ? 6 : -6)}" y="14" text-anchor="${h.name === 'pion' ? 'start' : 'end'}" fill="${h.name === 'kaon' ? RED : '#666'}">${h.name}</text>`;
      s += `<polyline fill="none" stroke="${INK}" stroke-width="2" points="${H.r.map((r, i) => X(r).toFixed(1) + ',' + Y(H.peak[i]).toFixed(1)).join(' ')}"/>`;
      s += `<line class="cur" x1="54" x2="54" y1="14" y2="160" stroke="#e0b400" stroke-width="3"/>`;
      svg.innerHTML = s;
      const cur = svg.querySelector('.cur');
      let k = 0;
      const show = i => {
        k = i; const f = H.bytes[i], r = H.r[i];
        let best = 0;
        for (let j = 0; j < f.length; j++) {
          if (f[j] > f[best]) best = j;
          // row j / B is b (y), from -80 at the top of the array; flip so y points up
          const row = Math.floor(j / B), col = j % B, o = ((B - 1 - row) * B + col) * 4, c = ramp(f[j] / 255);
          img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
        }
        gctx.putImageData(img, 0, 0);
        actx.imageSmoothingEnabled = false; actx.clearRect(0, 0, S, S);
        const [lo, hi] = H.range, e0 = px(lo), e1 = px(hi);
        actx.drawImage(ghost, e0, py(hi), e1 - e0, py(lo) - py(hi));
        const bx = lo + ((best % B) + 0.5) * (hi - lo) / B, by = lo + (Math.floor(best / B) + 0.5) * (hi - lo) / B;
        drawGrid(gc, d, d.hits);
        circle(gc, bx, by, r, RED);
        // The hit pixels each vote circle grows from (every hit votes on a circle of the trial radius around itself).
        for (const h of d.hits) {
          const [x, y, w, hh] = d.pixels[h], x0 = px(x - w / 2), y0 = py(y + hh / 2);
          actx.fillStyle = 'rgba(17,17,17,.55)'; actx.fillRect(x0 + 1, y0 + 1, pr(w) - 2, pr(hh) - 2);
          actx.strokeStyle = '#fff'; actx.lineWidth = 1; actx.strokeRect(x0 + 0.5, y0 + 0.5, pr(w) - 1, pr(hh) - 1);
        }
        actx.strokeStyle = '#e0b400'; actx.lineWidth = 3; actx.beginPath(); actx.arc(px(bx), py(by), 9, 0, 7); actx.stroke();
        const h = nearest(d, r);
        out.textContent = `Trial radius ${r.toFixed(1)} mm · peak height ${Math.round(H.peak[i] * 100)}% of the best` + (Math.abs(h.r - r) < 0.6 ? ` · the ${h.name}’s radius` : '');
        cur.setAttribute('x1', X(r)); cur.setAttribute('x2', X(r));
        if (+slider.value !== i) slider.value = i;
      };
      let timer = null, dir = 1, hold = 0, paused = false;
      const best = H.peak.indexOf(Math.max(...H.peak));
      const tick = () => {
        if (k === best && hold < 12) { hold++; return; }   // linger on the best radius
        if (k !== best) hold = 0;
        if (k + dir < 0 || k + dir >= N) dir = -dir;
        show(k + dir);
      };
      const start = () => { if (!timer && !paused && !reduce) timer = setInterval(tick, 90); };
      const stop = () => { clearInterval(timer); timer = null; };
      slider.addEventListener('input', () => { paused = true; btn.textContent = 'Play'; stop(); show(+slider.value); });
      const rAt = e => { const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * VW;
        const r = H.r[0] + (x - 54) / PW * (H.r[N - 1] - H.r[0]);
        return Math.max(0, Math.min(N - 1, Math.round((r - H.r[0]) / (H.r[1] - H.r[0])))); };
      let drag = false;
      svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); paused = true; btn.textContent = 'Play'; stop(); show(rAt(e)); });
      svg.addEventListener('pointermove', e => { if (drag) show(rAt(e)); });
      svg.addEventListener('pointerup', () => { drag = false; });
      btn.addEventListener('click', () => { paused = !paused; btn.textContent = paused ? 'Play' : 'Pause'; paused ? stop() : start(); });
      show(reduce ? best : 0);
      if (reduce) { paused = true; btn.textContent = 'Play'; }
      new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? start() : stop(); }, { threshold: 0.2 }).observe(fig);
    });
  }
}

/* ---------- Front-page hero: play each animation once, then move to the next ---------- */
for (const box of document.querySelectorAll('.hero-cycle')) {
  const slides = [...box.querySelectorAll('.slide')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || slides.length < 2) continue;
  const srcs = slides.map(el => el.getAttribute('src'));
  let k = 0, timer = 0, run = 0;
  // dots and an arrow under the animation show that there are more to click through
  const nav = document.createElement('div'); nav.className = 'hero-nav';
  const button = (cls, label, go) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.setAttribute('aria-label', label);
    b.addEventListener('click', e => { e.stopPropagation(); go(); }); nav.append(b); return b;
  };
  const dots = slides.map((_, i) => button('dot', `Animation ${i + 1} of ${slides.length}`, () => show(i)));
  button('next', 'Next animation', () => next());
  box.append(nav); box.removeAttribute('aria-hidden');
  const next = () => show((k + 1) % slides.length);
  const show = n => {
    clearTimeout(timer); k = n; run++;
    slides.forEach((el, i) => {
      el.classList.toggle('on', i === n);
      dots[i].classList.toggle('on', i === n);
      if (el.tagName === 'VIDEO' && i !== n) el.pause();
    });
    const el = slides[n];
    if (el.tagName === 'VIDEO') {
      el.currentTime = 0;
      const mine = run;
      el.onended = () => { if (mine === run) next(); };
      el.play().catch(() => { timer = setTimeout(next, 7000); });
    } else {
      el.src = srcs[n] + '#r' + run;   // a fresh address restarts the animation from its first frame
      timer = setTimeout(next, +(el.dataset.ms || 7000) - 150);   // switch just before it would loop
    }
  };
  box.addEventListener('click', next);   // click to skip to the next animation
  box.classList.add('clickable');
  box.title = 'Click for the next animation';
  show(0);
}

/* ---------- Bachelor thesis: momentum slider and live fit grid ----------
   data/ring-extras.json holds ring radii against momentum (Max's radius formula) and the
   results of his three least-squares fits for each number of points, noise level and draw. */
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RED = '#a31f34', INK = '#111';
  const getJSON = (() => { const c = {}; return u => c[u] || (c[u] = fetch(u).then(r => r.json())); })();
  const onScreen = (el, on, off) => new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? on() : off(); }, { threshold: 0.2 }).observe(el);

  /* Momentum slider: rings for pion, kaon and proton on the sensor grid */
  for (const fig of document.querySelectorAll('.ring-momentum')) {
    const cv = fig.querySelector('canvas'), ctx = cv.getContext('2d'), S = cv.width, M = 82;
    const px = x => (x + M) / (2 * M) * S, py = y => S - (y + M) / (2 * M) * S, pr = r => r / (2 * M) * S;
    const out = fig.querySelector('.ring-readout'), slider = fig.querySelector('.ring-p'), btn = fig.querySelector('[data-replay]');
    Promise.all([getJSON(fig.dataset.src), getJSON('data/ring-event.json')]).then(([x, ev]) => {
      const P = x.momentum, N0 = P.p.findIndex(v => v > 8.0001), N = N0 < 0 ? P.p.length : N0;
      slider.max = N - 1;
      // Each particle's colour. A pixel lights up if its ring crosses it; a pixel crossed by
      // more than one ring is split into stripes, one per particle, and outlined in black.
      const COL = { pion: '#2f5fa8', kaon: RED, proton: '#d99a00' }, NAMES = ['pion', 'kaon', 'proton'];
      const crosses = ([cx, cy, w, h], r) => {
        const dx = Math.max(Math.abs(cx) - w / 2, 0), dy = Math.max(Math.abs(cy) - h / 2, 0);
        const near = Math.hypot(dx, dy), far = Math.hypot(Math.abs(cx) + w / 2, Math.abs(cy) + h / 2);
        return near <= r && r <= far;
      };
      let k = 0;
      const show = i => {
        k = i; ctx.clearRect(0, 0, S, S);
        const rs = NAMES.map(n => { const r = P.radii[n][i]; return r == null || r < 0.3 ? null : r; });
        const count = { pion: 0, kaon: 0, proton: 0 }; let shared = 0;
        for (const p of ev.pixels) {
          const [cx, cy, w, h] = p, x0 = px(cx - w / 2) + 0.6, y0 = py(cy + h / 2) + 0.6, W = pr(w) - 1.2, H = pr(h) - 1.2;
          const on = NAMES.filter((n, j) => rs[j] != null && crosses(p, rs[j]));
          on.forEach(n => count[n]++);
          if (!on.length) { ctx.fillStyle = '#f1efe9'; ctx.fillRect(x0, y0, W, H); continue; }
          on.forEach((n, j) => { ctx.fillStyle = COL[n]; ctx.fillRect(x0 + W * j / on.length, y0, W / on.length, H); });
          if (on.length > 1) { shared++; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x0 + 1, y0 + 1, W - 2, H - 2); }
        }
        // Solid ring overlays on top, each with a thin white edge so it reads over lit pixels.
        NAMES.forEach((n, j) => { if (rs[j] == null) return;
          ctx.beginPath(); ctx.arc(px(0), py(0), pr(rs[j]), 0, 7);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
          ctx.strokeStyle = COL[n]; ctx.lineWidth = 2.5; ctx.stroke(); });
        const parts = NAMES.map((n, j) => rs[j] == null ? `${n}: no ring` : `${n} ${rs[j].toFixed(1)} mm, ${count[n]} px`);
        parts.push(`${shared} px shared`);
        out.textContent = `${P.p[i].toFixed(2)} GeV/c · ` + parts.join(' · ');
        if (+slider.value !== i) slider.value = i;
      };
      let timer = null, dir = 1, paused = reduce, hold = 0;
      const tick = () => {
        if ((k === 0 || k === N - 1) && hold < 15) { hold++; return; }
        hold = 0; if (k + dir < 0 || k + dir >= N) dir = -dir; show(k + dir);
      };
      const start = () => { if (!timer && !paused) timer = setInterval(tick, 50); };
      const stop = () => { clearInterval(timer); timer = null; };
      slider.addEventListener('input', () => { paused = true; btn.textContent = 'Play'; stop(); show(+slider.value); });
      btn.addEventListener('click', () => { paused = !paused; btn.textContent = paused ? 'Play' : 'Pause'; paused ? stop() : start(); });
      if (reduce) btn.textContent = 'Play';
      show(reduce ? P.p.indexOf(6) : 0);
      onScreen(fig, start, stop);
    });
  }

  /* Live fit grid: points on a circle plus noise, and Max's three fits */
  for (const fig of document.querySelectorAll('.ring-fits')) {
    const cvs = [...fig.querySelectorAll('canvas[data-fit]')], outs = [...fig.querySelectorAll('.fit-r')];
    const nIn = fig.querySelector('.fit-n'), sIn = fig.querySelector('.fit-s');
    const vN = fig.querySelector('.v-n'), vS = fig.querySelector('.v-s'), btn = fig.querySelector('[data-replay]');
    getJSON(fig.dataset.src).then(x => {
      const G = x.fitgrid, R = G.R, L = 15;
      nIn.max = G.N.length - 1; sIn.max = G.sigma.length - 1;
      let draw = 0;
      const show = () => {
        const ni = +nIn.value, si = +sIn.value, N = G.N[ni], sg = G.sigma[si], D = G.draws[draw];
        vN.textContent = N; vS.textContent = sg.toFixed(1);
        const pts = [...Array(N)].map((_, j) => { const t = 2 * Math.PI * j / N; return [R * Math.cos(t) + sg * D.z[0][j], R * Math.sin(t) + sg * D.z[1][j]]; });
        cvs.forEach((cv, f) => {
          const ctx = cv.getContext('2d'), S = cv.width, X = v => (v + L) / (2 * L) * S, Y = v => S - (v + L) / (2 * L) * S, sc = S / (2 * L);
          ctx.clearRect(0, 0, S, S);
          ctx.save(); ctx.strokeStyle = '#888'; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(0), Y(0), R * sc, 0, 7); ctx.stroke(); ctx.restore();
          const fit = D.fits[ni][si][f];
          if (fit) {
            ctx.strokeStyle = RED; ctx.lineWidth = 2.5; ctx.beginPath();
            if (f === 0) {   // ellipse: (a cos t, b sin t) rotated by theta, as in Ellipse.plot
              const [x0, y0, a, b, th] = fit;
              for (let j = 0; j <= 100; j++) { const t = 2 * Math.PI * j / 100, u = a * Math.cos(t), v = b * Math.sin(t);
                const xx = x0 + u * Math.cos(th) - v * Math.sin(th), yy = y0 + u * Math.sin(th) + v * Math.cos(th);
                j ? ctx.lineTo(X(xx), Y(yy)) : ctx.moveTo(X(xx), Y(yy)); }
            } else ctx.arc(X(fit[0]), Y(fit[1]), Math.min(fit[2], 1e4) * sc, 0, 7);
            ctx.stroke();
            outs[f].textContent = f === 0 ? `axes ${fit[2].toFixed(1)} × ${fit[3].toFixed(1)}` : `radius ${fit[2].toFixed(1)}`;
          } else outs[f].textContent = 'fit failed';
          ctx.fillStyle = INK; for (const [a, b] of pts) { ctx.beginPath(); ctx.arc(X(a), Y(b), 4.5, 0, 7); ctx.fill(); }
        });
      };
      // Autoplay: noise rises then falls, a point is added each cycle.
      let timer = null, paused = reduce, dir = 1;
      const tick = () => {
        let s = +sIn.value + dir;
        if (s > +sIn.max) { dir = -1; s = +sIn.max; }
        if (s < 0) { dir = 1; s = 0; nIn.value = (+nIn.value + 1) % (+nIn.max + 1); draw = (draw + 1) % G.draws.length; }
        sIn.value = s; show();
      };
      const start = () => { if (!timer && !paused) timer = setInterval(tick, 260); };
      const stop = () => { clearInterval(timer); timer = null; };
      const manual = () => { paused = true; btn.textContent = 'Play'; stop(); show(); };
      nIn.addEventListener('input', manual); sIn.addEventListener('input', manual);
      fig.querySelector('[data-redraw]').addEventListener('click', () => { draw = (draw + 1) % G.draws.length; show(); });
      btn.addEventListener('click', () => { paused = !paused; btn.textContent = paused ? 'Play' : 'Pause'; paused ? stop() : start(); });
      if (reduce) btn.textContent = 'Play';
      show();
      onScreen(fig, start, stop);
    });
  }
}

/* ---------- Pop-ups (#id targets): play the clip inside the open one, pause the rest ---------- */
{
  const sync = () => {
    for (const v of document.querySelectorAll('.popup video')) {
      if (v.closest('.popup') === document.querySelector('.popup:target')) { v.muted = true; v.loop = true; v.play().catch(() => {}); }
      else v.pause();
    }
  };
  addEventListener('hashchange', sync); sync();
  // old pop-up addresses still open the renamed pop-ups
  const OLD = {"sim-10": "three-waves", "sim-1": "vortex-street", "sim-2": "reynolds-numbers", "sim-3": "vortex-fields", "sim-4": "grid-sizes", "sim-5": "wing-angles", "sim-6": "wing-fields", "sim-7": "sound-pulse", "sim-8": "wing-3d", "sim-9": "wing-3d-surface", "sim-particles": "ten-particles", "logo-rules": "logo-automaton"};
  const fixOld = () => { const h = location.hash.slice(1); if (OLD[h]) location.replace('#' + OLD[h]); };
  fixOld(); addEventListener('hashchange', fixOld);
  // opening or closing a pop-up changes the hash; keep the page where it was instead of jumping to the target
  const goKeep = h => { const x = scrollX, y = scrollY; location.hash = h; scrollTo(x, y); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute('href').slice(1), el = id && document.getElementById(id);
    if ((el && el.classList.contains('popup')) || a.matches('.popup-close, .popup-backdrop')) { e.preventDefault(); goKeep(id); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.popup:target')) goKeep('gallery'); });
}

/* ---------- Logo automaton pop-up: one cell's 3x3 neighbourhood, its rule entry and the result ---------- */
for (const box of document.querySelectorAll('.logo-zoom')) {
  const N = 15, S = 22, seed = JSON.parse(box.dataset.seed).map(r => [...r].map(Number));
  const big = BigInt(box.dataset.rule), rule = Array.from({ length: 512 }, (_, p) => Number((big >> BigInt(p)) & 1n));
  const NAMES = ['Media Lab', 'Cyborg Psychology', 'Multisensory Intelligence', 'Space Enabled'];
  const at = (c, i, j) => c[(i + N) % N][(j + N) % N];
  const patt = (c, i, j) => { let p = 0; for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) p = (p << 1) | at(c, i + di, j + dj); return p; };
  const states = [seed];
  for (let t = 0; t < 16; t++) { const c = states[t]; states.push(c.map((r, i) => r.map((_, j) => rule[patt(c, i, j)]))); }
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), right = box.querySelector('.lz-right'), lab = box.querySelector('.lz-t');
  const btn = (box.closest('.popup-box') || box.parentElement).querySelector('.lz-play');
  let t = 0, ci = 7, cj = 7, timer = 0;
  const cellHTML = (v, cls = '') => `<i class="lz-c ${v ? 'on' : ''} ${cls}"></i>`;
  const hl = (box.closest('.popup-box') || box.parentElement).querySelector('.lz-hl');
  // the rule-table PNG: 32 tiles per row, tile p at x = 10 + 46*(p%32), y = 80 + 64*floor(p/32), 36 x 54 px, image 1482 x 1104
  const mark = p => { if (!hl) return; const x = 10 + 46 * (p % 32) - 5, y = 80 + 64 * Math.floor(p / 32) - 5;
    Object.assign(hl.style, { left: x / 14.82 + '%', top: y / 11.04 + '%', width: 46 / 14.82 + '%', height: 64 / 11.04 + '%', display: 'block' });
    // on phones the table is wider than the screen and scrolls sideways: keep the highlighted entry in view
    const sc = hl.closest('.lr-main');
    if (sc && sc.scrollWidth > sc.clientWidth + 1) {
      const w = hl.parentElement.offsetWidth, cx = (x + 23) / 1482 * w;
      sc.scrollTo({ left: Math.max(0, cx - sc.clientWidth / 2), behavior: 'smooth' });
    } };
  const draw = () => {
    const c = states[t];
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      ctx.fillStyle = c[i][j] ? '#111' : '#fff'; ctx.fillRect(j * S, i * S, S, S);
      ctx.strokeStyle = '#e4e4e4'; ctx.lineWidth = 1; ctx.strokeRect(j * S + .5, i * S + .5, S - 1, S - 1);
    }
    // the 3x3 neighbourhood (yellow and black) and the cell itself (red)
    const x0 = (cj - 1) * S, y0 = (ci - 1) * S;
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffd400'; ctx.strokeRect(x0, y0, 3 * S, 3 * S);
    ctx.lineWidth = 2; ctx.strokeStyle = '#111'; ctx.strokeRect(x0 - 3, y0 - 3, 3 * S + 6, 3 * S + 6);
    ctx.lineWidth = 3; ctx.strokeStyle = '#a31f34'; ctx.strokeRect(cj * S + 1.5, ci * S + 1.5, S - 3, S - 3);
    lab.textContent = `Step ${t}` + (t % 4 === 0 ? ` · ${NAMES[t / 4 % 4]}` : '');
    const p = patt(c, ci, cj), bits = p.toString(2).padStart(9, '0'), out = states[t + 1][ci][cj];
    mark(p);
    let g = '';
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) g += cellHTML(at(c, ci + di, cj + dj), di === 0 && dj === 0 ? 'me' : '');
    right.innerHTML = `
      <div class="lz-col"><div class="lz-h">Step ${t}: the cell and its 8 neighbours</div><div class="lz-grid">${g}</div></div>
      <div class="lz-arrow">→</div>
      <div class="lz-col"><div class="lz-h">Read as 9 bits, row by row</div><div class="lz-bits">${bits.slice(0, 3)}<br>${bits.slice(3, 6)}<br>${bits.slice(6)}</div><div class="lz-p">pattern ${p} of 512</div></div>
      <div class="lz-arrow">→</div>
      <div class="lz-col"><div class="lz-h">Rule entry ${p}</div><div class="lz-res">${cellHTML(out, 'out')}</div><div class="lz-p">step ${t + 1}: ${out ? 'black' : 'white'}</div></div>`;
  };
  const tick = () => { if (!box.closest('.popup:target')) return; t = (t + 1) % 16; draw(); };
  const play = () => { clearInterval(timer); timer = setInterval(tick, 1300); btn.textContent = 'Pause'; };
  const pause = () => { clearInterval(timer); timer = 0; btn.textContent = 'Play'; };
  btn.addEventListener('click', () => (timer ? pause() : play()));
  // click or drag the outline to choose the cell; playback holds while dragging and carries on when released
  let drag = false, wasPlaying = false;
  const pick = e => {
    const r = cv.getBoundingClientRect();
    const nj = Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N)));
    const ni = Math.max(0, Math.min(N - 1, Math.floor((e.clientY - r.top) / r.height * N)));
    if (ni !== ci || nj !== cj) { ci = ni; cj = nj; draw(); }
  };
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => { drag = true; wasPlaying = !!timer; clearInterval(timer); timer = 0; cv.setPointerCapture(e.pointerId); pick(e); });
  cv.addEventListener('pointermove', e => { if (drag) pick(e); });
  const release = () => { if (!drag) return; drag = false; if (wasPlaying) play(); };
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
  draw();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play(); else btn.textContent = 'Play';
}

/* ---------- Syntax highlighting (gruvbox) for the code in the pop-ups: Julia and Python ---------- */
{
  const KW = {
    jl: 'function end if elseif else for while in return let do begin module using import export const local global struct mutable abstract type try catch finally break continue true false nothing isa where macro quote',
    py: 'def return if elif else for while in import from as class with try except finally raise lambda pass break continue and or not is None True False yield global nonlocal assert del async await',
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const span = (c, s) => `<span class="gb-${c}">${esc(s)}</span>`;
  const hl = (src, lang) => {
    const kw = new Set(KW[lang].split(' '));
    const re = lang === 'jl'
      ? /(#=[\s\S]*?=#|#.*)|("""[\s\S]*?"""|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])')|(@[A-Za-z_]\w*!?)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)|(:[A-Za-z_]\w*)|([A-Za-z_]\w*!?)(?=\s*\()|([A-Za-z_]\w*!?)|(\.?[-+*\/^=<>!&|%÷∘≈≤≥]+|::|->)/g
      : /(#.*)|("""[\s\S]*?"""|'''[\s\S]*?'''|[rbfu]?"(?:\\.|[^"\\])*"|[rbfu]?'(?:\\.|[^'\\])*')|(@[A-Za-z_][\w.]*)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)|(\0)|([A-Za-z_]\w*)(?=\s*\()|([A-Za-z_]\w*)|([-+*\/^=<>!&|%~]+)/g;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index)); last = re.lastIndex;
      const [t, com, str, mac, num, sym, call, id, op] = m;
      if (com) out += span('com', t);
      else if (str) out += span('str', t);
      else if (mac) out += span('mac', t);
      else if (num) out += span('num', t);
      else if (sym) out += span('sym', t);
      else if (call) out += kw.has(call) ? span('kw', t) : span('fn', t);
      else if (id) out += kw.has(id) ? span(/^(true|false|nothing|None|True|False)$/.test(id) ? 'num' : 'kw', t) : /^[A-Z]/.test(id) ? span('ty', t) : esc(t);
      else if (op) out += span('op', t);
      else out += esc(t);
      if (!t.length) re.lastIndex++;
    }
    return out + esc(src.slice(last));
  };
  for (const pre of document.querySelectorAll('pre.popup-code')) {
    const name = (pre.previousElementSibling && pre.previousElementSibling.textContent) || '';
    const lang = /\.py\b/.test(name) ? 'py' : 'jl';
    pre.innerHTML = hl(pre.textContent, lang);
    pre.classList.add('gruvbox');
  }
}

/* Division figure: colour the 11 (input) and the 5 (output) in the text like their cells in the animation.
   Uses highlights, so the text itself stays plain; older browsers just show it uncoloured. */
(function () {
  const box = document.querySelector('#division .side-text');
  if (!box || typeof Highlight !== 'function' || !CSS.highlights) return;
  const hi = { 11: new Highlight(), 5: new Highlight() };
  hi[11].priority = hi[5].priority = 1;
  CSS.highlights.set('num-in', hi[11]); CSS.highlights.set('num-out', hi[5]);
  let due = 0;
  const run = () => {
    due = 0; hi[11].clear(); hi[5].clear();
    for (const p of box.querySelectorAll('p')) {
      const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/(?<![\d.−-])(?:11|5)(?![\d.]*\d)/g)) {
        const r = document.createRange(); r.setStart(w.currentNode, m.index); r.setEnd(w.currentNode, m.index + m[0].length); hi[m[0]].add(r);
      }
    }
  };
  new MutationObserver(() => { if (!due) due = requestAnimationFrame(run); }).observe(box, { subtree: true, childList: true, characterData: true });
  run();
})();

/* ---------- Full rule sets: open in the margin on wide windows, folded under the figure on narrow ones ---------- */
{
  const wide = matchMedia('(min-width: 1280px)'), set = () => document.querySelectorAll('details.mg').forEach(d => { d.open = wide.matches; });
  set(); wide.addEventListener('change', set);
}

/* ---------- Bachelor thesis: runtime bars, log or linear ---------- */
for (const box of document.querySelectorAll('.runtime-scale')) {
  const rows = [...box.closest('figure').querySelectorAll('[data-s]')], max = Math.max(...rows.map(r => +r.dataset.s));
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-scale]'); if (!b) return;
    box.querySelectorAll('[data-scale]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const log = b.dataset.scale === 'log', at = v => 100 * (log ? Math.log(Math.max(v, 1)) / Math.log(max) : v / max) + '%';
    for (const r of rows) r.querySelector('i').style.width = at(+r.dataset.s);
    for (const t of box.closest('figure').querySelectorAll('[data-t]')) {
      const v = +t.dataset.t;
      t.style.left = at(v);
      t.classList.toggle('off', log ? ![1, 10, 100, 1000].includes(v) : v % 1000 !== 0);
    }
  });
}

/* ---------- Snake pop-up: my terminal game (github.com/max-fatouros/snake) with the same rules, on a canvas ---------- */
for (const box of document.querySelectorAll('.snake-game')) {
  const LOGO = "              _______\n             / _   _ \\\n            / (.) (.) \\\n           ( _________ )\n            \\`-V-|-V-'/\n             \\   |   /\n              \\  ^  /\n               \\    \\\n                \\    `-_\n                 `-_    -_\n                    -_    -_\n                    _-    _-        <b class=\"blink\">SNAKE!</b>\n                  _-    _-          <span class=\"how\">Press enter to start</span>\n                _-    _-\n              _-    _-\n              -_    -_\n                -_    -_\n                  -_    -_\n                    -_    -_\n                    _-    _-\n          <span class=\"red\">,-=:_-_-_-_ _ _-_-_-_:=-.\n         /=I=I=I=I=I=I=I=I=I=I=I=I=\\\n        |=I=I=I=I=I=I=I=I=I=I=I=I=I=|\n        |I=I=I=I=I=I=I=I=I=I=I=I=I=I|\n        \\=I=I=I=I=I=I=I=I=I=I=I=I=I=/\n         \\=I=I=I=I=I=I=I=I=I=I=I=I=/\n          \\=I=I=I=I=I=I=I=I=I=I=I=/\n           \\=I=I=I=I=I=I=I=I=I=I=/\n            \\=I=I=I=I=I=I=I=I=I=/\n             `================='</span>\n<span class=\"dim\">Art by Max Strandberg</span>";
  const OVER = " ██████╗  █████╗ ███╗   ███╗███████╗     ██████╗ ██╗   ██╗███████╗██████╗ \n██╔════╝ ██╔══██╗████╗ ████║██╔════╝    ██╔═══██╗██║   ██║██╔════╝██╔══██╗\n██║  ███╗███████║██╔████╔██║█████╗      ██║   ██║██║   ██║█████╗  ██████╔╝\n██║   ██║██╔══██║██║╚██╔╝██║██╔══╝      ██║   ██║╚██╗ ██╔╝██╔══╝  ██╔══██╗\n╚██████╔╝██║  ██║██║ ╚═╝ ██║███████╗    ╚██████╔╝ ╚████╔╝ ███████╗██║  ██║\n ╚═════╝ ╚═╝  ╚═╝╚═╝     ╚═╝╚══════╝     ╚═════╝   ╚═══╝  ╚══════╝╚═╝  ╚═╝";
  // the characters and rewards from board.py and game.py
  const BORDER = '\u2b1b', APPLE = '\u{1f534}', SNAKE = '\u{1f7e9}', TICK = 100, EAT = 20, CRASH = -100;
  const MOVE = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const PAIRS = [['up', 'right'], ['right', 'down'], ['down', 'left'], ['left', 'up']];
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), art = box.querySelector('.snake-art'), popup = box.closest('.popup');
  const score = popup.querySelector('.snake-score'), touch = matchMedia('(pointer: coarse)').matches;
  let H = 30, W = 50, cell = 16, snake = [], dir = 'right', apple = null, reward = 0, mode = 'logo', timer = 0, held = null, pressed = new Set();
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const isOpen = () => popup.matches(':target');

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cell = Math.max(1, Math.round(cv.clientWidth * dpr / W));
    if (cv.width !== cell * W || cv.height !== cell * H) { cv.width = cell * W; cv.height = cell * H; }
  };
  const draw = () => {
    size();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (mode === 'logo' || mode === 'over') return;
    ctx.font = `${cell * 0.82}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#555';
    const put = (c, i, j) => ctx.fillText(c, (j + 0.5) * cell, (i + 0.55) * cell);
    for (let j = 0; j < W; j++) { put(BORDER, 0, j); put(BORDER, H - 1, j); }
    for (let i = 1; i < H - 1; i++) { put(BORDER, i, 0); put(BORDER, i, W - 1); }
    if (apple) put(APPLE, ...apple);
    for (const p of snake) put(SNAKE, ...p);
  };
  const say = () => { score.textContent = mode === 'logo' ? '' : `Reward ${String(reward).replace('-', '\u2212')}`; };
  const show = html => { art.innerHTML = html && `<span>${html}</span>`; art.hidden = !html; const h = art.querySelector('.how'); if (h && touch) h.textContent = 'Tap to start'; };
  const newApple = () => {
    const free = [];
    for (let i = 1; i < H - 1; i++) for (let j = 1; j < W - 1; j++) if (!snake.some(p => same(p, [i, j]))) free.push([i, j]);
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  };
  // two keys at once steer diagonally: take the one that isn't the current direction (as in Snake.move)
  const steer = keys => {
    let d = null;
    for (const [a, b] of PAIRS) if (keys.has(a) && keys.has(b) && (dir === a || dir === b)) { d = dir === a ? b : a; break; }
    d = d || ['up', 'down', 'left', 'right'].find(k => keys.has(k));
    return !d || d === BACK[dir] ? dir : d;
  };
  const step = () => {
    if (document.hidden) return;
    dir = steer(pressed); pressed = new Set(held ? [held] : []);
    const head = [snake[0][0] + MOVE[dir][0], snake[0][1] + MOVE[dir][1]], tail = snake.pop();
    const hit = head[0] < 1 || head[1] < 1 || head[0] > H - 2 || head[1] > W - 2 || snake.some(p => same(p, head));
    snake.unshift(head);
    if (hit) { reward += CRASH; die(); return; }
    if (apple && same(head, apple)) { snake.push(tail); reward += EAT; apple = newApple(); }
    draw(); say();
  };
  const die = () => {   // the snake disappears from the head down, within a second, then the end screen
    clearInterval(timer); mode = 'dying'; say(); draw();
    timer = setInterval(() => {
      snake.shift();
      if (snake.length) { draw(); return; }
      clearInterval(timer); mode = 'over'; box.classList.remove('playing'); draw(); show(OVER);
    }, 1000 / snake.length);
  };
  const start = () => {
    clearInterval(timer); show('');
    [H, W] = innerWidth < 700 ? [20, 20] : [30, 50];   // main.py uses 30 x 50; phones get the 20 x 20 board from train.ipynb
    box.style.setProperty('--ratio', W / H);
    snake = [[3, 5], [3, 4], [3, 3]]; dir = 'right'; reward = 0; held = null; pressed = new Set(); mode = 'play';
    apple = newApple(); box.classList.add('playing'); draw(); say();
    timer = setInterval(step, TICK);
  };
  const reset = () => {
    clearInterval(timer); mode = 'logo'; held = null; box.classList.remove('playing');
    box.style.setProperty('--ratio', innerWidth < 700 ? 1 : 50 / 30); [H, W] = innerWidth < 700 ? [20, 20] : [30, 50];
    show(LOGO); say();
    if (isOpen()) { draw(); box.focus({ preventScroll: true }); }
  };
  const typing = e => e.target.closest && e.target.closest('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]');
  addEventListener('keydown', e => {
    if (!isOpen() || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = KEYS[e.key];
    if (k && mode === 'play') { e.preventDefault(); held = k; pressed.add(k); }
    else if (k && mode === 'dying') e.preventDefault();
    else if (e.key === 'Enter' && (mode === 'logo' || mode === 'over') && !(e.target.closest && e.target.closest('a, button'))) { e.preventDefault(); start(); }
  });
  addEventListener('keyup', e => { if (KEYS[e.key]) held = null; });
  addEventListener('blur', () => { held = null; });
  let from = null;
  box.addEventListener('click', () => { if (mode === 'logo' || mode === 'over') { box.focus({ preventScroll: true }); start(); } });
  box.addEventListener('pointerdown', e => { from = mode === 'play' ? [e.clientX, e.clientY] : null; });
  box.addEventListener('pointermove', e => {   // swipe to steer
    if (!from || mode !== 'play') return;
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    pressed = new Set([Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')]);
    from = [e.clientX, e.clientY];
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { from = null; });
  addEventListener('hashchange', reset);
  addEventListener('resize', () => { if (isOpen()) draw(); });
  reset();
}
