/* jsaki2 — no dependencies.
   budget calculator · command palette · theme · copy */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;

  /* ── theme ─────────────────────────────────────────────── */
  const themeBtn = $('#theme-btn');
  const applyTheme = (t) => {
    root.dataset.theme = t;
    themeBtn.textContent = t === 'dark' ? 'Light' : 'Dark';
    localStorage.setItem('jsaki2-theme', t);
  };
  // paper is the default identity; the toggle is the only way to leave it
  applyTheme(localStorage.getItem('jsaki2-theme') || 'light');
  themeBtn.addEventListener('click', () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

  /* ── budget model ──────────────────────────────────────── */
  const KV_BYTES = 2, OVERHEAD = 0.4;

  const el = {
    params: $('#params'), ctx: $('#ctx'), eff: $('#eff'), geom: $('#geom'), bw: $('#bw'), tops: $('#tops'), ram: $('#ram'),
    paramsOut: $('#params-out'), ctxOut: $('#ctx-out'), effOut: $('#eff-out'), geomOut: $('#out-geom'),
    tps: $('#out-tps'), verdict: $('#out-verdict'),
    weights: $('#out-weights'), kv: $('#out-kv'), total: $('#out-total'), usable: $('#out-usable'),
    prefill: $('#out-prefill'), ttft: $('#out-ttft'), bound: $('#out-bound')
  };

  const nf = (n, d = 2) => n.toFixed(d);

  function compute() {
    const params = parseFloat(el.params.value);
    const ctx = parseInt(el.ctx.value, 10);
    const bits = parseInt($('input[name="bits"]:checked').value, 10);
    const [layers, kvHeads, headDim] = el.geom.value.split(',').map(Number);
    const bw = parseFloat(el.bw.value);
    const tops = parseFloat(el.tops.value);
    const ram = parseFloat(el.ram.value);
    const eff = parseFloat(el.eff.value) / 100;

    const weights = ((params * bits) / 8) * (bits < 16 ? 1.15 : 1);
    const kv = (ctx * 2 * layers * kvHeads * headDim * KV_BYTES) / 1e9;
    const resident = weights + kv + OVERHEAD;
    const decode = (bw * eff) / resident;
    const prefill = (tops * 1e12 * 0.35) / (2 * params * 1e9);
    const ttft = ctx / prefill + 0.045;
    const usable = ram * 0.45;
    return { params, ctx, bits, layers, kvHeads, headDim, bw, tops, ram, eff, weights, kv, resident, decode, prefill, ttft, usable };
  }

  /* tween the headline figure so changing a slider feels like turning a dial */
  let shown = null, tweenRaf = null;
  function setFigure(target) {
    const node = el.tps;
    const fig = node.closest('.figure');
    if (tweenRaf) { cancelAnimationFrame(tweenRaf); tweenRaf = null; }
    if (shown === null || Math.abs(target - shown) < 0.05) {
      shown = target; node.textContent = target.toFixed(1);
      fig && fig.classList.remove('ticking');
      return;
    }
    const from = shown, start = performance.now(), dur = 260;
    fig && fig.classList.add('ticking');
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      node.textContent = (from + (target - from) * eased).toFixed(1);
      if (k < 1) tweenRaf = requestAnimationFrame(step);
      else { shown = target; tweenRaf = null; fig && fig.classList.remove('ticking'); }
    };
    tweenRaf = requestAnimationFrame(step);
  }

  /* decode tok/s across the parameter range at the current settings */
  function drawSpark(r) {
    const W = 160, H = 40, N = 28;
    const pts = [];
    let max = 0;
    for (let i = 0; i <= N; i++) {
      const p = 0.5 + (13.5 * i) / N;
      const w = ((p * r.bits) / 8) * (r.bits < 16 ? 1.15 : 1);
      const dec = (r.bw * r.eff) / (w + r.kv + 0.4);
      pts.push([p, dec]);
      max = Math.max(max, dec);
    }
    const x = (p) => ((p - 0.5) / 13.5) * W;
    const y = (d) => H - 3 - (d / max) * (H - 8);
    const d = pts.map(([p, v], i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
    const line = document.getElementById('spark-line');
    const area = document.getElementById('spark-area');
    const dot = document.getElementById('spark-dot');
    if (!line) return;
    line.setAttribute('d', d);
    area.setAttribute('d', `${d} L${W} ${H} L0 ${H} Z`);
    dot.setAttribute('cx', x(r.params).toFixed(1));
    dot.setAttribute('cy', y(r.decode).toFixed(1));
  }

  const fillTrack = () => {
    [el.params, el.ctx, el.eff].forEach((inp) => {
      const min = +inp.min, max = +inp.max, v = +inp.value;
      inp.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`);
    });
  };

  function render() {
    const r = compute();
    fillTrack();

    el.paramsOut.textContent = `${r.params.toFixed(1)} B`;
    el.ctxOut.textContent = `${r.ctx.toLocaleString('en-US').replace(/,/g, ' ')} tok`;
    el.effOut.textContent = `${Math.round(r.eff * 100)} %`;
    if (el.geomOut) el.geomOut.textContent = `${r.layers} layers × ${r.kvHeads} KV heads × ${r.headDim} head-dim`;

    setFigure(r.decode);
    drawSpark(r);
    el.weights.textContent = `${nf(r.weights)} GB`;
    el.kv.textContent = `${nf(r.kv)} GB`;
    el.total.textContent = `${nf(r.resident)} GB`;
    el.usable.textContent = `${nf(r.usable, 1)} GB`;
    el.prefill.textContent = `${Math.round(r.prefill)} tok/s`;
    el.ttft.textContent = r.ttft < 1 ? `${Math.round(r.ttft * 1000)} ms` : `${nf(r.ttft)} s`;
    el.bound.textContent = `${Math.round(r.bw * r.eff)} GB/s`;

    const fits = r.resident <= r.usable;
    let verdict;
    if (!fits) verdict = `Over budget by ${nf(r.resident - r.usable)} GB. Quantize harder or cut context.`;
    else if (r.decode < 8) verdict = 'Fits, but decode is too slow to feel conversational.';
    else if (r.decode < 20) verdict = 'Fits. Fine for assistive work, tight for chat.';
    else if (r.ttft > 1.2) verdict = 'Fits and decodes fast — prefill is the bottleneck now.';
    else verdict = 'Comfortable: memory, decode and first token all inside budget.';
    el.verdict.textContent = verdict;
    el.verdict.style.color = fits ? '' : 'var(--accent)';
  }

  ['params', 'ctx', 'eff'].forEach((k) => el[k].addEventListener('input', render));
  ['geom', 'bw', 'tops', 'ram'].forEach((k) => el[k].addEventListener('change', render));
  $$('input[name="bits"]').forEach((i) => i.addEventListener('change', render));

  const preset = (params, bits, ctx, geom, bw, tops, ram, eff) => {
    el.params.value = params; el.ctx.value = ctx; el.geom.value = geom; el.bw.value = bw;
    el.tops.value = tops; el.ram.value = ram; el.eff.value = eff;
    $$('input[name="bits"]').forEach((i) => { i.checked = String(bits) === i.value; });
    render();
  };
  $('#preset-small').addEventListener('click', () => preset(3, 4, 4096, '28,8,128', '51', '45', '12', 55));
  $('#preset-max').addEventListener('click', () => preset(7, 4, 8192, '28,4,128', '68', '75', '16', 65));
  render();

  /* ── copy ──────────────────────────────────────────────── */
  let toastEl;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.append(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('in');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove('in'), 1600);
  }

  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.append(ta); ta.select();
      document.execCommand('copy'); ta.remove(); toast(msg);
    }
  }

  const report = () => {
    const r = compute();
    return [
      'on-device budget',
      `model     ${r.params.toFixed(1)}B ${r.bits === 16 ? 'fp16' : 'int' + r.bits}`,
      `context   ${r.ctx} tokens`,
      `weights   ${nf(r.weights)} GB`,
      `kv cache  ${nf(r.kv)} GB`,
      `resident  ${nf(r.resident)} GB of ${nf(r.usable, 1)} GB`,
      `decode    ${r.decode.toFixed(1)} tok/s @ ${Math.round(r.bw * r.eff)} GB/s`,
      `ttft      ${r.ttft < 1 ? Math.round(r.ttft * 1000) + ' ms' : nf(r.ttft) + ' s'}`
    ].join('\n');
  };
  $('#copy-report').addEventListener('click', () => copy(report(), 'copied'));

  /* ── palette ───────────────────────────────────────────── */
  const palette = $('#palette'), pInput = $('#palette-input'), pList = $('#palette-list');
  let index = 0, matches = [];

  const commands = [
    { label: 'Budget calculator', kind: 'jump', run: () => jump('#budget') },
    { label: 'Stack', kind: 'jump', run: () => jump('#stack') },
    { label: 'Notes', kind: 'jump', run: () => jump('#notes') },
    { label: 'Top of page', kind: 'jump', run: () => jump('#top') },
    { label: 'Switch theme', kind: 'action', run: () => themeBtn.click() },
    { label: 'Copy current budget', kind: 'action', run: () => copy(report(), 'copied') },
    { label: 'Preset — 3B int4, 4K', kind: 'action', run: () => { preset(3, 4, 4096, '28,8,128', '51', '45', '12', 55); jump('#budget'); } },
    { label: 'Preset — 7B int4, 8K', kind: 'action', run: () => { preset(7, 4, 8192, '28,4,128', '68', '75', '16', 65); jump('#budget'); } },
    { label: 'Email', kind: 'link', run: () => { location.href = 'mailto:jsaki2@users.noreply.github.com'; } },
    { label: 'GitHub profile', kind: 'link', run: () => window.open('https://github.com/jsaki2', '_blank', 'noopener') }
  ];

  function jump(sel) {
    const t = $(sel);
    if (!t) return;
    t.scrollIntoView({ block: 'start' });
    if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
    t.focus({ preventScroll: true });
  }

  function updateSelection() {
    const items = pList.querySelectorAll('li[role="option"]');
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === index)));
    const active = items[index];
    if (active) {
      pInput.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    } else {
      pInput.removeAttribute('aria-activedescendant');
    }
  }

  function drawPalette() {
    const q = pInput.value.trim().toLowerCase();
    matches = commands.filter((c) => !q || c.label.toLowerCase().includes(q));
    index = Math.min(index, Math.max(0, matches.length - 1));
    pList.innerHTML = '';
    if (!matches.length) {
      pInput.removeAttribute('aria-activedescendant');
      pList.innerHTML = '<li><span>No match</span></li>';
      return;
    }
    matches.forEach((c, i) => {
      const li = document.createElement('li');
      li.id = `palette-opt-${i}`;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === index));
      li.innerHTML = `<span>${c.label}</span><span>${c.kind}</span>`;
      li.addEventListener('mouseenter', () => { index = i; updateSelection(); });
      li.addEventListener('click', () => { palette.close(); c.run(); });
      pList.append(li);
    });
    updateSelection();
  }

  $('#palette-btn').addEventListener('click', () => {
    pInput.value = ''; index = 0; drawPalette(); palette.showModal(); pInput.focus();
  });
  pInput.addEventListener('input', () => { index = 0; drawPalette(); });
  pInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); index = Math.min(index + 1, matches.length - 1); updateSelection(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); index = Math.max(index - 1, 0); updateSelection(); }
    else if (e.key === 'Enter') { e.preventDefault(); const c = matches[index]; if (c) { palette.close(); c.run(); } }
  });

  /* ── scroll progress ───────────────────────────────────── */
  const bar = document.getElementById('progress-bar');
  if (bar) {
    const paint = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = `${h > 0 ? Math.min(100, (scrollY / h) * 100) : 0}%`;
    };
    addEventListener('scroll', paint, { passive: true });
    addEventListener('resize', paint);
    paint();
  }

  /* ── keyboard ──────────────────────────────────────────── */
  const shortcuts = $('#shortcuts');
  $('#shortcuts-btn').addEventListener('click', () => shortcuts.showModal());

  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      palette.open ? palette.close() : (pInput.value = '', index = 0, drawPalette(), palette.showModal(), pInput.focus());
      return;
    }
    if (document.activeElement !== document.body || e.metaKey || e.ctrlKey) return;
    if (e.key === 't') themeBtn.click();
    if (e.key === '?') { e.preventDefault(); shortcuts.showModal(); }
  });
})();
