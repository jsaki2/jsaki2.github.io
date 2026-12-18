/* ─────────────────────────────────────────────────────────────
   jsaki2 · profile site — vanilla, no dependencies
   1 theme · 2 canvas · 3 terminal · 4 reveal/nav · 5 lab
   6 stack filter · 7 palette · 8 shortcuts
   ───────────────────────────────────────────────────────────── */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1 · theme ─────────────────────────────────────────────── */
  const root = document.documentElement;
  const storedTheme = localStorage.getItem('jsaki2-theme');
  if (storedTheme) root.dataset.theme = storedTheme;

  const setTheme = (next) => {
    root.dataset.theme = next;
    localStorage.setItem('jsaki2-theme', next);
    if (window.__netRefresh) window.__netRefresh();
  };
  const toggleTheme = () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  $('#theme-btn').addEventListener('click', toggleTheme);

  /* ── 2 · canvas neural mesh ────────────────────────────────── */
  const canvas = $('#net');
  const ctx = canvas.getContext('2d');
  let nodes = [], raf = null, pointer = { x: -1e4, y: -1e4 }, palette = {};

  const readPalette = () => {
    const cs = getComputedStyle(root);
    palette = {
      dot: cs.getPropertyValue('--accent-2').trim() || '#5ee7ff',
      dot2: cs.getPropertyValue('--accent').trim() || '#4ade80',
      line: root.dataset.theme === 'light' ? 'rgba(30,60,100,.16)' : 'rgba(120,170,220,.16)'
    };
  };

  const sizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(78, Math.max(26, (innerWidth * innerHeight) / 26000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      vx: (Math.random() - 0.5) * 0.16,
      vy: (Math.random() - 0.5) * 0.16,
      r: Math.random() * 1.6 + 0.8,
      warm: Math.random() < 0.18
    }));
  };

  const drawMesh = () => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const maxD = 132;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const m = nodes[j];
        const dx = n.x - m.x, dy = n.y - m.y;
        const d = Math.hypot(dx, dy);
        if (d < maxD) {
          ctx.globalAlpha = (1 - d / maxD) * 0.5;
          ctx.strokeStyle = palette.line;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }
      }
    }

    for (const n of nodes) {
      const dx = n.x - pointer.x, dy = n.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < 150 && d > 0.5) {
        ctx.globalAlpha = (1 - d / 150) * 0.35;
        ctx.strokeStyle = palette.dot;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.stroke();
      }
      ctx.globalAlpha = n.warm ? 0.75 : 0.5;
      ctx.fillStyle = n.warm ? palette.dot2 : palette.dot;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const stepMesh = () => {
    for (const n of nodes) {
      const dx = n.x - pointer.x, dy = n.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 0.5) {
        n.x += (dx / d) * 0.35;
        n.y += (dy / d) * 0.35;
      }
      n.x += n.vx; n.y += n.vy;
      if (n.x < -20) n.x = innerWidth + 20;
      if (n.x > innerWidth + 20) n.x = -20;
      if (n.y < -20) n.y = innerHeight + 20;
      if (n.y > innerHeight + 20) n.y = -20;
    }
    drawMesh();
    raf = requestAnimationFrame(stepMesh);
  };

  const startMesh = () => {
    readPalette();
    sizeCanvas();
    if (reduceMotion) { drawMesh(); return; }
    if (raf) cancelAnimationFrame(raf);
    stepMesh();
  };

  window.__netRefresh = () => { readPalette(); if (reduceMotion) drawMesh(); };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
  addEventListener('resize', () => { sizeCanvas(); if (reduceMotion) { readPalette(); drawMesh(); } });
  startMesh();

  /* ── 3 · terminal ──────────────────────────────────────────── */
  const termBody = $('#terminal-body');
  const termCard = $('#terminal-card');
  const SCRIPT = [
    { cmd: 'whoami', out: '<span class="c-dim">jsaki2 — Android engineer, working on on-device AI</span>' },
    { cmd: 'cat focus.json', out: '{ <span class="c-k">"now"</span>: [ <span class="c-v">"local LLM inference"</span>, <span class="c-v">"NPU delegates"</span>, <span class="c-v">"edge RAG"</span> ],\n  <span class="c-k">"constraint"</span>: <span class="c-v">"offline, 60 fps UI, no cloud"</span> }' },
    { cmd: './bench.sh --offline', out: '<span class="c-ok">✓ weights resident</span>  <span class="c-ok">✓ first token &lt; 500 ms</span>  <span class="c-ok">✓ stream stable</span>' }
  ];

  let termToken = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const typeLine = async (text, token) => {
    const line = document.createElement('div');
    const caret = document.createElement('span');
    caret.className = 'caret';
    line.innerHTML = '<span class="c-cmd">$ </span>';
    const typed = document.createElement('span');
    line.append(typed, caret);
    termBody.append(line);
    const delay = reduceMotion ? 0 : 16;
    for (const ch of text) {
      if (token !== termToken) return false;
      typed.textContent += ch;
      if (delay) await sleep(delay);
    }
    caret.remove();
    return true;
  };

  const runTerminal = async () => {
    const token = ++termToken;
    termBody.innerHTML = '';
    for (const step of SCRIPT) {
      if (!(await typeLine(step.cmd, token))) return;
      await sleep(reduceMotion ? 0 : 220);
      if (token !== termToken) return;
      const out = document.createElement('div');
      out.innerHTML = step.out;
      termBody.append(out);
      await sleep(reduceMotion ? 0 : 380);
    }
    if (token !== termToken) return;
    const prompt = document.createElement('div');
    prompt.innerHTML = '<span class="c-cmd">$ </span><span class="caret"></span>';
    termBody.append(prompt);
  };

  const skipToEnd = () => {
    termToken++;
    termBody.innerHTML = SCRIPT.map((s) => `<div><span class="c-cmd">$ </span>${s.cmd}</div><div>${s.out}</div>`).join('')
      + '<div><span class="c-cmd">$ </span><span class="caret"></span></div>';
  };

  termCard.addEventListener('click', (e) => {
    if (e.target.id === 'terminal-skip') { skipToEnd(); return; }
  });
  runTerminal();

  /* ── 4 · reveal + active nav ───────────────────────────────── */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }, { rootMargin: '-8% 0px -12% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  const navLinks = $$('.site-nav a');
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        navLinks.forEach((a) => a.setAttribute('aria-current', String(a.dataset.nav === en.target.id)));
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['focus', 'lab', 'stack', 'notes'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) spy.observe(el);
    });
  }

  /* ── 5 · inference budget ──────────────────────────────────── */
  const ARCH = { layers: 28, kvHeads: 8, headDim: 128, kvBytes: 2, overheadGb: 0.4 };
  const PROFILES = { '25': { tops: 12 }, '51': { tops: 45 }, '68': { tops: 75 } };

  const el = {
    params: $('#params'), ctx: $('#ctx'), eff: $('#eff'), bw: $('#bw'), ram: $('#ram'),
    outTps: $('#out-tps'), outVerdict: $('#out-verdict'),
    outWeights: $('#out-weights'), outKv: $('#out-kv'), outTotal: $('#out-total'),
    outPrefill: $('#out-prefill'), outTtft: $('#out-ttft'), outBound: $('#out-bound'), outFits: $('#out-fits'),
    barW: $('#bar-weights'), barKv: $('#bar-kv'),
    paramsOut: $('#params-out'), ctxOut: $('#ctx-out'), effOut: $('#eff-out')
  };

  const fmtTok = (n) => n.toLocaleString('en-US').replace(/,/g, ' ');
  const gb = (v) => `${v.toFixed(2)} GB`;

  function compute() {
    const params = parseFloat(el.params.value);
    const ctxTok = parseInt(el.ctx.value, 10);
    const bits = parseInt($('input[name="bits"]:checked').value, 10);
    const bw = parseFloat(el.bw.value);
    const ram = parseFloat(el.ram.value);
    const eff = parseFloat(el.eff.value) / 100;
    const tops = (PROFILES[el.bw.value] || PROFILES['51']).tops;

    const weights = (params * bits) / 8;                       // GB, exact
    const kvPerTok = 2 * ARCH.layers * ARCH.kvHeads * ARCH.headDim * ARCH.kvBytes;
    const kv = (ctxTok * kvPerTok) / 1e9;                      // GB
    const resident = weights + kv + ARCH.overheadGb;

    const bytesPerToken = resident;                            // GB read per decode step
    const decodeTps = (bw * eff) / bytesPerToken;
    const prefillTps = (tops * 1e12 * 0.35) / (2 * params * 1e9); // compute bound
    const ttft = ctxTok / prefillTps + 0.045;
    const available = ram - 3;

    return { params, ctxTok, bits, bw, ram, eff, tops, weights, kv, resident, decodeTps, prefillTps, ttft, available };
  }

  function render() {
    const r = compute();

    el.paramsOut.textContent = `${r.params.toFixed(1)} B`;
    el.ctxOut.textContent = `${fmtTok(r.ctxTok)} tok`;
    el.effOut.textContent = `${Math.round(r.eff * 100)} %`;

    el.outTps.textContent = r.decodeTps.toFixed(1);
    el.outWeights.textContent = gb(r.weights);
    el.outKv.textContent = gb(r.kv);
    el.outTotal.textContent = gb(r.resident);
    el.outPrefill.textContent = `${Math.round(r.prefillTps)} tok/s`;
    el.outTtft.textContent = r.ttft < 1 ? `${Math.round(r.ttft * 1000)} ms` : `${r.ttft.toFixed(2)} s`;
    el.outBound.textContent = `${(r.bw * r.eff).toFixed(0)} GB/s`;

    const fits = r.resident <= r.available;
    el.outFits.textContent = fits ? 'yes' : 'no';
    el.outFits.style.color = fits ? 'var(--accent)' : 'var(--danger)';

    let verdict;
    if (!fits) verdict = `over budget by ${(r.resident - r.available).toFixed(2)} GB — quantize harder or cut context`;
    else if (r.decodeTps < 8) verdict = 'fits, but decode is too slow to feel interactive';
    else if (r.decodeTps < 20) verdict = 'fits — usable for assistive, not conversational UX';
    else if (r.ttft > 1.2) verdict = 'fits and decodes fast — prefill is the bottleneck';
    else verdict = 'comfortable — memory, decode and first token all inside budget';
    el.outVerdict.textContent = verdict;

    const w = Math.min(100, (r.weights / r.available) * 100);
    const k = Math.min(100 - w, (r.kv / r.available) * 100);
    el.barW.style.width = `${w}%`;
    el.barKv.style.width = `${k}%`;
    $('#legend-weights').textContent = `weights ${gb(r.weights)}`;
    $('#legend-kv').textContent = `kv ${gb(r.kv)}`;
    $('#legend-free').textContent = `free ${Math.max(0, r.available - r.resident).toFixed(2)} GB`;
  }

  ['params', 'ctx', 'eff'].forEach((id) => el[id].addEventListener('input', render));
  ['bw', 'ram'].forEach((id) => el[id].addEventListener('change', render));
  $$('input[name="bits"]').forEach((i) => i.addEventListener('change', render));

  const setPreset = (params, bits, ctx, bw, ram, eff) => {
    el.params.value = params;
    el.ctx.value = ctx;
    el.bw.value = bw;
    el.ram.value = ram;
    el.eff.value = eff;
    $$('input[name="bits"]').forEach((i) => { i.checked = String(bits) === i.value; });
    render();
  };
  $('#preset-small').addEventListener('click', () => setPreset(3, 4, 4096, '51', '12', 55));
  $('#preset-max').addEventListener('click', () => setPreset(7, 4, 8192, '68', '16', 65));

  function report() {
    const r = compute();
    return [
      `on-device inference budget · jsaki2`,
      `model      ${r.params.toFixed(1)}B @ int${r.bits === 16 ? 'fp16' : r.bits}`,
      `context    ${fmtTok(r.ctxTok)} tokens`,
      `weights    ${gb(r.weights)}`,
      `kv cache   ${gb(r.kv)}`,
      `resident   ${gb(r.resident)} (of ${(r.ram - 3).toFixed(1)} GB usable)`,
      `decode     ${r.decodeTps.toFixed(1)} tok/s @ ${(r.bw * r.eff).toFixed(0)} GB/s effective`,
      `prefill    ${Math.round(r.prefillTps)} tok/s · first token ${r.ttft < 1 ? Math.round(r.ttft * 1000) + ' ms' : r.ttft.toFixed(2) + ' s'}`
    ].join('\n');
  }

  render();

  /* ── 6 · stack filter ──────────────────────────────────────── */
  const filterInput = $('#stack-filter');
  const chips = $$('.chip');
  const count = $('#stack-count');
  const updateCount = () => {
    const shown = chips.filter((c) => !c.hidden).length;
    count.textContent = `${shown} / ${chips.length}`;
  };
  filterInput.addEventListener('input', () => {
    const q = filterInput.value.trim().toLowerCase();
    for (const chip of chips) {
      const hay = `${chip.textContent} ${chip.dataset.tags}`.toLowerCase();
      chip.hidden = q.length > 0 && !hay.includes(q);
    }
    updateCount();
  });
  updateCount();

  /* ── 7 · palette ───────────────────────────────────────────── */
  const paletteEl = $('#palette');
  const paletteInput = $('#palette-input');
  const paletteList = $('#palette-list');
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  $('#kbd-hint').textContent = isMac ? '⌘K' : 'Ctrl K';

  const commands = [
    { label: 'Go to Focus', kind: 'jump', run: () => $('#focus').scrollIntoView({ block: 'start' }) },
    { label: 'Go to Lab — inference budget', kind: 'jump', run: () => $('#lab').scrollIntoView({ block: 'start' }) },
    { label: 'Go to Stack', kind: 'jump', run: () => $('#stack').scrollIntoView({ block: 'start' }) },
    { label: 'Go to Notes', kind: 'jump', run: () => $('#notes').scrollIntoView({ block: 'start' }) },
    { label: 'Back to top', kind: 'jump', run: () => window.scrollTo({ top: 0 }) },
    { label: 'Toggle colour theme', kind: 'action', run: toggleTheme },
    { label: 'Replay terminal animation', kind: 'action', run: runTerminal },
    { label: 'Copy email address', kind: 'action', run: () => copy('jsaki2@users.noreply.github.com', 'email copied') },
    { label: 'Copy inference report', kind: 'action', run: () => copy(report(), 'report copied') },
    { label: 'Preset — mobile 3B int4', kind: 'lab', run: () => { setPreset(3, 4, 4096, '51', '12', 55); $('#lab').scrollIntoView(); } },
    { label: 'Preset — 7B int4 on flagship', kind: 'lab', run: () => { setPreset(7, 4, 8192, '68', '16', 65); $('#lab').scrollIntoView(); } },
    { label: 'Open GitHub profile', kind: 'link', run: () => window.open('https://github.com/jsaki2', '_blank', 'noopener') }
  ];

  let paletteIndex = 0;

  const renderPalette = () => {
    const q = paletteInput.value.trim().toLowerCase();
    const matches = commands.filter((c) => !q || c.label.toLowerCase().includes(q));
    paletteIndex = Math.min(paletteIndex, Math.max(0, matches.length - 1));
    paletteList.innerHTML = '';
    if (!matches.length) {
      paletteList.innerHTML = '<li aria-selected="false"><span class="muted">no match</span></li>';
      return;
    }
    matches.forEach((c, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === paletteIndex));
      li.innerHTML = `<span>${c.label}</span><span class="cmd-kind">${c.kind}</span>`;
      li.addEventListener('mouseenter', () => { paletteIndex = i; renderPalette(); });
      li.addEventListener('click', () => { paletteEl.close(); c.run(); });
      paletteList.append(li);
    });
    paletteList.dataset.matches = String(matches.length);
    paletteList.__matches = matches;
  };

  const openPalette = () => {
    paletteInput.value = '';
    paletteIndex = 0;
    renderPalette();
    paletteEl.showModal();
    paletteInput.focus();
  };

  $('#palette-btn').addEventListener('click', openPalette);
  paletteInput.addEventListener('input', () => { paletteIndex = 0; renderPalette(); });
  paletteInput.addEventListener('keydown', (e) => {
    const matches = paletteList.__matches || [];
    if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex = Math.min(paletteIndex + 1, matches.length - 1); renderPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex = Math.max(paletteIndex - 1, 0); renderPalette(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const c = matches[paletteIndex];
      if (c) { paletteEl.close(); c.run(); }
    }
  });

  /* ── 8 · copy, shortcuts, keys ─────────────────────────────── */
  let toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:80;' +
        'background:var(--surface);border:1px solid var(--border-strong);color:var(--text);' +
        'padding:9px 16px;border-radius:999px;font:13px/1 var(--mono);box-shadow:var(--shadow);' +
        'opacity:0;transition:opacity .2s,transform .2s';
      document.body.append(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => { toastEl.style.opacity = '1'; toastEl.style.transform = 'translateX(-50%) translateY(-4px)'; });
    clearTimeout(toastEl.__t);
    toastEl.__t = setTimeout(() => { toastEl.style.opacity = '0'; toastEl.style.transform = 'translateX(-50%)'; }, 1700);
  }

  async function copy(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(okMsg);
    }
  }

  $('#copy-email').addEventListener('click', () => copy('jsaki2@users.noreply.github.com', 'email copied'));
  $('#copy-report').addEventListener('click', () => copy(report(), 'report copied'));

  const shortcutsEl = $('#shortcuts');
  $('#shortcuts-btn').addEventListener('click', () => shortcutsEl.showModal());

  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key.toLowerCase() === 'k') { e.preventDefault(); paletteEl.open ? paletteEl.close() : openPalette(); return; }
    if (typing || meta) return;
    if (e.key === 't') { toggleTheme(); return; }
    if (e.key === 's') { runTerminal(); return; }
    if (e.key === '?') { e.preventDefault(); shortcutsEl.showModal(); }
  });
})();
