/* EM score reels for League Night.
   Each digit is a cream drum that steps one number per pulse, like a real score reel: a solenoid kicks it,
   it overshoots a hair and settles. Carries kick the next drum. Big adds speed the pulses up (the score
   motor running flat out). Optional chimes per place (10s high, 100s middle, 1000s low), synthesised.

   const r = EMReels.create(el, { digits: 6, fixed: 1, h: 26, w: 18 });
   r.setScore(units, unitScale)          // animate to the new score (units * unitScale points)
   r.setScore(units, unitScale, { instant: true })
   r.add(units, unitScale)               // same as setScore(current + units)
   await r.bonusCount({ bonus: 12, mult: 2, unitScale: 1000, step: 1, onStep })   // ladder count into the score
   r.idle()                              // promise: resolves when every pulse has landed
   EMReels.sound.enable(ctx?)            // call from a real tap; reuses the game's AudioContext if given
   EMReels.sound.muted = false; EMReels.sound.chimes = true;

   No dependencies. Fonts: Alfa Slab One. Reduced motion: drums jump straight to the new number (one clack). */
(function () {
  const reduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || EMReels.forceReduce;

  // ---------- sound ----------
  const sound = {
    ctx: null, muted: true, chimes: true, scroll: false, out: null, nb: null,
    enable(ctx, dest) {
      try {
        this.ctx = ctx || this.ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (dest) this.dest = dest; // the game's shared master (src/ui/audio.js)
        if (!this.out) {
          const c = this.ctx, g = c.createGain(), cp = c.createDynamicsCompressor();
          g.gain.value = 0.7; cp.threshold.value = -14; cp.ratio.value = 5; g.connect(cp); cp.connect(this.dest || c.destination); this.out = g;
          const sr = c.sampleRate, b = c.createBuffer(1, sr * 0.5, sr), d = b.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
        }
      } catch (e) { this.ctx = null; }
    },
    ok() { return this.ctx && !this.muted && this.ctx.state === 'running'; },
    env(t, g, d) { const v = this.ctx.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.003); v.gain.exponentialRampToValueAtTime(0.0001, t + d); v.connect(this.out); return v; },
    osc(t, type, f0, f1, d, g) { const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(this.env(t, g, d)); o.start(t); o.stop(t + d + 0.05); },
    noise(t, d, g, f, q) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q || 1; n.buffer = this.nb; n.connect(b); b.connect(this.env(t, g, d)); n.start(t, Math.random() * 0.4); n.stop(t + d + 0.02); },
    // one reel step: the solenoid's thunk plus the drum's click against its stop
    clack(place, t) {
      if (!this.ok()) return; t = t || this.ctx.currentTime; const j = 0.94 + Math.random() * 0.12;
      this.osc(t, 'sine', 150 * j, 58 * j, 0.045, 0.32);
      this.noise(t, 0.018, 0.22, 2300 * j, 1.4);
      this.noise(t + 0.012, 0.012, 0.12, 4200 * j, 2);
    },
    // option to compare (Sam): the dry chick of a reel's ratchet advancing, instead of the solenoid's thunk
    chick(place, t) {
      if (!this.ok()) return; t = t || this.ctx.currentTime; const j = 0.92 + Math.random() * 0.16;
      this.noise(t, 0.007, 0.45, 5200 * j, 3.5); // louder so the chick-chick reads over the chimes
      this.noise(t + 0.004, 0.01, 0.22, 2600 * j, 2.2);
      this.osc(t, 'square', 1900 * j, 1400 * j, 0.012, 0.04);
    },
    // ring n chimes in a row (one for a flip, a short run for objectives and multiballs)
    ring(n, place) { if (!this.ok() || !this.chimes) return; const t0 = this.ctx.currentTime; for (let i = 0; i < n; i++) this.chime(place == null ? (i % 3) : place, t0 + i * 0.16); },
    step(place, t) { if (this.scroll) this.chick(place, t); else this.clack(place, t); },
    // EM chime box: three bars, 10s, 100s and 1000s
    chime(place, t) {
      if (!this.ok() || !this.chimes) return; t = t || this.ctx.currentTime;
      const f = [1568, 1175, 784][Math.min(2, Math.max(0, place))];
      const k = this.scroll ? 0.3 : 1; this.osc(t, 'sine', f, f, 1.1, 0.16 * k); this.osc(t, 'sine', f * 2.76, f * 2.76, 0.35, 0.05 * k); this.osc(t, 'triangle', f / 2, f / 2, 0.25, 0.03 * k);
    },
    knock(t) { if (!this.ok()) return; t = t || this.ctx.currentTime; this.osc(t, 'sine', 90, 40, 0.25, 0.6); this.noise(t, 0.06, 0.4, 600, 0.7); },
    bell(t) { if (!this.ok()) return; t = t || this.ctx.currentTime; for (let i = 0; i < 4; i++) { this.osc(t + i * 0.07, 'sine', 980, 980, 0.5, 0.12); this.osc(t + i * 0.07, 'sine', 2700, 2700, 0.18, 0.04); } },
  };

  // ---------- one drum ----------
  const backOut = (k) => { const c1 = 0.9, c3 = c1 + 1, x = k - 1; return 1 + c3 * x * x * x + c1 * x * x; };
  function makeDrum(h) {
    const el = document.createElement('span'); el.className = 'emr-d';
    const s = document.createElement('span'); s.className = 'emr-s';
    s.innerHTML = '0123456789'.split('').concat('0').map((d) => '<i>' + d + '</i>').join('');
    el.appendChild(s);
    return { el, s, n: 0, from: 0, to: 0, t0: 0, dur: 1, cur: 0, h, fast: false };
  }

  let loopOn = false; const live = new Set();
  function frame(now) {
    for (const r of live) r._frame(now);
    if (live.size) requestAnimationFrame(frame); else loopOn = false;
  }
  const kick = (r) => { live.add(r); if (!loopOn) { loopOn = true; requestAnimationFrame(frame); } };

  function create(host, o) {
    o = Object.assign({ digits: 6, fixed: 1, h: 26, w: 18, step: 115, fast: 45, carryLag: 35 }, o || {});
    host.classList.add('emr'); host.innerHTML = ''; host.setAttribute('role', 'img');
    host.style.setProperty('--h', o.h + 'px'); host.style.setProperty('--w', o.w + 'px');
    const drums = []; // drums[0] is the lowest place that moves
    for (let i = 0; i < o.digits; i++) drums.unshift(makeDrum(o.h));
    for (const d of drums.slice().reverse()) host.appendChild(d.el);
    // fixed zeros: painted on, never move (most EMs scored in 10s)
    const fixedD = []; for (let i = 0; i < o.fixed; i++) { const z = makeDrum(o.h); z.el.classList.add('emr-fixed'); host.appendChild(z.el); fixedD.push(z); }
    // v0.61 (Sam's option A): a cream comma painted between reel groups every 3 places from the right (counting the fixed zeros),
    // shown only when the drum to its left shows (no comma before missing leading drums)
    const commas = []; // {el, d: the drum on its left}
    if (o.commas !== false) for (let i = 0; i < drums.length; i++) { const place = i + o.fixed; if (place > 0 && place % 3 === 0) { const c = document.createElement('span'); c.className = 'emr-c'; c.textContent = ','; c.setAttribute('aria-hidden', 'true'); drums[i].el.after(c); commas.push({ el: c, d: drums[i] }); } }
    const paintC = () => { for (const c of commas) c.el.classList.toggle('emr-blank', !!c.d.blank); };
    if (o.wear != null) { // deterministic per seed. Sam: wear is per printed digit, like a real reel: only the 3 on one drum is faded or scuffed, the rest of that drum is fine
      let h = (o.wear >>> 0) || 1; const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
      drums.concat(fixedD).forEach((d) => {
        const cells = d.s.children; // 0..9 then a second 0 for the roll-over
        if (rnd() < 0.34) { // about one drum in three has one worn digit
          const dg = Math.floor(rnd() * 10), kind = 1 + Math.floor(rnd() * 3);
          [dg].concat(dg === 0 ? [10] : []).forEach((i) => { const c = cells[i]; if (!c) return; c.classList.add('emr-f' + kind); c.style.setProperty('--fx', ((rnd() - 0.5) * 2.4).toFixed(1) + 'px'); c.style.setProperty('--fa', (8 + rnd() * 50).toFixed(0) + '%'); });
        }
        if (rnd() < 0.07) { d.el.classList.add('emr-w1'); d.el.style.setProperty('--wy', ((rnd() - 0.5) * 2.4).toFixed(1) + 'px'); } // now and then a drum sits a hair off
      });
    }
    const R = {
      shown: 0,       // number on the drums once every pulse lands (without fixed zeros)
      target: 0,
      queue: [],      // pending pulses: place indexes
      busy: null, resolves: [],
      get value() { return this.shown * Math.pow(10, o.fixed); },
      label() { host.setAttribute('aria-label', (this.target * Math.pow(10, o.fixed)).toLocaleString('en-US') + ' points'); },
      _paint(d) { d.s.style.transform = 'translate3d(0,' + (-(((d.cur % 10) + 10) % 10) * d.h).toFixed(2) + 'px,0)'; },
      _frame(now) {
        let moving = false;
        for (const d of drums) {
          if (d.cur === d.to) continue;
          const k = Math.min(1, (now - d.t0) / d.dur);
          d.cur = k >= 1 ? d.to : d.from + (d.to - d.from) * backOut(k);
          this._paint(d); if (k < 1) moving = true;
          const f = d.dur < 70; if (f !== d.fast) { d.fast = f; d.s.classList.toggle('emr-blur', f); }
        }
        if (!moving) { live.delete(this); for (const d of drums) if (d.fast) { d.fast = false; d.s.classList.remove('emr-blur'); } }
      },
      _step(place, dur) {
        const d = drums[place]; if (!d) return; // overflow past the top drum just rolls over, like the real thing
        const now = performance.now();
        d.from = d.cur; d.to = d.to + 1; d.t0 = now; d.dur = dur;
        const was = d.n; d.n = (d.n + 1) % 10; if (d.blank) { d.blank = false; d.el.classList.remove('emr-blank'); paintC(); }
        kick(this);
        if (was === 9) setTimeout(() => this._step(place + 1, dur), o.carryLag);
      },
      _pump() {
        if (this.busy || !this.queue.length) { if (!this.queue.length && !this.busy) { const r = this.resolves; this.resolves = []; r.forEach((f) => f()); } return; }
        const place = this.queue.shift();
        // v0.56 (Sam): every update lands within its time budget: the pulses spread over what's left of it
        const n = this.queue.length + 1, left = Math.max(0, (this.due || 0) - performance.now());
        const dt = Math.max(o.fast, Math.min(o.step, Math.floor(left / n)));
        this._step(place, Math.min(dt * 0.9, 120));
        sound.step(place);
        this.busy = setTimeout(() => { this.busy = null; this._pump(); }, dt);
      },
      _snap(v) {
        this.queue = []; clearTimeout(this.busy); this.busy = null;
        let x = v; const nd = v > 0 ? String(v).length : 1; // a 0 score shows one drum
        drums.forEach((d, i) => { const dg = x % 10; x = Math.floor(x / 10); d.n = dg; d.cur = d.to = d.from = dg; this._paint(d); d.blank = i >= nd; d.el.classList.toggle('emr-blank', d.blank); }); paintC();
        this.shown = v;
        const r = this.resolves; this.resolves = []; r.forEach((f) => f());
      },
      setScore(units, unitScale, opt) {
        const pts = Math.round(units * (unitScale || 1)), v = Math.floor(pts / Math.pow(10, o.fixed));
        const cap = Math.pow(10, o.digits);
        this.target = v; this.label();
        const pend = this.queue.length, base = this.shown;
        if ((opt && opt.instant) || v < base || v - base >= cap || reduce()) {
          if (v !== base && !(opt && opt.instant) && reduce()) sound.step(0);
          this._snap(((v % cap) + cap) % cap); return this.idle();
        }
        // one pulse per count on each drum, low places first; the drums carry on their own
        const pulsesOf = (diff) => { const out = []; let p = 0; while (diff > 0) { const dg = diff % 10; for (let i = 0; i < dg; i++) out.push(p); diff = Math.floor(diff / 10); p++; } return out; };
        // v0.56 (Sam): a score update finishes in about 1.5 s at most, and one arriving mid-roll merges into it (new deadline,
        // same queue). Too many pulses to fit: the drums jump close to the target and only the last few steps roll.
        this.due = performance.now() + (o.budget || 1400);
        const pulses = pulsesOf(v - base), fit = Math.floor((o.budget || 1400) / o.fast) - 2;
        if (pend + pulses.length > fit) {
          const disp = drums.reduce((a, d, i) => a + d.n * Math.pow(10, i), 0), k = Math.max(0, Math.min(v - disp, 45));
          const resolves = this.resolves; this.resolves = []; this._snap(v - k); this.resolves = resolves; sound.step(1);
          this.queue = pulsesOf(k);
        } else this.queue.push(...pulses);
        // v0.61: a drum the pulses never reach (a 0 inside the new score, e.g. 2,346,070 from 0) shows its 0 instead of staying hidden
        { const nd = String(v).length; let ch = false; drums.forEach((d, i) => { if (i < nd && d.blank) { d.blank = false; d.el.classList.remove('emr-blank'); ch = true; } }); if (ch) paintC(); }
        this.shown = v; if (!this.busy) this._pump();
        return this.idle();
      },
      add(units, unitScale) { return this.setScore(this.target * Math.pow(10, o.fixed) / (unitScale || 1) + units, unitScale); },
      idle() { return new Promise((res) => { if (!this.queue.length && !this.busy) res(); else this.resolves.push(res); }); },
      // End-of-ball bonus: the ladder counts down one step at a time while the reels take it in.
      async bonusCount({ bonus, mult = 1, unitScale = 1, step = 1, onStep, pace = 170 }) {
        let left = bonus; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        while (left > 0) {
          const s = Math.min(step, left); left -= s;
          for (let m = 0; m < mult; m++) {
            if (onStep) onStep(left, m);
            this.add(s, unitScale); await this.idle(); await wait(reduce() ? 0 : pace * 0.45);
          }
        }
        if (onStep) onStep(0, -1);
      },
      destroy() { live.delete(this); clearTimeout(this.busy); host.innerHTML = ''; },
    };
    R._snap(0); R.label();
    return R;
  }

  const css = `.emr{display:inline-flex;gap:2px;align-items:center}
.emr-d{position:relative;display:block;width:var(--w);height:var(--h);overflow:hidden;border-radius:3px;background:linear-gradient(#cdbf9f,#fbf3df 22%,#fff9ea 50%,#fbf3df 78%,#cdbf9f);contain:strict}
.emr-d::after{content:'';position:absolute;inset:0;border-radius:3px;pointer-events:none;box-shadow:inset 0 5px 4px -3px rgba(35,18,5,.62),inset 0 -5px 4px -3px rgba(35,18,5,.62),inset 1px 0 0 rgba(255,255,255,.5),inset -1px 0 0 rgba(0,0,0,.12)}
.emr-s{position:absolute;left:0;right:0;top:0;will-change:transform}
.emr-s i{display:block;height:var(--h);font:400 calc(var(--h) * .7)/var(--h) 'Alfa Slab One',serif;font-style:normal;text-align:center;color:#1d2340}
.emr-blur i{text-shadow:0 calc(var(--h) * -.22) 0 rgba(29,35,64,.28),0 calc(var(--h) * .22) 0 rgba(29,35,64,.28)}
.emr-fixed .emr-s i{color:#1d2340}
.emr-c{display:inline-block;flex:none;width:5px;margin:0 -1px;color:#fff3d6;font:800 calc(var(--h) * .62)/1 Jost,sans-serif;transform:translateY(calc(var(--h) * .24));text-align:center}
.emr-blank{display:none} /* Sam: no leading zeros and no blank drums: only as many drums as the score has digits */
.emr-w1 .emr-s{top:var(--wy,1px)}
.emr-s i.emr-f1{color:#5d5f70;opacity:.62} /* faded ink */
.emr-s i.emr-f2{-webkit-mask-image:linear-gradient(100deg,#000 var(--fa,30%),rgba(0,0,0,.35) calc(var(--fa,30%) + 12%),#000 calc(var(--fa,30%) + 26%));mask-image:linear-gradient(100deg,#000 var(--fa,30%),rgba(0,0,0,.35) calc(var(--fa,30%) + 12%),#000 calc(var(--fa,30%) + 26%))} /* a scuff across the digit */
.emr-s i.emr-f3{transform:translateX(var(--fx,1px));color:#2a2f4d} /* printed a touch off */`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const EMReels = window.EMReels = { create, sound, forceReduce: false };
})();
