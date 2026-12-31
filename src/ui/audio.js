// One shared AudioContext for the whole game (Sam, Dec 24: "the very first click after a couple of minutes
// away is much louder, and it can get past my phone's volume").
//
// What caused it: the game had up to five separate AudioContexts (game sounds, kit sounds, chimes, the
// opening, the EM reels), and the kit made a brand new mixer (gain, compressor, reverb) for every single
// sound. After a few minutes away the browser suspends the contexts; the next tap resumed one and played
// straight into ctx.destination at full level, with the new mixer's compressor not yet engaged and the
// sound scheduled against a clock that was frozen while suspended. On iOS, Web Audio also plays as
// "playback" by default, which ignores the silent switch.
//
// Now: one context, one master gain (and one gentle limiter) that everything goes through. The master
// fades in over 120 ms every time the context starts or comes back, sounds asked for while it is waking
// are played once it is running (timed from the fresh clock), the page suspends audio itself when it is
// hidden, and the audio session is "ambient" where the browser supports it, so iOS respects the silent
// switch and the ringer volume.
//
// LN-108 (Sam's Dec 29 playtest): a friend who joined on an iPhone heard no flip sounds and only a single bell per objective,
// while the host heard everything. iPhone Safari only lets a page start (or restart) sound from inside a tap. The host's first
// sound nearly always comes from a tap (Start, a flip), but a guest's first sounds arrive from the server, outside any tap. Those
// asked the context to wake outside a tap, iOS can leave that request waiting, and while it waited withAudio never asked again,
// not even from the guest's own flips. The same could happen each time the app came back from the background.
// Now every tap (touchend, pointerup, click, a key) wakes the audio right there if it isn't running, with the one-frame silent
// sound iOS wants before it really unlocks, and it replaces any stale wake request. A sound asked for while the audio is asleep
// waits a moment for it to wake; if nothing wakes it by then the sound is dropped, so a pile of old sounds never plays at once
// on the next tap.

import { reportErr } from './report.js';

let ctx = null, master = null, kit = null, waking = null, up = false, queue = [];
const WAIT_MS = 600; // a sound waits this long for the audio to wake, then it is dropped
const AC = () => window.AudioContext || window.webkitAudioContext;

export function audioCtx() {
  if (ctx) return ctx;
  const A = AC(); if (!A) return null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
  try {
    ctx = new A();
    master = ctx.createGain(); master.gain.value = 0;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 6; lim.attack.value = 0.001; lim.release.value = 0.15;
    master.connect(lim); lim.connect(ctx.destination);
    document.addEventListener('visibilitychange', () => {
      if (!ctx || !document.hidden || ctx.state !== 'running') return;
      down(); ctx.suspend().catch(() => {});
    });
    // v0.51 fix (Sam: menu chimes went silent after the end-of-game screen while the opening still had sound):
    // the opening's kit resumes the shared context itself, so withAudio saw it "running" and never faded the master
    // back up after a suspend, and everything through the master stayed at 0. Now the master follows the context's
    // own state, whoever wakes it: down whenever it stops running, faded up whenever it runs again.
    ctx.addEventListener && ctx.addEventListener('statechange', () => { if (ctx.state === 'running') { fadeIn(); flush(); } else down(); });
    if (ctx.state === 'running') fadeIn();
  } catch (e) { ctx = null; }
  return ctx;
}
export function audioOut() { audioCtx(); return master; }
function fadeIn() { if (up) return; up = true; const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(0, t); master.gain.linearRampToValueAtTime(1, t + 0.12); }
function down() { up = false; const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(0, t); }
// for the walkthroughs: is the context running and the master up?
export function audioState() { return ctx ? { state: ctx.state, up, gain: master.gain.value } : null; }

// Run fn(ctx) now if audio is running; if it is suspended (first tap, or back after a while) wake it with
// the master faded down and run fn once it is running, so nothing plays against a stale clock. A sound still
// waiting after WAIT_MS is dropped (LN-108).
export function withAudio(fn) {
  const c = audioCtx(); if (!c) return;
  if (c.state === 'running') { fadeIn(); run(fn); return; }
  queue.push({ fn, t: performance.now() }); if (queue.length > 12) queue.shift();
  if (!waking) wake(c);
}
function run(fn) { try { fn(ctx); } catch (e) { reportErr('audio', e); } }
function flush() {
  if (!ctx || ctx.state !== 'running' || !queue.length) return;
  const now = performance.now(), q = queue; queue = []; fadeIn();
  for (const e of q) if (now - e.t <= WAIT_MS) run(e.fn);
}
function wake(c) {
  const p = c.resume().then(() => { if (waking === p) waking = null; if (c.state === 'running') { fadeIn(); flush(); } }, () => { if (waking === p) waking = null; });
  waking = p; return p;
}

// LN-108: every tap wakes sleeping audio from inside the tap, which is the only place iPhone Safari allows it.
// Only once the game has made its audio (never just for a tap), and not with Sound off in Settings.
function soundOff() { try { const v = localStorage.getItem('ln_settings'); return !!(v && JSON.parse(v).sound === false); } catch (e) { return false; } }
function unlock() {
  const c = ctx; if (!c || c.state === 'running' || document.hidden || soundOff()) return;
  try { const b = c.createBuffer(1, 1, c.sampleRate), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
  wake(c); // replaces a wake request that iOS left waiting
}
if (typeof window !== 'undefined') for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });

// The kit's machine sounds, through the shared master, with one mixer reused for every sound.
export function kitMixer() { const c = audioCtx(); if (!c || !window.LeagueNightOpening) return null; return kit || (kit = window.LeagueNightOpening.sound(c, master)); }
export function playKit(name, delay) {
  withAudio((c) => { const k = kitMixer(), ev = window.LeagueNightOpening && window.LeagueNightOpening.game[name]; if (k && ev) k.run(ev, c.currentTime + (delay || 0.03)); });
}
export function playKitCues(cues, delay) { withAudio((c) => { const k = kitMixer(); if (k) k.run(cues, c.currentTime + (delay || 0.03)); }); }

// Anything that still calls the kit's playSound(ctx, name) goes through the shared mixer too.
function patchKit() { try { if (window.LeagueNight && !window.LeagueNight.__shared) { window.LeagueNight.playSound = (_c, name) => { playKit(name); return kit; }; window.LeagueNight.__shared = true; } } catch (e) {} }
patchKit(); if (typeof window !== 'undefined') window.addEventListener('DOMContentLoaded', patchKit);
