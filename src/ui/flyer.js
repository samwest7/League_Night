// v0.60 machine "flyer" cards (Sam's Quick Play design 2): a deck you swipe through on Quick Play, the same card as the
// pop-up on the Machines screen, and the small machine card on Tonight. Markup is built in app.js (it needs the game's
// machines and boards); this is the look. A card flips over to its high scores like the shot cards do.
export function initFlyer() {
  if (typeof document === 'undefined' || document.getElementById('fly-css')) return;
  const st = document.createElement('style'); st.id = 'fly-css'; st.textContent = CSS; document.head.appendChild(st);
}

const CSS = `
.fly .fin{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,.7,.3,1)}
.fly.flipped .fin{transform:rotateY(180deg)}
.fly .ffront,.fly .fback{position:absolute;inset:0;border-radius:18px;border:3px solid #1d2340;box-shadow:0 6px 0 #1d2340;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;box-sizing:border-box}
.fly .fback{background:#120806;transform:rotateY(180deg);color:#fff3d6;padding:12px 14px;visibility:hidden}
.fly.flipped .fback{visibility:visible}
.fly.flipped .ffront{visibility:hidden;transition:visibility 0s .25s}
/* the back: the machine's high scores in LED digits */
.fly .fbh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-right:2px}
.fly .fbh b{font:400 15px/1.2 Bungee,'Alfa Slab One',sans-serif;letter-spacing:1px;color:#ffe08a;font-weight:400}
.fly .fbh small{font:700 10px/1.2 var(--fb);color:#d9d0bd;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fly .fbt{display:flex;gap:4px;margin:7px 0 6px}
.fly .fbt button{flex:1;font:700 11px/1 var(--fb);padding:6px 0;min-height:28px;border-radius:6px;border:1.5px solid #fff3d655;background:none;color:#e6dcc6;cursor:pointer;box-shadow:none;margin:0}
.fly .fbt button[aria-selected=true]{border-color:#ffe08a;color:#1d2340;background:#ffe08a}
.fly .fbl{list-style:none;margin:0;padding:0;flex:1 1 auto;min-height:0;overflow:hidden}
.fly .fbl li{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 4px;border-bottom:1px dashed #fff3d633;font:400 13px/1.2 DSEG7,monospace;color:#ff7a59;text-shadow:0 0 6px #ff3b3088}
.fly .fbl li span{font:800 12px/1.2 var(--fb);color:#fff3d6;text-shadow:none;letter-spacing:1px}
.fly .fbl li.gc{color:#ffd45a;text-shadow:0 0 6px #ffb300}.fly .fbl li.gc span::before{content:'GC ';color:#ffd45a}
.fly .fbl li.top{color:#ffd45a;text-shadow:0 0 6px #ffb300}
.fly .fbl li.me{background:#ffe08a1f;border-radius:6px}
.fly .fbl li.ph{opacity:.4}
.fly .fbl .fbn{font:600 12px/1.35 var(--fb);color:#e6dcc6;text-shadow:none;padding:8px 2px;border:0;display:block}
.fly .fbm{display:flex;justify-content:space-between;align-items:center;gap:6px;font:700 12px/1.2 var(--fb);padding-top:8px;margin-right:2px}
.fly .fbm .fbfull{font:700 12px var(--fb);color:#ffe08a;text-decoration:underline;background:none;border:0;padding:6px 0;cursor:pointer;box-shadow:none;margin:0;white-space:nowrap}
.fly .fback .fhb{position:static;align-self:flex-end;margin:6px 0 0;border:0;cursor:pointer;pointer-events:auto;box-shadow:none;color:#d9d0bd;background:#fff3d61a}
/* the deck: one card in the middle, neighbours peeking either side */
.fdeck{position:relative;display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:6px 0 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch;box-sizing:border-box;align-items:center}
.fdeck::-webkit-scrollbar{display:none}
/* spacers so the first and last cards can sit in the middle (a flex basis is a share of the deck's own width) */
.fdots{display:flex;gap:5px;justify-content:center;flex:none;min-height:7px}
.fdots i{width:7px;height:7px;border-radius:9px;background:#fff8e866;transition:width .2s}
.fdots.many{gap:3px}.fdots.many i{width:5px;height:5px}
.fdots i.on{background:#ffe08a;width:18px}
.c-slot.rnd.glow{border-color:#e0a21b;box-shadow:0 0 0 3px #ffc94a,0 0 16px #ffc94a}.c-slot.rnd.glow .gl{background:repeating-linear-gradient(135deg,#2a1b3d 0 8px,#231633 8px 16px)}.c-slot.rnd.glow .gc{color:#8a5a00;font-weight:700}
/* v0.61: Grand Champion scores in the machine's own era display (gcHtml) */
.gce{display:inline-flex;align-items:baseline;white-space:nowrap;line-height:1.25;border-radius:4px;padding:1px 5px;vertical-align:middle;letter-spacing:0;font-style:normal}
.gce-ss{font-family:DSEG7,monospace;color:#ff5a3c;text-shadow:0 0 6px rgba(255,59,48,.85);background:#170707}
.gce-dmd{font-family:'Courier New',monospace;font-weight:700;color:#ffac45;text-shadow:0 0 5px rgba(255,172,69,.6);background:#140b05 radial-gradient(rgba(255,172,69,.12) 1px,transparent 1.2px) 0 0/3px 3px}
.gce-modern{font-family:var(--fb);font-weight:800;color:#fff;background:linear-gradient(180deg,#0f4a80,#0b3157)}
.gce-em{gap:1px;padding:0;background:none}
.gce-em i{font-family:var(--fs);font-style:normal;color:#1d2340;background:#f3e6c4;border-radius:2px;min-width:.82em;text-align:center;line-height:1.35;box-shadow:inset 0 3px 3px -2px rgba(35,18,5,.55),inset 0 -3px 3px -2px rgba(35,18,5,.55)}
.gce-em .sgd,.gce-em .sgu{color:inherit}
.gce-em .rc{flex:none;width:.34em;font:800 1em/1 var(--fb);color:#c9a75a;text-align:center;transform:translateY(.18em)}
/* v0.61: short scores on 7-segment digits: the dot and the unit letter in the UI font (DSEG7 can't draw letters; its dot is a hairline) */
.sgd,.sgu{font-family:var(--fb);font-weight:800;font-style:normal;font-size:1.08em;line-height:1;color:inherit;text-shadow:inherit;letter-spacing:0}
.sgd{margin:0 .5px}.sgu{margin-left:2px}
@media (prefers-reduced-motion:reduce){.fly,.fly .fin,.fdots i{transition:none!important}.fly.flipped .ffront{transition:none!important}}
`;
