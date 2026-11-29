/* Interactive engineering figures for the portfolio. */
(function () {
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FONT = '"IBM Plex Mono", ui-monospace, monospace';
  const PHASE = ['#f5c451', '#5eead4', '#8eb6ff'];
  const jobs = new Set();
  let looping = false;

  function pump(t) {
    looping = true;
    jobs.forEach((fn) => {
      try {
        fn(t);
      } catch (err) {
        console.error(err);
        jobs.delete(fn);
      }
    });
    if (jobs.size) requestAnimationFrame(pump);
    else looping = false;
  }

  function addJob(fn) {
    jobs.add(fn);
    if (!looping) requestAnimationFrame(pump);
  }

  function removeJob(fn) {
    jobs.delete(fn);
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function hexAlpha(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp(((n >> 16) & 255) * f, 0, 255);
    const g = clamp(((n >> 8) & 255) * f, 0, 255);
    const b = clamp((n & 255) * f, 0, 255);
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function text(ctx, str, x, y, color, size, align, baseline) {
    ctx.save();
    ctx.font = `500 ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = baseline || 'middle';
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }

  function listen(el, type, fn) {
    if (!el) return function () {};
    el.addEventListener(type, fn);
    return function () {
      el.removeEventListener(type, fn);
    };
  }

  function cssPos(canvas, e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function backdrop(ctx, w, h, pointer, dense) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 8, w * 0.5, h * 0.55, Math.max(w, h) * 0.75);
    g.addColorStop(0, '#182232');
    g.addColorStop(0.55, '#0d131d');
    g.addColorStop(1, '#070a10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (dense && w >= 240) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      const step = 32;
      ctx.beginPath();
      for (let x = 0.5 + ((w / 2) % step); x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0.5 + ((h / 2) % step); y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (pointer) {
      const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 220);
      glow.addColorStop(0, 'rgba(125,255,225,0.075)');
      glow.addColorStop(1, 'rgba(125,255,225,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function vignette(ctx, w, h) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function attach(canvas, opts) {
    const preview = !!opts.preview;
    const state = opts.state;
    const render = opts.render;
    const offs = [];
    let alive = true;
    let visible = true;
    let w = 1;
    let h = 1;
    let last = performance.now();
    const ctx = canvas.getContext('2d', { alpha: false });

    function measure() {
      const rect = canvas.getBoundingClientRect();
      const cap = preview ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, cap);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(t, animated) {
      if (w < 2 || h < 2) return;
      render({ ctx, w, h, t, animated, preview });
    }

    function shouldAnimate(t) {
      if (!alive || !visible || document.hidden) return false;
      if (!reducedQuery.matches) return true;
      if (preview) return false;
      return t < (state.awakeUntil || 0);
    }

    const job = function (t) {
      if (!shouldAnimate(t)) {
        removeJob(job);
        measure();
        draw(t, false);
        return;
      }
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      state._dt = dt;
      draw(t, true);
    };

    function sync() {
      if (shouldAnimate(performance.now())) addJob(job);
      else removeJob(job);
    }

    const ro = new ResizeObserver(function () {
      measure();
      draw(performance.now(), false);
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.01 });
    io.observe(canvas);

    if (!preview) canvas.style.touchAction = 'none';

    if (!preview && opts.pointer) {
      const down = function (e) {
        canvas.setPointerCapture(e.pointerId);
        opts.pointer(e, 'down', cssPos(canvas, e));
      };
      const move = function (e) {
        if (!state.grab && e.buttons !== 1 && opts.pointer.length) {
          opts.pointer(e, 'hover', cssPos(canvas, e));
          return;
        }
        opts.pointer(e, state.grab ? 'move' : 'hover', cssPos(canvas, e));
      };
      const up = function (e) {
        opts.pointer(e, 'up', cssPos(canvas, e));
      };
      offs.push(listen(canvas, 'pointerdown', down));
      offs.push(listen(canvas, 'pointermove', move));
      offs.push(listen(canvas, 'pointerup', up));
      offs.push(listen(canvas, 'pointercancel', up));
      offs.push(listen(canvas, 'pointerleave', function (e) {
        state.hot = false;
        opts.pointer(e, 'leave', cssPos(canvas, e));
      }));
    }

    const onVis = function () { sync(); };
    const onReduce = function () {
      sync();
      measure();
      draw(performance.now(), false);
    };
    document.addEventListener('visibilitychange', onVis);
    reducedQuery.addEventListener('change', onReduce);

    measure();
    draw(performance.now(), false);
    sync();
    requestAnimationFrame(function () {
      if (!alive) return;
      measure();
      draw(performance.now(), false);
      sync();
    });

    return {
      kick: sync,
      redraw: function () {
        measure();
        draw(performance.now(), false);
      },
      destroy: function () {
        alive = false;
        removeJob(job);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        reducedQuery.removeEventListener('change', onReduce);
        offs.forEach(function (fn) { fn(); });
        canvas.style.touchAction = '';
      }
    };
  }

  function poke(api, state, ms) {
    if (reducedQuery.matches) {
      state.awakeUntil = performance.now() + (ms || 3600);
      if (api) api.kick();
    }
    if (api) api.redraw();
  }

  /* ---------- BLDC ---------- */

  function phaseCurrents(angle) {
    const we = 2 * angle + Math.PI * 1.5;
    return [
      Math.sin(we),
      Math.sin(we - (2 * Math.PI) / 3),
      Math.sin(we + (2 * Math.PI) / 3)
    ];
  }

  function makeBldc(canvas, opts) {
    const preview = !!opts.preview;
    const state = {
      angle: -Math.PI / 2,
      rpm: preview ? 780 : 900,
      grab: false,
      hot: false,
      showField: true,
      moved: 0,
      spin: 0,
      prevRpm: 900,
      awakeUntil: 0,
      geom: null,
      ui: null,
      nextUi: 0,
      _dt: 0
    };
    let api = null;

    if (opts.toolbar) {
      const root = opts.toolbar;
      state.ui = {
        rpm: root.querySelector('[data-rpm]'),
        rpmText: root.querySelector('[data-rpm-text]'),
        hzText: root.querySelector('[data-hz-text]'),
        va: root.querySelector('[data-va]'),
        vb: root.querySelector('[data-vb]'),
        vc: root.querySelector('[data-vc]'),
        field: root.querySelector('[data-field]')
      };
      if (state.ui.rpm) state.ui.rpm.value = String(state.rpm);
      if (state.ui.field) state.showField = state.ui.field.checked;
    }

    function wake() { poke(api, state, 4200); }

    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        const g = state.geom;
        if (!g) return;
        if (type === 'hover' || type === 'leave') {
          if (!g) return;
          const dx = p.x - g.cx;
          const dy = p.y - g.cy;
          state.hot = type !== 'leave' && p.y < g.motorH && dx * dx + dy * dy < Math.pow(g.rotorR * 1.25, 2);
          return;
        }
        if (type === 'down' && p.y < g.motorH) {
          state.grab = true;
          state.moved = 0;
          state.prevRpm = state.rpm;
          state.rpm = 0;
          state.lastAng = Math.atan2(p.y - g.cy, p.x - g.cx);
          state.lastT = e.timeStamp;
          state.spin = 0;
        } else if (type === 'move' && state.grab) {
          const ang = Math.atan2(p.y - g.cy, p.x - g.cx);
          const d = wrapAngle(ang - state.lastAng);
          state.angle = wrapAngle(state.angle + d);
          state.moved += Math.abs(d);
          const dt = e.timeStamp - state.lastT;
          if (dt > 8) state.spin = d / dt;
          state.lastAng = ang;
          state.lastT = e.timeStamp;
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up' && state.grab) {
          state.grab = false;
          if (state.moved < 0.05) state.rpm = state.prevRpm;
          else {
            const rpm = (state.spin * 60000) / (2 * Math.PI);
            state.rpm = clamp(Math.round(rpm / 10) * 10, -3600, 3600);
          }
          wake();
        }
      },
      render: function (f) { drawBldc(f, state, preview); }
    });

    if (state.ui) {
      const offs = [];
      offs.push(listen(state.ui.rpm, 'input', function () {
        state.rpm = Number(state.ui.rpm.value);
        if (reducedQuery.matches) state.angle = wrapAngle((state.rpm / 3600) * Math.PI * 2 - Math.PI / 2);
        wake();
      }));
      offs.push(listen(state.ui.field, 'change', function () {
        state.showField = state.ui.field.checked;
        wake();
      }));
      const prev = api.destroy;
      api.destroy = function () {
        offs.forEach(function (fn) { fn(); });
        prev();
      };
    }
    return api;
  }

  function drawBldc(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    const dt = f.animated ? state._dt : 0;
    if (f.animated && !state.grab) {
      if (preview) state.rpm = 640 + 180 * Math.sin(f.t / 1800);
      state.angle = wrapAngle(state.angle + (state.rpm * Math.PI * 2 / 60) * dt);
    }
    const showScope = !preview && h >= 300 && w >= 340;
    const scopeH = showScope ? Math.min(168, Math.max(120, h * 0.3)) : 0;
    const motorH = h - scopeH;
    const cx = w / 2;
    const cy = motorH * 0.52;
    const R = Math.min(w * 0.46, motorH * 0.46);
    state.geom = { cx: cx, cy: cy, rotorR: R * 0.56, motorH: motorH };

    backdrop(ctx, w, h, state.hot || state.grab ? { x: cx, y: cy } : null, !preview);
    const currents = phaseCurrents(state.angle);
    drawStator(ctx, cx, cy, R, currents, state, preview);
    if (!preview || R > 48) drawField(ctx, cx, cy, R, state, preview);
    drawRotor(ctx, cx, cy, R, state);
    if (showScope) drawPhaseScope(ctx, 16, motorH + 6, w - 32, scopeH - 16, state);
    if (!preview && R > 80) {
      text(ctx, 'N / S  4-POLE', 16, h - scopeH - 18, 'rgba(214,224,234,0.55)', 10, 'left');
    }
    updateBldcUi(state, currents, f.t);
    vignette(ctx, w, h);
  }

  function drawStator(ctx, cx, cy, R, currents, state, preview) {
    ctx.save();
    const metal = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    metal.addColorStop(0, '#3a4556');
    metal.addColorStop(0.45, '#232b39');
    metal.addColorStop(1, '#141a24');
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.arc(cx, cy, R * 0.64, 0, Math.PI * 2, true);
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    if (R > 70) {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3 + Math.PI / 6;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, Math.max(2, R * 0.025), 0, Math.PI * 2);
        ctx.fillStyle = '#0e141c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.stroke();
      }
    }

    const signs = [1, -1, 1, -1, 1, -1, 1, -1, 1, -1, 1, -1];
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + i * (Math.PI / 6);
      const curr = signs[i] * currents[i % 3];
      const color = PHASE[i % 3];
      const mag = Math.abs(curr);
      const x = cx + Math.cos(a) * R * 0.8;
      const y = cy + Math.sin(a) * R * 0.8;
      if (mag > 0.15 && !preview) {
        const glow = ctx.createRadialGradient(x, y, 1, x, y, R * 0.2);
        glow.addColorStop(0, hexAlpha(color, 0.45 * mag));
        glow.addColorStop(1, hexAlpha(color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, R * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      const bw = R * 0.15;
      const bh = R * 0.22;
      roundedRect(ctx, -bw / 2, -bh / 2, bw, bh, Math.min(4, R * 0.04));
      ctx.fillStyle = `rgba(92, 58, 36, ${0.45 + 0.5 * mag})`;
      ctx.fill();
      ctx.strokeStyle = curr >= 0 ? color : hexAlpha(color, 0.75);
      ctx.globalAlpha = 0.35 + 0.65 * mag;
      ctx.lineWidth = Math.max(1, R * 0.012);
      ctx.lineCap = 'round';
      for (let t = 0; t < 5; t++) {
        const yy = -bh * 0.32 + t * bh * 0.16;
        ctx.beginPath();
        ctx.moveTo(-bw * 0.3, yy);
        ctx.lineTo(bw * 0.3, yy);
        ctx.stroke();
      }
      ctx.restore();
      if (!preview && R > 110 && i < 3) {
        const lx = cx + Math.cos(a) * (R + 14);
        const ly = cy + Math.sin(a) * (R + 14);
        text(ctx, 'ABC'[i], lx, ly, color, 11, 'center');
      }
    }
    ctx.restore();
  }

  function drawField(ctx, cx, cy, R, state, preview) {
    if (!preview && state.showField === false) return;
    const inner = R * 0.6;
    const outer = R * 0.7;
    ctx.save();
    ctx.lineCap = 'round';
    const steps = preview ? 36 : 64;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const b = Math.cos(2 * (a - state.angle));
      const amp = Math.abs(b);
      if (amp < 0.18) continue;
      ctx.strokeStyle = b > 0
        ? `rgba(255, 99, 122, ${0.2 + 0.65 * amp})`
        : `rgba(120, 170, 255, ${0.2 + 0.65 * amp})`;
      ctx.lineWidth = preview ? 1.4 : 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * (inner + (outer - inner) * amp), cy + Math.sin(a) * (inner + (outer - inner) * amp));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRotor(ctx, cx, cy, R, state) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.56, 0, Math.PI * 2);
    const plate = ctx.createRadialGradient(cx - R * 0.1, cy - R * 0.12, 4, cx, cy, R * 0.56);
    plate.addColorStop(0, '#2c3646');
    plate.addColorStop(1, '#121820');
    ctx.fillStyle = plate;
    ctx.fill();
    ctx.lineWidth = R * 0.12;
    ctx.lineCap = 'butt';
    const half = Math.PI / 4 - 0.1;
    for (let i = 0; i < 4; i++) {
      const mid = state.angle + i * (Math.PI / 2);
      const north = i % 2 === 0;
      ctx.strokeStyle = north ? '#ff5d73' : '#4d8dff';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.46, mid - half, mid + half);
      ctx.stroke();
      if (R > 56) {
        text(
          ctx,
          north ? 'N' : 'S',
          cx + Math.cos(mid) * R * 0.46,
          cy + Math.sin(mid) * R * 0.46,
          'white',
          Math.max(10, R * 0.09),
          'center'
        );
      }
    }
    const sg = ctx.createRadialGradient(cx - R * 0.04, cy - R * 0.05, 1, cx, cy, R * 0.16);
    sg.addColorStop(0, '#f7fafc');
    sg.addColorStop(0.5, '#c5ced8');
    sg.addColorStop(1, '#66717e');
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.145, 0, Math.PI * 2);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.angle);
    ctx.fillStyle = '#2c343e';
    ctx.fillRect(R * 0.02, -R * 0.028, R * 0.13, R * 0.056);
    ctx.restore();
    if (state.hot || state.grab) {
      ctx.strokeStyle = 'rgba(125,255,225,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.56 + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPhaseScope(ctx, x, y, w, h, state) {
    ctx.save();
    roundedRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();
    ctx.clip();
    const fe = (Math.abs(state.rpm) / 60) * 2;
    const windowSec = Math.min(1.6, Math.max(0.06, 2.5 / Math.max(fe, 0.25)));
    const mid = y + h * 0.58;
    const amp = h * 0.28;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, mid);
    ctx.lineTo(x + w - 8, mid);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let p = 0; p < 3; p++) {
      ctx.beginPath();
      const steps = Math.max(40, Math.floor(w / 3));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const tOff = (u - 1) * windowSec;
        const angle = state.angle + (state.rpm * Math.PI * 2 / 60) * tOff;
        const value = phaseCurrents(angle)[p];
        const px = x + 8 + u * (w - 16);
        const py = mid - value * amp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = PHASE[p];
      ctx.shadowColor = PHASE[p];
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    text(ctx, 'A', x + 12, y + 14, PHASE[0], 11);
    text(ctx, 'B', x + 28, y + 14, PHASE[1], 11);
    text(ctx, 'C', x + 44, y + 14, PHASE[2], 11);
    const label = fe < 0.2 ? 'held' : `${windowSec >= 1 ? windowSec.toFixed(1) : Math.round(windowSec * 1000) + ' ms'}  ·  ${fe.toFixed(1)} Hz`;
    text(ctx, label, x + w - 12, y + 14, 'rgba(214,224,234,0.7)', 11, 'right');
    ctx.restore();
  }

  function updateBldcUi(state, currents, t) {
    if (!state.ui || t < state.nextUi) return;
    state.nextUi = t + 80;
    const rpm = Math.round(state.rpm);
    const hz = (Math.abs(state.rpm) / 60) * 2;
    if (state.ui.rpm && document.activeElement !== state.ui.rpm && !state.grab) {
      state.ui.rpm.value = String(rpm);
    }
    setText(state.ui.rpmText, `${rpm} RPM`);
    setText(state.ui.hzText, `${hz.toFixed(1)} Hz`);
    setText(state.ui.va, `A ${currents[0].toFixed(2)}`);
    setText(state.ui.vb, `B ${currents[1].toFixed(2)}`);
    setText(state.ui.vc, `C ${currents[2].toFixed(2)}`);
  }

  /* ---------- Pulse scope ---------- */

  function ppg(phase) {
    const sys = Math.exp(-((phase - 0.16) ** 2) / (2 * 0.045 * 0.045));
    const dic = 0.38 * Math.exp(-((phase - 0.38) ** 2) / (2 * 0.04 * 0.04));
    return 0.06 + sys + dic;
  }

  function risingPhase(thr) {
    let prev = ppg(0);
    for (let i = 1; i <= 240; i++) {
      const ph = i / 240;
      const v = ppg(ph);
      if (prev < thr && v >= thr) return ph;
      prev = v;
    }
    return null;
  }

  function pulseAt(time, bpm, cross) {
    if (cross == null) return { on: false, cross: null };
    const period = 60 / bpm;
    const phase = ((time / period) % 1 + 1) % 1;
    let dt = (phase - cross) * period;
    if (dt < 0) dt += period;
    return { on: dt < 0.167, cross: cross };
  }

  function makePulse(canvas, opts) {
    const preview = !!opts.preview;
    const state = {
      bpm: preview ? 74 : 72,
      threshold: 0.55,
      time: 0.12,
      grab: false,
      awakeUntil: 0,
      ui: null,
      nextUi: 0,
      _dt: 0,
      layout: null
    };
    let api = null;
    if (opts.toolbar) {
      state.ui = {
        bpm: opts.toolbar.querySelector('[data-bpm]'),
        threshold: opts.toolbar.querySelector('[data-threshold]'),
        text: opts.toolbar.querySelector('[data-pulse-text]')
      };
    }
    function wake() { poke(api, state, 5000); }
    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        const L = state.layout;
        if (!L || preview) return;
        const inside = p.x >= L.x && p.x <= L.x + L.w && p.y >= L.y && p.y <= L.y + L.h;
        if (type === 'down' && inside) {
          state.grab = true;
          state.grabX = p.x;
          state.grabTime = state.time;
        } else if (type === 'move' && state.grab) {
          const dx = p.x - state.grabX;
          state.time = state.grabTime - (dx / L.w) * L.windowSec;
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up') {
          if (state.grab) wake();
          state.grab = false;
        }
      },
      render: function (f) { drawPulse(f, state, preview); }
    });
    if (state.ui) {
      const offs = [];
      offs.push(listen(state.ui.bpm, 'input', function () {
        state.bpm = Number(state.ui.bpm.value);
        wake();
      }));
      offs.push(listen(state.ui.threshold, 'input', function () {
        state.threshold = Number(state.ui.threshold.value) / 100;
        wake();
      }));
      const prev = api.destroy;
      api.destroy = function () {
        offs.forEach(function (fn) { fn(); });
        prev();
      };
    }
    return api;
  }

  function drawPulse(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    if (f.animated && !state.grab) {
      if (preview) state.bpm = 68 + 10 * Math.sin(f.t / 2200);
      state.time += state._dt;
    }
    backdrop(ctx, w, h, null, !preview);
    const mini = preview || h < 200;
    const padL = mini ? 10 : 48;
    const padR = mini ? 36 : 86;
    const padT = mini ? 10 : 36;
    const padB = mini ? 10 : 16;
    const plotX = padL;
    const plotY = padT;
    const plotW = Math.max(10, w - padL - padR);
    const plotH = Math.max(10, h - padT - padB);
    const split = mini ? plotH : plotH * 0.62;
    const windowSec = mini ? 2.4 : 3.2;
    state.layout = { x: plotX, y: plotY, w: plotW, h: split, windowSec: windowSec };
    const cross = risingPhase(state.threshold);
    const pulse = pulseAt(state.time, state.bpm, cross);

    function sampleX(i, n) {
      return plotX + (i / n) * plotW;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, plotY, plotW, plotH);
    ctx.clip();
    ctx.strokeStyle = 'rgba(125,255,225,0.08)';
    ctx.lineWidth = 1;
    const vLines = mini ? 6 : 8;
    for (let i = 0; i <= vLines; i++) {
      const x = plotX + (i / vLines) * plotW;
      ctx.beginPath();
      ctx.moveTo(x, plotY);
      ctx.lineTo(x, plotY + plotH);
      ctx.stroke();
    }
    ctx.restore();

    const base1 = plotY + split * 0.82;
    const amp = split * 0.62;
    const n = Math.max(48, Math.floor(plotW / 2));
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, plotY, plotW, split);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const tOff = ((i / n) - 1) * windowSec;
      const period = 60 / state.bpm;
      const phase = (((state.time + tOff) / period) % 1 + 1) % 1;
      const v = ppg(phase);
      const x = sampleX(i, n);
      const y = base1 - v * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = mini ? 1.4 : 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#5eead4';
    ctx.shadowBlur = mini ? 0 : 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    const thrY = base1 - state.threshold * amp;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, thrY);
    ctx.lineTo(plotX + plotW, thrY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const outTop = plotY + split + (mini ? 6 : 12);
    const outH = plotY + plotH - outTop;
    const high = outTop + outH * 0.28;
    const low = outTop + outH * 0.78;
    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, outTop, plotW, outH);
    ctx.clip();
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const tOff = ((i / n) - 1) * windowSec;
      const on = pulseAt(state.time + tOff, state.bpm, cross).on;
      const x = sampleX(i, n);
      const y = on ? high : low;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = mini ? 1.4 : 2;
    ctx.stroke();
    ctx.restore();

    const ledX = w - (mini ? 20 : 46);
    const ledY = mini ? h * 0.5 : (high + low) / 2;
    drawLed(ctx, ledX, ledY, mini ? 8 : 16, pulse.on);

    if (!mini) {
      text(ctx, 'PPG', 12, plotY + 10, '#5eead4', 11);
      text(ctx, 'OUT', 12, outTop + 8, '#f5c451', 11);
      text(ctx, '167 ms', plotX + plotW - 4, outTop + 8, 'rgba(245,196,81,0.8)', 11, 'right');
    }

    if (state.ui && f.t > state.nextUi) {
      state.nextUi = f.t + 100;
      const status = pulse.cross == null ? 'NO TRIGGER' : pulse.on ? 'TRIGGER' : 'ARMED';
      setText(state.ui.text, `${Math.round(state.bpm)} BPM · 5 V · ${status}`);
      if (state.ui.bpm && document.activeElement !== state.ui.bpm) state.ui.bpm.value = String(Math.round(state.bpm));
    }
    vignette(ctx, w, h);
  }

  function drawLed(ctx, x, y, r, on) {
    ctx.save();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r * 1.4);
    if (on) {
      g.addColorStop(0, '#fff6ef');
      g.addColorStop(0.35, '#ff5a3c');
      g.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = 'rgba(255,70,40,0.35)';
      ctx.beginPath();
      ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      g.addColorStop(0, '#6a3030');
      g.addColorStop(1, '#2a1214');
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.35, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = on ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    if (r > 10) text(ctx, 'LED', x, y + r + 12, 'rgba(232,238,244,0.7)', 10, 'center');
    ctx.restore();
  }

  /* ---------- Goggles HUD ---------- */

  const SCENES = {
    patrol: { temp: 27.4, wind: 2.2, dir: 24 },
    shift: { temp: 34.5, wind: 9.6, dir: 148 },
    heat: { temp: 47.8, wind: 5.4, dir: -36 }
  };

  function makeGoggles(canvas, opts) {
    const preview = !!opts.preview;
    const scene = SCENES.patrol;
    const state = {
      heading: 18,
      temp: scene.temp,
      wind: scene.wind,
      windDir: scene.dir,
      scene: 'patrol',
      grab: false,
      awakeUntil: 0,
      ui: null,
      nextUi: 0,
      _dt: 0,
      box: null
    };
    let api = null;
    const offs = [];
    if (opts.toolbar) {
      state.ui = { text: opts.toolbar.querySelector('[data-goggle-text]') };
      opts.toolbar.querySelectorAll('[data-scene]').forEach(function (btn) {
        offs.push(listen(btn, 'click', function () {
          state.scene = btn.dataset.scene;
          opts.toolbar.querySelectorAll('[data-scene]').forEach(function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          poke(api, state, 2800);
        }));
      });
    }
    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        const b = state.box;
        if (!b) return;
        const inside = p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
        if (type === 'down' && inside) {
          state.grab = true;
          state.grabX = p.x;
          state.grabHeading = state.heading;
        } else if (type === 'move' && state.grab) {
          state.heading = state.grabHeading + (p.x - state.grabX) * 0.45;
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up') {
          if (state.grab) poke(api, state, 1600);
          state.grab = false;
        }
      },
      render: function (f) { drawGoggles(f, state, preview); }
    });
    if (offs.length) {
      const prev = api.destroy;
      api.destroy = function () {
        offs.forEach(function (fn) { fn(); });
        prev();
      };
    }
    return api;
  }

  function drawGoggles(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    const target = SCENES[state.scene] || SCENES.patrol;
    if (f.animated) {
      const k = Math.min(1, state._dt * 2.4);
      if (preview) {
        state.heading += state._dt * 16;
        state.temp = 31 + Math.sin(f.t / 1400) * 7;
        state.wind = 3.5 + Math.sin(f.t / 900) * 2.2;
        state.windDir = f.t / 28;
      } else {
        state.temp = lerp(state.temp, target.temp, k);
        state.wind = lerp(state.wind, target.wind, k);
        const diff = wrapAngle(((target.dir - state.windDir) * Math.PI) / 180);
        state.windDir += ((diff * 180) / Math.PI) * k;
      }
    }
    backdrop(ctx, w, h, null, !preview);
    if (state.temp > 40) {
      const heat = ctx.createRadialGradient(w * 0.5, h * 0.55, 20, w * 0.5, h * 0.5, w * 0.55);
      heat.addColorStop(0, `rgba(255, 90, 40, ${clamp((state.temp - 38) / 30, 0, 0.45)})`);
      heat.addColorStop(1, 'rgba(255, 60, 20, 0)');
      ctx.fillStyle = heat;
      ctx.fillRect(0, 0, w, h);
    }

    const gw = Math.min(w * 0.84, h * 1.85);
    const gh = gw / 2.2;
    const x = (w - gw) / 2;
    const y = (h - gh) / 2;
    state.box = { x: x, y: y, w: gw, h: gh };

    roundedRect(ctx, x - gw * 0.1, y + gh * 0.3, gw * 1.2, gh * 0.34, gh * 0.16);
    const strap = ctx.createLinearGradient(0, y, 0, y + gh);
    strap.addColorStop(0, '#d9d3c8');
    strap.addColorStop(1, '#a39e94');
    ctx.fillStyle = strap;
    ctx.fill();
    ctx.save();
    roundedRect(ctx, x - gw * 0.1, y + gh * 0.3, gw * 1.2, gh * 0.34, gh * 0.16);
    ctx.clip();
    ctx.strokeStyle = 'rgba(90,80,70,0.28)';
    ctx.lineWidth = 2;
    for (let i = -8; i < 18; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 16, y);
      ctx.lineTo(x + i * 16 + 18, y + gh);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#c4473a';
    roundedRect(ctx, x - 6, y + gh * 0.34, 16, gh * 0.26, 3);
    ctx.fill();
    roundedRect(ctx, x + gw - 10, y + gh * 0.34, 16, gh * 0.26, 3);
    ctx.fill();

    roundedRect(ctx, x, y, gw, gh, gh * 0.34);
    ctx.fillStyle = '#12161c';
    ctx.fill();

    const inset = gh * 0.13;
    const lx = x + inset;
    const ly = y + inset * 0.85;
    const lw = gw - inset * 2;
    const lh = gh - inset * 1.65;
    roundedRect(ctx, lx, ly, lw, lh, gh * 0.22);
    const glass = ctx.createLinearGradient(lx, ly, lx, ly + lh);
    glass.addColorStop(0, 'rgba(214, 164, 78, 0.22)');
    glass.addColorStop(0.55, 'rgba(70, 48, 22, 0.35)');
    glass.addColorStop(1, 'rgba(18, 12, 8, 0.72)');
    ctx.fillStyle = glass;
    ctx.fill();

    ctx.save();
    roundedRect(ctx, lx, ly, lw, lh, gh * 0.22);
    ctx.clip();
    drawHud(ctx, lx, ly, lw, lh, state, f.t, preview);
    ctx.restore();

    ctx.fillStyle = '#12161c';
    ctx.beginPath();
    const nx = x + gw / 2;
    const ny = y + gh - inset * 0.2;
    ctx.moveTo(nx - gh * 0.16, ny);
    ctx.quadraticCurveTo(nx, ny - gh * 0.22, nx + gh * 0.16, ny);
    ctx.lineTo(nx + gh * 0.22, y + gh - 2);
    ctx.lineTo(nx - gh * 0.22, y + gh - 2);
    ctx.fill();

    const heading = ((state.heading % 360) + 360) % 360;
    if (state.ui && f.t > state.nextUi) {
      state.nextUi = f.t + 100;
      setText(
        state.ui.text,
        `${heading.toFixed(0).padStart(3, '0')}°  ·  ${state.temp.toFixed(1)}°C  ·  ${state.wind.toFixed(1)} m/s`
      );
    }
    vignette(ctx, w, h);
  }

  function drawHud(ctx, x, y, w, h, state, t, preview) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let yy = y; yy < y + h; yy += 3) {
      ctx.fillRect(x, yy, w, 1);
    }
    const heading = ((state.heading % 360) + 360) % 360;
    const tapeH = Math.min(28, h * 0.22);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x, y, w, tapeH);
    const pxPerDeg = w / 70;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, tapeH);
    ctx.clip();
    const start = Math.floor((heading - 40) / 5) * 5;
    for (let d = start; d <= heading + 40; d += 5) {
      const sx = x + w / 2 + (d - heading) * pxPerDeg;
      const abs = ((d % 360) + 360) % 360;
      const major = abs % 15 === 0;
      ctx.strokeStyle = 'rgba(255, 214, 140, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, y + tapeH);
      ctx.lineTo(sx, y + tapeH - (major ? 10 : 6));
      ctx.stroke();
      if (major) {
        const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
        const label = names[abs] || String(abs);
        text(ctx, label, sx, y + 9, names[abs] ? '#ffe3a3' : 'rgba(255,220,160,0.75)', names[abs] ? 12 : 10, 'center');
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffe3a3';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + tapeH + 1);
    ctx.lineTo(x + w / 2 - 5, y + tapeH + 8);
    ctx.lineTo(x + w / 2 + 5, y + tapeH + 8);
    ctx.fill();

    const big = Math.max(16, Math.min(42, h * 0.34));
    text(ctx, 'TEMP', x + 12, y + tapeH + big * 0.55, 'rgba(255,214,150,0.7)', Math.max(9, big * 0.28));
    text(ctx, `${state.temp.toFixed(1)}°C`, x + 12, y + tapeH + big * 1.15, '#fff1d2', big);

    const cx = x + w - Math.max(36, w * 0.16);
    const cy = y + h * 0.58;
    const cr = Math.max(14, Math.min(28, h * 0.22));
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((state.windDir * Math.PI) / 180);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(0, -cr + 3);
    ctx.lineTo(4, cr * 0.45);
    ctx.lineTo(0, cr * 0.2);
    ctx.lineTo(-4, cr * 0.45);
    ctx.fill();
    ctx.restore();
    text(ctx, `${state.wind.toFixed(1)} m/s`, cx, cy + cr + 12, '#ffe3a3', Math.max(9, big * 0.28), 'center');

    const blink = preview || reducedQuery.matches ? 1 : 0.45 + 0.55 * Math.sin(t / 160);
    const by = y + h - Math.max(26, h * 0.16);
    ctx.fillStyle = `rgba(120, 255, 190, ${0.35 + 0.65 * Math.max(0, blink)})`;
    ctx.beginPath();
    ctx.arc(x + 18, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, 'RFID  TX', x + 26, by, 'rgba(210, 255, 226, 0.9)', 11, 'left');
    text(ctx, `${heading.toFixed(0).padStart(3, '0')}°`, x + w - 16, by, '#fff1d2', 12, 'right');
  }

  /* ---------- Lane-following car ---------- */

  function lanePoint(t) {
    const a = (((t % 1) + 1) % 1) * Math.PI * 2;
    const r = 1 + 0.18 * Math.sin(3 * a);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.74 };
  }

  function tangentAt(t) {
    const a = lanePoint(t);
    const b = lanePoint(t + 0.002);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const m = Math.hypot(dx, dy) || 1;
    return { x: dx / m, y: dy / m };
  }

  function normalAt(t) {
    const d = tangentAt(t);
    return { x: -d.y, y: d.x };
  }

  function projectToLane(point, hint) {
    let best = Infinity;
    let bestS = hint || 0;
    let bestN = 0;
    const scan = function (from, span, steps) {
      for (let i = 0; i <= steps; i++) {
        const s = from + (span * i) / steps;
        const c = lanePoint(s);
        const dx = point.x - c.x;
        const dy = point.y - c.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) {
          best = d2;
          bestS = s;
          const nrm = normalAt(s);
          bestN = dx * nrm.x + dy * nrm.y;
        }
      }
    };
    scan((hint || 0) - 0.15, 0.3, 48);
    if (best > 0.2) scan(0, 1, 200);
    return {
      s: ((bestS % 1) + 1) % 1,
      n: clamp(bestN, -0.62, 0.62)
    };
  }

  function makeCar(canvas, opts) {
    const preview = !!opts.preview;
    const state = {
      s: 0.08,
      n: preview ? 0.02 : 0.3,
      h: 0,
      grab: false,
      awakeUntil: 0,
      layout: null,
      _dt: 0
    };
    const tang = tangentAt(state.s);
    state.h = Math.atan2(tang.y, tang.x);
    let api = null;
    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        const L = state.layout;
        if (!L || p.x > L.worldRight) {
          if (type === 'up') state.grab = false;
          return;
        }
        if (type === 'down') {
          state.grab = true;
          placeCar(state, p);
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'move' && state.grab) {
          placeCar(state, p);
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up') {
          if (state.grab) poke(api, state, 4500);
          state.grab = false;
        }
      },
      render: function (f) { drawCar(f, state, preview); }
    });
    if (opts.toolbar) {
      const btn = opts.toolbar.querySelector('[data-reset]');
      const off = listen(btn, 'click', function () {
        state.s = 0.08;
        state.n = 0.3;
        const d = tangentAt(state.s);
        state.h = Math.atan2(d.y, d.x) - 0.55;
        poke(api, state, 4500);
      });
      const prev = api.destroy;
      api.destroy = function () { off(); prev(); };
    }
    return api;
  }

  function placeCar(state, p) {
    const L = state.layout;
    if (!L) return;
    const world = { x: (p.x - L.cx) / L.scale, y: (p.y - L.cy) / L.scale };
    const proj = projectToLane(world, state.s);
    state.s = proj.s;
    state.n = proj.n;
    const d = tangentAt(state.s);
    state.h = Math.atan2(d.y, d.x) - clamp(state.n, -0.45, 0.45) * 2.2;
  }

  function drawCar(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    if (f.animated && !state.grab) {
      const rate = preview ? 0.07 : 0.11;
      state.s += rate * state._dt;
      if (!preview) state.n *= Math.exp(-state._dt * 0.8);
      else state.n = 0.045 * Math.sin(f.t / 700);
      const tang = tangentAt(state.s);
      const aim = Math.atan2(tang.y, tang.x) - clamp(state.n, -0.45, 0.45) * 2.3;
      state.h += wrapAngle(aim - state.h) * Math.min(1, state._dt * 6);
    }
    backdrop(ctx, w, h, null, !preview);
    const panel = !preview && w >= 680;
    const worldRight = panel ? w * 0.66 : w;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i <= 80; i++) {
      const p = lanePoint(i / 80);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    }
    const pad = 28;
    const scale = Math.min((worldRight - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
    const cx = pad + (worldRight - pad * 2) / 2 - ((minX + maxX) / 2) * scale;
    const cy = h / 2 - ((minY + maxY) / 2) * scale;
    state.layout = { cx: cx, cy: cy, scale: scale, worldRight: worldRight };
    const toPx = function (p) { return { x: cx + p.x * scale, y: cy + p.y * scale }; };

    function strokeOffset(dist, color, width, dash) {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const t = i / 140;
        const base = lanePoint(t);
        const nrm = normalAt(t);
        const q = toPx({ x: base.x + nrm.x * dist, y: base.y + nrm.y * dist });
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      ctx.restore();
    }

    strokeOffset(0, '#1b2433', Math.max(18, scale * 0.34));
    strokeOffset(0.155, 'rgba(255,255,255,0.78)', 2);
    strokeOffset(-0.155, 'rgba(255,255,255,0.78)', 2);
    strokeOffset(0, 'rgba(245, 208, 110, 0.9)', 1.6, [7, 12]);

    const pos = {
      x: lanePoint(state.s).x + normalAt(state.s).x * state.n,
      y: lanePoint(state.s).y + normalAt(state.s).y * state.n
    };
    const car = toPx(pos);
    const center = toPx(lanePoint(state.s));
    if (Math.abs(state.n) > 0.03) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = `rgba(245, 196, 81, ${Math.min(0.85, Math.abs(state.n) * 2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(car.x, car.y);
      ctx.stroke();
      ctx.restore();
    }

    const len = Math.max(16, scale * 0.2);
    const wid = len * 0.52;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(state.h);
    ctx.fillStyle = '#111814';
    ctx.fillRect(-len * 0.34, -wid * 0.72, len * 0.18, wid * 0.22);
    ctx.fillRect(len * 0.12, -wid * 0.72, len * 0.18, wid * 0.22);
    ctx.fillRect(-len * 0.34, wid * 0.5, len * 0.18, wid * 0.22);
    ctx.fillRect(len * 0.12, wid * 0.5, len * 0.18, wid * 0.22);
    roundedRect(ctx, -len / 2, -wid / 2, len, wid, 4);
    ctx.fillStyle = '#2f9e44';
    ctx.fill();
    roundedRect(ctx, -len * 0.08, -wid * 0.32, len * 0.42, wid * 0.64, 3);
    ctx.fillStyle = '#14321c';
    ctx.fill();
    ctx.fillStyle = '#1b1f1c';
    ctx.fillRect(-2, -wid * 0.08, 3, -wid * 0.55);
    ctx.restore();

    if (panel) drawCarPanel(ctx, worldRight, w, h, state);
    else if (!preview) {
      text(ctx, `offset ${state.n.toFixed(2)}`, 14, h - 16, 'rgba(232,238,244,0.75)', 11);
    }
    vignette(ctx, w, h);
  }

  function drawCarPanel(ctx, left, w, h, state) {
    const x = left + 8;
    const pw = w - x - 14;
    ctx.save();
    roundedRect(ctx, x, 14, pw, h - 28, 14);
    ctx.fillStyle = 'rgba(6,10,16,0.72)';
    ctx.fill();
    text(ctx, 'PI CAMERA', x + 14, 32, 'rgba(214,224,234,0.6)', 10);
    const camX = x + 14;
    const camY = 44;
    const camW = pw - 28;
    const camH = Math.min(120, h * 0.28);
    roundedRect(ctx, camX, camY, camW, camH, 8);
    ctx.save();
    ctx.clip();
    const sky = ctx.createLinearGradient(0, camY, 0, camY + camH);
    sky.addColorStop(0, '#243044');
    sky.addColorStop(1, '#121820');
    ctx.fillStyle = sky;
    ctx.fillRect(camX, camY, camW, camH);
    const shift = clamp(-state.n, -0.5, 0.5) * camW * 0.85;
    const farY = camY + camH * 0.42;
    const farCx = camX + camW / 2 + shift * 0.15;
    const nearCx = camX + camW / 2 + shift;
    ctx.beginPath();
    ctx.moveTo(farCx - 12, farY);
    ctx.lineTo(farCx + 12, farY);
    ctx.lineTo(nearCx + camW * 0.62, camY + camH + 2);
    ctx.lineTo(nearCx - camW * 0.62, camY + camH + 2);
    ctx.fillStyle = '#2a2418';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(farCx - 12, farY);
    ctx.lineTo(nearCx - camW * 0.62, camY + camH);
    ctx.moveTo(farCx + 12, farY);
    ctx.lineTo(nearCx + camW * 0.62, camY + camH);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,208,110,0.9)';
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(farCx, farY);
    ctx.lineTo(nearCx, camY + camH);
    ctx.stroke();
    ctx.restore();

    text(ctx, 'KERNEL RESPONSE', x + 14, camY + camH + 22, 'rgba(214,224,234,0.6)', 10);
    const kernels = [
      [[0, 0, 1, 1, 0], [0, 1, 1, 0, 0], [1, 1, 0, 0, 0], [0, 1, 1, 0, 0], [0, 0, 1, 1, 0]],
      [[0, 1, 1, 1, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], [0, 1, 1, 1, 0]],
      [[0, 1, 1, 0, 0], [0, 0, 1, 1, 0], [0, 0, 0, 1, 1], [0, 0, 1, 1, 0], [0, 1, 1, 0, 0]]
    ];
    const act = [
      clamp(-state.n / 0.22, 0, 1),
      clamp(1 - Math.abs(state.n) / 0.18, 0, 1),
      clamp(state.n / 0.22, 0, 1)
    ];
    const cell = Math.min(9, (pw - 40) / 18);
    kernels.forEach(function (kernel, ki) {
      const ox = x + 16 + ki * (cell * 5 + 14);
      const oy = camY + camH + 34;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = `rgba(94, 234, 212, ${0.08 + kernel[r][c] * act[ki] * 0.9})`;
          ctx.fillRect(ox + c * cell, oy + r * cell, cell - 1.5, cell - 1.5);
        }
      }
      text(ctx, 'LCR'[ki], ox + cell * 2.5, oy + cell * 5 + 10, 'rgba(214,224,234,0.7)', 10, 'center');
    });

    const tang = tangentAt(state.s);
    const steer = wrapAngle(state.h - Math.atan2(tang.y, tang.x));
    const gy = h - 78;
    text(ctx, 'STEER', x + 14, gy, 'rgba(214,224,234,0.6)', 10);
    const gx = x + 78;
    ctx.beginPath();
    ctx.arc(gx, gy + 28, 26, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.translate(gx, gy + 28);
    ctx.rotate(clamp(steer, -0.7, 0.7));
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.restore();
    text(ctx, `${Math.round((steer * 180) / Math.PI)}°`, gx + 40, gy + 26, '#f4f7fb', 16);
    text(ctx, 'val MSE  69.9757', x + 14, h - 26, 'rgba(214,224,234,0.75)', 11);
    ctx.restore();
  }

  /* ---------- TRECC shelter ---------- */

  const FABRIC = {
    desert: '#c4a36a',
    green: '#5d6a46',
    arctic: '#e4e0d8'
  };

  function makeShelter(canvas, opts) {
    const preview = !!opts.preview;
    const state = {
      yaw: 0.62,
      deploy: preview ? 1 : 1,
      deployTarget: 1,
      color: 'desert',
      grab: false,
      awakeUntil: 0,
      _dt: 0
    };
    let api = null;
    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        if (type === 'down') {
          state.grab = true;
          state.grabX = p.x;
          state.grabYaw = state.yaw;
        } else if (type === 'move' && state.grab) {
          state.yaw = clamp(state.grabYaw + (p.x - state.grabX) * 0.006, -0.2, 1.2);
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up') state.grab = false;
      },
      render: function (f) { drawShelter(f, state, preview); }
    });
    if (opts.toolbar) {
      const offs = [];
      opts.toolbar.querySelectorAll('[data-color]').forEach(function (btn) {
        offs.push(listen(btn, 'click', function () {
          state.color = btn.dataset.color;
          opts.toolbar.querySelectorAll('[data-color]').forEach(function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          poke(api, state, 900);
        }));
      });
      const deployBtn = opts.toolbar.querySelector('[data-deploy]');
      offs.push(listen(deployBtn, 'click', function () {
        state.deployTarget = state.deployTarget > 0.5 ? 0 : 1;
        deployBtn.setAttribute('aria-pressed', state.deployTarget > 0.5 ? 'true' : 'false');
        deployBtn.textContent = state.deployTarget > 0.5 ? 'Deployed' : 'Stowed';
        poke(api, state, 2200);
      }));
      const prev = api.destroy;
      api.destroy = function () {
        offs.forEach(function (fn) { fn(); });
        prev();
      };
    }
    return api;
  }

  function drawShelter(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    if (f.animated) {
      const k = Math.min(1, state._dt * 3.2);
      state.deploy = lerp(state.deploy, state.deployTarget, k);
      if (preview) state.yaw = 0.55 + Math.sin(f.t / 1700) * 0.38;
    }
    backdrop(ctx, w, h, null, !preview);
    const L = 8;
    const D = 3.5;
    const H = 1.05 + state.deploy * 2.35;
    const yaw = state.yaw;
    const col = FABRIC[state.color] || FABRIC.desert;

    function project(x, y, z) {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xr = x * c - y * s;
      const yr = x * s + y * c;
      return { x: xr - yr, y: (xr + yr) * 0.52 - z, depth: xr + yr + z * 0.02 };
    }

    const faces = [];
    function addFace(verts, color, edge) {
      const pts = verts.map(function (v) { return project(v[0], v[1], v[2]); });
      const depth = pts.reduce(function (sum, p) { return sum + p.depth; }, 0) / pts.length;
      faces.push({ pts: pts, color: color, depth: depth, edge: edge });
    }

    addFace([[-0.35, -0.35, -0.2], [L + 0.35, -0.35, -0.2], [L + 0.35, D + 0.35, -0.2], [-0.35, D + 0.35, -0.2]], '#5c4a38');
    addFace([[-0.35, -0.35, -0.2], [L + 0.35, -0.35, -0.2], [L + 0.35, -0.35, 0], [-0.35, -0.35, 0]], '#4a3b2d');
    addFace([[0, 0, 0], [L, 0, 0], [L, D, 0], [0, D, 0]], shade('#6d6254', 0.85));
    addFace([[0, 0, 0], [L, 0, 0], [L, 0, H], [0, 0, H]], shade(col, 0.96), 'rgba(255,255,255,0.16)');
    addFace([[L, 0, 0], [L, D, 0], [L, D, H], [L, 0, H]], shade(col, 0.72));
    addFace([[L, D, 0], [0, D, 0], [0, D, H], [L, D, H]], shade(col, 0.84));
    addFace([[0, D, 0], [0, 0, 0], [0, 0, H], [0, D, H]], shade(col, 0.6));
    addFace([[0, 0, H], [L, 0, H], [L, D, H], [0, D, H]], shade(col, 1.12), 'rgba(255,255,255,0.28)');
    if (state.deploy > 0.72) {
      const m = 1.35;
      addFace([[m, m, H + 0.03], [L - m, m, H + 0.03], [L - m, D - 0.7, H + 0.03], [m, D - 0.7, H + 0.03]], '#1d2836', 'rgba(180,210,230,0.25)');
    }

    if (state.deploy > 0.55) {
      const doorH = Math.min(1.65, H * 0.7);
      addFace([[1.15, -0.05, 0.02], [2.45, -0.05, 0.02], [2.45, -0.05, doorH], [1.15, -0.05, doorH]], 'rgba(18, 22, 30, 0.55)', 'rgba(255,255,255,0.2)');
    }
    if (state.deploy < 0.45) {
      addFace([[0.4, -0.02, H + 0.01], [0.85, -0.02, H + 0.01], [0.85, D + 0.02, H + 0.01], [0.4, D + 0.02, H + 0.01]], '#2a241c');
      addFace([[L - 0.85, -0.02, H + 0.01], [L - 0.4, -0.02, H + 0.01], [L - 0.4, D + 0.02, H + 0.01], [L - 0.85, D + 0.02, H + 0.01]], '#2a241c');
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    faces.forEach(function (face) {
      face.pts.forEach(function (p) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      });
    });
    const person = project(L + 1.2, D * 0.42, 0);
    minX = Math.min(minX, person.x - 0.4);
    maxX = Math.max(maxX, person.x + 0.4);
    minY = Math.min(minY, person.y - 2);
    maxY = Math.max(maxY, person.y + 0.2);
    const pad = 20;
    const scale = Math.min((w - pad * 2) / (maxX - minX || 1), (h - pad * 2) / (maxY - minY || 1));
    const ox = w / 2 - ((minX + maxX) / 2) * scale;
    const oy = h / 2 + 10 - ((minY + maxY) / 2) * scale;

    const gnd = project(L / 2, D / 2, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(ox + gnd.x * scale, oy + gnd.y * scale + 10, L * scale * 0.34, Math.max(8, D * scale * 0.16), 0, 0, Math.PI * 2);
    ctx.fill();

    faces.sort(function (a, b) { return a.depth - b.depth; });
    faces.forEach(function (face) {
      ctx.beginPath();
      face.pts.forEach(function (p, i) {
        const px = ox + p.x * scale;
        const py = oy + p.y * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = face.color;
      ctx.fill();
      ctx.strokeStyle = face.edge || 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    drawPerson(ctx, ox + person.x * scale, oy + person.y * scale, scale);
    if (!preview) {
      const names = { desert: 'CARC TAN', green: 'GREEN', arctic: 'ARCTIC WHITE' };
      const mode = state.deploy > 0.85 ? 'DEPLOYED' : state.deploy < 0.15 ? 'STOWED' : 'MOVING';
      text(ctx, `${names[state.color]}  ·  ${mode}`, 16, h - 18, 'rgba(232,238,244,0.78)', 11);
    }
    vignette(ctx, w, h);
  }

  function drawPerson(ctx, x, y, s) {
    const h = 1.75 * s;
    if (h < 18) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, h * 0.16, h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d7dbe2';
    const leg = h * 0.065;
    ctx.fillRect(x - leg * 1.35, y - h * 0.42, leg, h * 0.42);
    ctx.fillRect(x + leg * 0.35, y - h * 0.42, leg, h * 0.42);
    roundedRect(ctx, x - h * 0.11, y - h * 0.8, h * 0.22, h * 0.4, h * 0.08);
    ctx.fillStyle = '#eceff3';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - h * 0.9, h * 0.072, 0, Math.PI * 2);
    ctx.fillStyle = '#f0d2bd';
    ctx.fill();
    ctx.fillStyle = '#f0c43a';
    roundedRect(ctx, x - h * 0.09, y - h * 1.0, h * 0.18, h * 0.07, 3);
    ctx.fill();
    ctx.fillRect(x - h * 0.13, y - h * 0.945, h * 0.26, h * 0.02);
    ctx.fillStyle = '#d5dbe3';
    ctx.fillRect(x + h * 0.1, y - h * 0.72, h * 0.09, h * 0.13);
    ctx.restore();
  }

  /* ---------- Tank treads ---------- */

  const TREAD = (function () {
    const teeth = 16;
    const straightLinks = 12;
    const spacing = 1;
    const L = straightLinks * spacing;
    const r = (teeth * spacing) / (2 * Math.PI);
    const arc = Math.PI * r;
    return {
      teeth: teeth,
      straightLinks: straightLinks,
      spacing: spacing,
      L: L,
      r: r,
      arc: arc,
      d3: 2 * L + arc,
      perim: 2 * L + 2 * arc,
      count: 2 * straightLinks + teeth
    };
  })();

  function pathPoint(dist) {
    const r = TREAD.r;
    const L = TREAD.L;
    const arc = TREAD.arc;
    const perim = TREAD.perim;
    let d = dist % perim;
    if (d < 0) d += perim;
    if (d < L) return { x: d, y: r, tx: 1, ty: 0, nx: 0, ny: 1 };
    d -= L;
    if (d < arc) {
      const a = Math.PI / 2 - d / r;
      return {
        x: L + r * Math.cos(a),
        y: r * Math.sin(a),
        tx: Math.sin(a),
        ty: -Math.cos(a),
        nx: Math.cos(a),
        ny: Math.sin(a)
      };
    }
    d -= arc;
    if (d < L) return { x: L - d, y: -r, tx: -1, ty: 0, nx: 0, ny: -1 };
    d -= L;
    const a = -Math.PI / 2 - d / r;
    return {
      x: r * Math.cos(a),
      y: r * Math.sin(a),
      tx: Math.sin(a),
      ty: -Math.cos(a),
      nx: Math.cos(a),
      ny: Math.sin(a)
    };
  }

  function makeTread(canvas, opts) {
    const preview = !!opts.preview;
    const state = {
      travel: 0.4,
      speed: preview ? 38 : 42,
      skirt: true,
      grab: false,
      awakeUntil: 0,
      ui: null,
      nextUi: 0,
      _dt: 0,
      map: null
    };
    let api = null;
    if (opts.toolbar) {
      state.ui = {
        speed: opts.toolbar.querySelector('[data-speed]'),
        skirt: opts.toolbar.querySelector('[data-skirt]'),
        text: opts.toolbar.querySelector('[data-speed-text]')
      };
      if (state.ui.skirt) state.skirt = state.ui.skirt.checked;
    }
    api = attach(canvas, {
      preview: preview,
      state: state,
      pointer: function (e, type, p) {
        if (!state.map) return;
        if (type === 'down') {
          state.grab = true;
          state.grabX = p.x;
          state.grabTravel = state.travel;
        } else if (type === 'move' && state.grab) {
          state.travel = state.grabTravel + (p.x - state.grabX) / state.map.scale;
          if (reducedQuery.matches) api.redraw();
        } else if (type === 'up') {
          if (state.grab) poke(api, state, 4000);
          state.grab = false;
        }
      },
      render: function (f) { drawTread(f, state, preview); }
    });
    if (state.ui) {
      const offs = [];
      offs.push(listen(state.ui.speed, 'input', function () {
        state.speed = Number(state.ui.speed.value);
        poke(api, state, 4000);
      }));
      offs.push(listen(state.ui.skirt, 'change', function () {
        state.skirt = state.ui.skirt.checked;
        poke(api, state, 800);
      }));
      const prev = api.destroy;
      api.destroy = function () {
        offs.forEach(function (fn) { fn(); });
        prev();
      };
    }
    return api;
  }

  function drawTread(f, state, preview) {
    const ctx = f.ctx;
    const w = f.w;
    const h = f.h;
    if (f.animated && !state.grab) {
      const rate = (state.speed / 100) * 7;
      state.travel += rate * state._dt;
    }
    backdrop(ctx, w, h, null, !preview);
    const r = TREAD.r;
    const L = TREAD.L;
    const modelW = L + r * 2 + 1.4;
    const modelH = r * 2 + 1.8;
    const margin = preview ? 10 : 26;
    const scale = Math.min((w - margin * 2) / modelW, (h - margin * 2) / modelH);
    const ox = w / 2 - (L / 2) * scale;
    const oy = h / 2 + (preview ? 0 : 8);
    state.map = { scale: scale };
    const X = function (x) { return ox + x * scale; };
    const Y = function (y) { return oy - y * scale; };

    ctx.save();
    ctx.strokeStyle = 'rgba(90, 78, 60, 0.55)';
    ctx.lineWidth = Math.max(2, scale * 0.08);
    ctx.beginPath();
    ctx.moveTo(X(-r * 0.3), Y(-r - 0.42));
    ctx.lineTo(X(L + r * 0.3), Y(-r - 0.42));
    ctx.stroke();
    ctx.restore();

    const rim = r * scale * 0.9;
    drawWheel(ctx, X(0), Y(0), rim, '#9aa4b0', state.travel / r);
    drawSprocketTeeth(ctx, X, Y, state.travel, scale);
    drawWheel(ctx, X(L), Y(0), rim, '#8b95a1', -state.travel / r);
    const roadR = r * 0.38;
    for (let i = 0; i < 3; i++) {
      const x = r * 1.55 + i * ((L - r * 3.1) / 2);
      drawWheel(ctx, X(x), Y(-r + roadR), roadR * scale, '#7e8792', state.travel / roadR);
    }

    for (let i = 0; i < TREAD.count; i++) {
      const p = pathPoint(i * TREAD.spacing + state.travel);
      drawShoe(ctx, p, X, Y, scale);
    }

    if (state.skirt) drawSkirt(ctx, X, Y, scale, L, r, preview);

    if (!preview && h > 220) {
      text(ctx, 'SPROCKET', X(0), Y(-r) + r * scale + 18, 'rgba(214,224,234,0.6)', 10, 'center');
      text(ctx, 'IDLER', X(L), Y(-r) + r * scale + 18, 'rgba(214,224,234,0.6)', 10, 'center');
    }
    if (state.ui && f.t > state.nextUi) {
      state.nextUi = f.t + 100;
      const rpm = Math.abs(state.speed) / 100 * 48;
      setText(state.ui.text, `${rpm.toFixed(0)} sprocket RPM`);
      if (state.ui.speed && document.activeElement !== state.ui.speed && !state.grab) {
        state.ui.speed.value = String(Math.round(state.speed));
      }
    }
    vignette(ctx, w, h);
  }

  function drawWheel(ctx, x, y, radius, color, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 2, 0, 0, radius);
    g.addColorStop(0, '#e6ebf1');
    g.addColorStop(0.55, color);
    g.addColorStop(1, '#3e4650');
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,24,30,0.8)';
    ctx.lineWidth = Math.max(1.5, radius * 0.08);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i * Math.PI) / 2) * radius * 0.72, Math.sin((i * Math.PI) / 2) * radius * 0.72);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#222831';
    ctx.fill();
    ctx.restore();
  }

  function drawSprocketTeeth(ctx, X, Y, travel, scale) {
    ctx.save();
    ctx.fillStyle = '#d5dbe3';
    for (let k = 0; k < TREAD.teeth; k++) {
      const a = -Math.PI / 2 + TREAD.d3 / TREAD.r - travel / TREAD.r - k * ((2 * Math.PI) / TREAD.teeth);
      const tip = TREAD.r * 1.02;
      const root = TREAD.r * 0.76;
      const spread = (Math.PI / TREAD.teeth) * 0.55;
      ctx.beginPath();
      ctx.moveTo(X(Math.cos(a - spread) * root), Y(Math.sin(a - spread) * root));
      ctx.lineTo(X(Math.cos(a - spread * 0.45) * tip), Y(Math.sin(a - spread * 0.45) * tip));
      ctx.lineTo(X(Math.cos(a + spread * 0.45) * tip), Y(Math.sin(a + spread * 0.45) * tip));
      ctx.lineTo(X(Math.cos(a + spread) * root), Y(Math.sin(a + spread) * root));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawShoe(ctx, p, X, Y, scale) {
  const sx = X(p.x + p.nx * 0.1);
  const sy = Y(p.y + p.ny * 0.1);
    const ang = Math.atan2(Y(p.y + p.ty) - Y(p.y), X(p.x + p.tx) - X(p.x));
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    const len = TREAD.spacing * 0.84 * scale;
    const th = 0.2 * scale;
    roundedRect(ctx, -len / 2, -th / 2, len, th, Math.min(4, th * 0.4));
    ctx.fillStyle = '#2c333c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.stroke();
    ctx.fillStyle = '#1a1f26';
    ctx.fillRect(-len * 0.32, -th * 0.15, len * 0.64, th * 0.45);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(X(p.x), Y(p.y), Math.max(2, scale * 0.07), 0, Math.PI * 2);
    ctx.fillStyle = '#d7dee6';
    ctx.fill();
  }

  function drawSkirt(ctx, X, Y, scale, L, r, preview) {
  const x = X(r * 0.35);
  const y = Y(r + 0.34);
  const w = (L - r * 0.7) * scale;
  const h = 0.48 * scale;
    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(196, 204, 214, 0.55)');
    g.addColorStop(0.4, 'rgba(120, 130, 142, 0.42)');
    g.addColorStop(1, 'rgba(40, 46, 54, 0.5)');
    roundedRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.stroke();
    if (!preview) {
      ctx.fillStyle = 'rgba(10,12,16,0.35)';
      const slots = 5;
      for (let i = 0; i < slots; i++) {
        const sx = x + w * (0.12 + i * 0.16);
        roundedRect(ctx, sx, y + h * 0.28, w * 0.08, h * 0.44, 3);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const makers = {
    bldc: makeBldc,
    pulse: makePulse,
    goggles: makeGoggles,
    car: makeCar,
    shelter: makeShelter,
    tread: makeTread
  };

  window.Viz = {
    mount: function (canvas, type, opts) {
      const make = makers[type];
      if (!make || !canvas) return { destroy: function () {}, redraw: function () {}, kick: function () {} };
      return make(canvas, opts || {});
    }
  };
})();
