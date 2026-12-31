// v0.60 machine "flyer" cards (Sam's Quick Play design 2): a deck you swipe through on Quick Play, the same card as the
// pop-up on the Machines screen, and the small machine card on Tonight. Markup is built in app.js (it needs the game's
// machines and boards); this is the look. A card flips over to its high scores like the shot cards do.
export function initFlyer() {
  if (typeof document === 'undefined' || document.getElementById('fly-css')) return;
  const st = document.createElement('style'); st.id = 'fly-css'; st.textContent = CSS; document.head.appendChild(st);
}

const CSS = `
.fly{--fw:270px;flex:none;width:var(--fw);height:100%;max-height:440px;scroll-snap-align:center;perspective:1200px;transform:scale(.92);opacity:.7;transition:transform .2s,opacity .2s;position:relative}
.fly.on{transform:none;opacity:1}
.fly .fin{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,.7,.3,1)}
.fly.flipped .fin{transform:rotateY(180deg)}
.fly .ffront,.fly .fback{position:absolute;inset:0;border-radius:18px;border:3px solid #1d2340;box-shadow:0 6px 0 #1d2340;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;box-sizing:border-box}
.fly.on .ffront,.fly.on .fback{box-shadow:0 6px 0 #1d2340,0 0 0 4px #ffe08a}
.fly .ffront{background:#fff8e8}
.fly .fback{background:#120806;transform:rotateY(180deg);color:#fff3d6;padding:12px 14px;visibility:hidden}
.fly.flipped .fback{visibility:visible}
.fly.flipped .ffront{visibility:hidden;transition:visibility 0s .25s}
.fly .fa{flex:1 1 auto;min-height:104px;position:relative;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 40%,var(--mc,#3a7bd5) 0,#120806 72%)}
.fly .fa svg{height:calc(100% - 22px);max-height:232px;width:auto;position:relative;z-index:0;margin-bottom:-6px;filter:drop-shadow(0 0 12px #000a)}
.fly .fera{position:absolute;z-index:2;left:10px;top:10px;font:800 10px/1.2 Barlow,sans-serif;letter-spacing:1.5px;color:#1d2340;background:#ffe08a;padding:3px 7px;border-radius:5px;text-transform:uppercase}
.fly .fera.new{background:#c9321f;color:#fff8e8}
.fly .fgc{position:absolute;z-index:2;right:10px;top:9px;text-align:right;font:700 10px/1.25 Jost,sans-serif;color:#fff3d6;letter-spacing:.5px}
.fly .fgc b{display:block;margin:2px 0 1px;font-weight:400}
.fly .fhint{position:absolute;right:9px;bottom:8px;z-index:3;font:700 10.5px/1 Jost,sans-serif;letter-spacing:.3px;color:#fff3d6;background:#120806b3;border-radius:99px;padding:4px 8px;pointer-events:none}
.fly.on{cursor:pointer}.fly.lk,.fly.rnd{cursor:default}
.fly .fbd{flex:none;display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:9px 12px 11px;border:0;background:none;color:#1d2340;font:inherit;cursor:pointer;width:100%;border-radius:0;box-shadow:none;margin:0}
.fly .fbd>span{display:block}
.fly .fh{font:800 20px/1.1 Jost,sans-serif;color:#1d2340;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fly .fp{margin:3px 0 7px;font:500 13px/1.3 Jost,sans-serif;color:#3b3550;display:-webkit-box!important;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.fly .ftg{display:flex!important;gap:4px;flex-wrap:wrap;max-height:40px;overflow:hidden}
.fly .ftg span{font:800 9.5px/1.3 Barlow,sans-serif;letter-spacing:1px;color:#1d2340;border:1.5px solid #1d234066;border-radius:5px;padding:2px 5px}
.fly .fme{display:flex!important;justify-content:space-between;gap:6px;margin-top:8px;padding-top:7px;border-top:1.5px dashed #1d234040;font:700 12px/1.2 Jost,sans-serif;color:#1d2340}
.fly.rnd .fa{background:repeating-linear-gradient(135deg,#2a1b3d 0 14px,#231633 14px 28px);align-items:center}
.fly .fq{font:400 92px/1 Bungee,'Alfa Slab One',sans-serif;color:#ffe08a;text-shadow:0 0 18px #ff5aa8}
.fly.lk .fa{background:#1a1414}
.fly.lk .fa svg{filter:brightness(0) drop-shadow(0 0 2px #ffffff88)!important;opacity:.85}
.fly.lk .fh{color:#5d5669}
.fly.lk .fera{background:#3b3550;color:#fff3d6}
/* the back: the machine's high scores in LED digits */
.fly .fbh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-right:2px}
.fly .fbh b{font:400 15px/1.2 Bungee,'Alfa Slab One',sans-serif;letter-spacing:1px;color:#ffe08a;font-weight:400}
.fly .fbh small{font:700 10px/1.2 Jost,sans-serif;color:#d9d0bd;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fly .fbt{display:flex;gap:4px;margin:7px 0 6px}
.fly .fbt button{flex:1;font:700 11px/1 Jost,sans-serif;padding:6px 0;min-height:28px;border-radius:6px;border:1.5px solid #fff3d655;background:none;color:#e6dcc6;cursor:pointer;box-shadow:none;margin:0}
.fly .fbt button[aria-selected=true]{border-color:#ffe08a;color:#1d2340;background:#ffe08a}
.fly .fbl{list-style:none;margin:0;padding:0;flex:1 1 auto;min-height:0;overflow:hidden}
.fly .fbl li{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 4px;border-bottom:1px dashed #fff3d633;font:400 13px/1.2 DSEG7,monospace;color:#ff7a59;text-shadow:0 0 6px #ff3b3088}
.fly .fbl li span{font:800 12px/1.2 Jost,sans-serif;color:#fff3d6;text-shadow:none;letter-spacing:1px}
.fly .fbl li.gc{color:#ffd45a;text-shadow:0 0 6px #ffb300}.fly .fbl li.gc span::before{content:'GC ';color:#ffd45a}
.fly .fbl li.top{color:#ffd45a;text-shadow:0 0 6px #ffb300}
.fly .fbl li.me{background:#ffe08a1f;border-radius:6px}
.fly .fbl li.ph{opacity:.4}
.fly .fbl .fbn{font:600 12px/1.35 Jost,sans-serif;color:#e6dcc6;text-shadow:none;padding:8px 2px;border:0;display:block}
.fly .fbm{display:flex;justify-content:space-between;align-items:center;gap:6px;font:700 12px/1.2 Jost,sans-serif;padding-top:8px;margin-right:2px}
.fly .fbm .fbfull{font:700 12px Jost,sans-serif;color:#ffe08a;text-decoration:underline;background:none;border:0;padding:6px 0;cursor:pointer;box-shadow:none;margin:0;white-space:nowrap}
.fly .fback .fhb{position:static;align-self:flex-end;margin:6px 0 0;border:0;cursor:pointer;pointer-events:auto;box-shadow:none;color:#d9d0bd;background:#fff3d61a}
/* the deck: one card in the middle, neighbours peeking either side */
.fdeck{position:relative;display:flex;gap:12px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:6px 0 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch;box-sizing:border-box;align-items:center}
.fdeck::-webkit-scrollbar{display:none}
/* spacers so the first and last cards can sit in the middle (a flex basis is a share of the deck's own width) */
.fdeck::before,.fdeck::after{content:'';flex:0 0 max(0px,calc(50% - 147px));height:1px}
.fdots{display:flex;gap:5px;justify-content:center;flex:none;min-height:7px}
.fdots i{width:7px;height:7px;border-radius:9px;background:#fff8e866;transition:width .2s}
.fdots.many{gap:3px}.fdots.many i{width:5px;height:5px}
.fdots i.on{background:#ffe08a;width:18px}
/* Quick play: everything on one screen, no scrolling */
body.lk-em #home .c-scr.q-scr,#home .c-scr.q-scr{height:100%;min-height:0;box-sizing:border-box;padding:10px 14px 12px;gap:8px;overflow:hidden}
.q-scr .c-ttl{font-size:38px}
.q-chips{display:flex;gap:6px;justify-content:center;flex:none}
.q-chips button{font:700 13px/1 Jost,sans-serif;padding:7px 12px;min-height:32px;border-radius:99px;border:2px solid #1d2340;background:#fff8e8;color:#1d2340;cursor:pointer;box-shadow:none;margin:0}
.q-chips button[aria-pressed=true]{background:#1d2340;color:#ffe08a}
.q-scr .fdeck{flex:1 1 auto;min-height:0;margin:0 -14px}
.q-dock{flex:none;position:relative;border-radius:18px;border:3px solid #1d2340;background:#1d2340;box-shadow:0 6px 0 #0b0f22;padding:9px 10px 10px;display:flex;flex-direction:column;gap:8px}
.q-vs{display:flex;align-items:center;gap:8px;color:#fff3d6;font:800 13px Jost,sans-serif;letter-spacing:1px}
.q-seats{flex:1;display:flex;gap:6px}
.q-seats button{flex:1;min-width:0;min-height:34px;border-radius:10px;border:2px dashed #fff3d680;background:none;color:#e6dcc6;font:700 12px/1 Jost,sans-serif;padding:0 2px;cursor:pointer;box-shadow:none;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.q-seats button.on{border:2px solid #ffe08a;color:#ffe08a;background:#ffe08a1c}
.q-go{display:flex;gap:10px;align-items:center}
.q-cr{color:#fff3d6;font:700 10px/1 Jost,sans-serif;letter-spacing:1px;text-align:center;flex:none}
.q-cr b{display:block;font:400 24px/1 DSEG7,monospace;color:#ff7a59;text-shadow:0 0 6px #ff3b30;margin-top:4px;font-weight:400}
.q-dock .c-coinbtn{flex:1;min-width:0;padding:7px 8px;line-height:1.05;min-height:54px}
.q-dock .c-coinbtn small{display:block;font:700 11px/1.2 Jost,sans-serif;letter-spacing:.3px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.q-dock .c-coinbtn:disabled{opacity:.45;animation:none}
.q-dock .c-coin{left:auto;right:50%;top:-36px}
@media (max-height:700px){.q-scr .c-ttl{font-size:32px}.q-scr .c-top{min-height:30px}.fly .fp{-webkit-line-clamp:2}.fly .fh{font-size:18px}.fly .fbl li{padding:3px 4px}}
/* Tonight: the picked machine as a small card */
.qmf{display:flex;border-radius:14px;border:2.5px solid #1d2340;overflow:hidden;background:#fff8e8;text-align:left;width:100%;padding:0;cursor:pointer;color:#1d2340;min-height:118px;box-shadow:none;margin:0}
.qmf .qma{width:108px;flex:none;position:relative;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;background:radial-gradient(circle at 50% 38%,var(--mc,#3a7bd5) 0,#120806 75%)}
.qmf .qma svg{width:80px;height:auto;margin-bottom:-4px}
.qmf.rnd .qma{background:repeating-linear-gradient(135deg,#2a1b3d 0 12px,#231633 12px 24px);align-items:center}
.qmf .qma .fq{font:400 58px/1 Bungee,'Alfa Slab One',sans-serif;color:#ffe08a;text-shadow:0 0 14px #ff5aa8}
.qmf .qme,.qmf .qmt,.qmf .qmd{display:block}
.qmf .qmb{flex:1;padding:8px 10px;display:flex;flex-direction:column;gap:2px;min-width:0}
.qmf .qme{font:800 10px/1.2 Barlow,sans-serif;letter-spacing:1.2px;color:#6e4f1e;text-transform:uppercase}
.qmf .qmt{font:800 17px/1.1 Jost,sans-serif;color:#1d2340}
.qmf .qmd{font:500 12px/1.25 Jost,sans-serif;color:#3b3550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qmf .qmg{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:6px;font:700 11px Jost,sans-serif;color:#1d2340}
.qmf .qmg b{font-weight:400}
.qmf .qmc{font:700 12px Jost,sans-serif;color:#b3261e;text-decoration:underline;white-space:nowrap;margin-left:auto}
.qmw{position:relative}.qmw .qmf .qmg{padding-right:84px;min-height:24px}
.qrnd{position:absolute;right:9px;bottom:8px;display:flex;align-items:center;gap:5px;margin:0;padding:3px 9px 3px 4px;border:2px solid #1d2340;border-radius:9px;background:#fff;font:700 12px/16px Jost,sans-serif;color:#1d2340;cursor:pointer;box-shadow:0 2px 0 #1d2340;min-height:28px}
.qrnd:active{transform:translateY(1px);box-shadow:0 1px 0 #1d2340}
.qrnd.on{background:#ffc94a;pointer-events:none}
.c-slot.rnd.glow{border-color:#e0a21b;box-shadow:0 0 0 3px #ffc94a,0 0 16px #ffc94a}.c-slot.rnd.glow .gl{background:repeating-linear-gradient(135deg,#2a1b3d 0 8px,#231633 8px 16px)}.c-slot.rnd.glow .gc{color:#8a5a00;font-weight:700}
.qrnd .c-dice{border-width:2px;border-radius:5px;box-shadow:none}.qrnd .c-dice i{width:3.5px;height:3.5px;margin:1.75px}
/* Machines: tiles with an art window, and the flyer as a pop-up */
.c-grid .c-mc{padding:0;overflow:hidden;position:relative;gap:0}
.c-mc .mw{display:flex;align-items:flex-end;justify-content:center;height:96px;width:100%;background:radial-gradient(circle at 50% 38%,var(--mc) 0,#120806 78%);border-bottom:2px solid #1d2340;position:relative}
.c-grid .c-mc .mw svg{width:70px;height:auto;margin-bottom:-4px}
.c-grid .c-mc>b{margin:6px 4px 0;max-width:calc(100% - 8px)}
.c-mc .mgc{display:flex;justify-content:center;align-items:baseline;gap:4px;font:800 9px Barlow,sans-serif;color:#6e4f1e;letter-spacing:1px;margin:2px 0 7px}
.c-mc .mgc em{font-style:normal}
/* v0.61: Grand Champion scores in the machine's own era display (gcHtml) */
.gce{display:inline-flex;align-items:baseline;white-space:nowrap;line-height:1.25;border-radius:4px;padding:1px 5px;vertical-align:middle;letter-spacing:0;font-style:normal}
.gce-ss{font-family:DSEG7,monospace;color:#ff5a3c;text-shadow:0 0 6px rgba(255,59,48,.85);background:#170707}
.gce-dmd{font-family:'Courier New',monospace;font-weight:700;color:#ffac45;text-shadow:0 0 5px rgba(255,172,69,.6);background:#140b05 radial-gradient(rgba(255,172,69,.12) 1px,transparent 1.2px) 0 0/3px 3px}
.gce-modern{font-family:Jost,sans-serif;font-weight:800;color:#fff;background:linear-gradient(180deg,#0f4a80,#0b3157)}
.gce-em{gap:1px;padding:0;background:none}
.gce-em i{font-family:'Alfa Slab One',serif;font-style:normal;color:#1d2340;background:#f3e6c4;border-radius:2px;min-width:.82em;text-align:center;line-height:1.35;box-shadow:inset 0 3px 3px -2px rgba(35,18,5,.55),inset 0 -3px 3px -2px rgba(35,18,5,.55)}
.gce-em .sgd,.gce-em .sgu{color:inherit}
.gce-em .rc{flex:none;width:.34em;font:800 1em/1 Jost,sans-serif;color:#c9a75a;text-align:center;transform:translateY(.18em)}
/* v0.61: short scores on 7-segment digits: the dot and the unit letter in the UI font (DSEG7 can't draw letters; its dot is a hairline) */
.sgd,.sgu{font-family:Jost,sans-serif;font-weight:800;font-style:normal;font-size:1.08em;line-height:1;color:inherit;text-shadow:inherit;letter-spacing:0}
.sgd{margin:0 .5px}.sgu{margin-left:2px}
.c-mc .mgc.none{visibility:hidden}
.c-mc .mbg{position:absolute;left:5px;top:5px;z-index:1;font:800 9px/1.2 Barlow,sans-serif;letter-spacing:1px;background:#1d2340e6;color:#fff3d6;border-radius:4px;padding:2px 5px;font-style:normal}
.c-mc .mbg.new{background:#c9321f}
.c-mc .mbg.c-lock{border:0;border-radius:4px;padding:2px 5px;font:800 9px/1.2 Barlow,sans-serif}
.c-mc .mrk{position:absolute;right:5px;top:5px;z-index:1;font:800 9px/1.2 Jost,sans-serif;background:#ffe08a;color:#1d2340;border-radius:99px;padding:2px 6px}
#home:has(.fpop){overflow:hidden}
.fpop{position:fixed;inset:0;z-index:70;background:#0b0f22ee;display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:10px;padding:56px 0 16px}
.fpop .fdeck{flex:0 1 460px;min-height:300px}
.fpop .fdeck::before,.fpop .fdeck::after{flex-basis:max(0px,calc(50% - 162px))}
.fpop .fly{--fw:300px;height:auto;max-height:none}
.fpop .fly .fin{height:auto}
.fpop .fly .ffront{position:relative}
.fpop .fly .fa{flex:none;height:200px}
.fpop .fly .fp{-webkit-line-clamp:4}
.fpop .fx{position:absolute;right:14px;top:12px;width:40px;height:40px;border-radius:99px;border:2.5px solid #1d2340;background:#fff8e8;font:800 18px/1 Jost,sans-serif;color:#1d2340;cursor:pointer;box-shadow:0 3px 0 #000}
/* LN-105: the \u2715 glyph came from a fallback font with its own baseline, so it sat off-centre; a drawn cross centred in the circle */
.fpop .fx{display:grid;place-items:center;padding:0}
.fpop .fx svg{width:16px;height:16px;display:block;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round}
.fpop .fact{display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 20px;min-height:52px}
.fpop .fact .c-btn{min-width:240px}
.fpop .fact .c-lockmsg{margin:0;max-width:300px}
.fpop .fact .mbc{color:#ffe08a;background:none;border:0;font:700 13px Jost,sans-serif;text-decoration:underline;cursor:pointer;padding:4px}
.fpop .fhint{font:600 12px Jost,sans-serif;color:#d9d0bd;text-align:center}
@media (prefers-reduced-motion:reduce){.fly,.fly .fin,.fdots i{transition:none!important}.fly.flipped .ffront{transition:none!important}}
`;
