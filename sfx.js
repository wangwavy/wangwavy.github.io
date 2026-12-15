// my ui sounds. no files yet, every one is made on the spot with web audio, loosely inspired by how
// console menus sound (soft plucks, a breath of air under them, a warm room). they're placeholders
// till I find a pack I like: drop a file in sfx/ and list it in FILES, and that sound plays the file instead.
// on by default (browsers still keep them quiet till your first tap). the speaker button or `sound` mutes them, and that sticks.
window.SFX = (() => {
  const FILES = {};   // like  pick: "sfx/pick.mp3"
  const AC = window.AudioContext || window.webkitAudioContext;
  let on = true;
  try { on = localStorage.getItem("sound") !== "off"; } catch {}
  let ctx, out, room;
  const wake = () => {
    if (ctx || !AC) return;
    // ambient: the iphone's silent switch still mutes it, and your music keeps playing under it
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch {}
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = .7;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    out.connect(comp).connect(ctx.destination);
    // the room: a made-up reverb tail, smoothed noise that dies away, so everything sits in the same soft space
    room = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 1.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { y += .18 * ((Math.random() * 2 - 1) - y); d[i] = y * 2.2 * Math.pow(1 - i / len, 3.6); } }
    room.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = .45; room.connect(wet).connect(out);
  };
  // browsers keep audio asleep until you tap or type, so the first tap after a reload wakes it
  const unlock = () => { if (on) { wake(); ctx?.state === "suspended" && ctx.resume(); } };
  addEventListener("pointerup", unlock, true); addEventListener("keydown", unlock, true);

  const jitter = (x, amt) => x * (1 + (Math.random() * 2 - 1) * amt);   // tiny random pitch so repeats don't sound robotic
  // one note: a quick fade in, a smooth fade out, some of it sent to the room
  const tone = ({ f, to, type = "sine", at = 0, a = .004, d = .18, g = .2, wet = .5, lp }) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d * .6);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    let src = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = lp; fl.Q.value = .3; src = o.connect(fl); }
    src.connect(v).connect(out);
    if (wet) { const s = ctx.createGain(); s.gain.value = wet; v.connect(s).connect(room); }
    o.start(t); o.stop(t + a + d + .05);
  };
  // a breath of air: noise through a filter sweeping from one pitch to another. this whoosh under the
  // notes is most of what makes it sound soft instead of beepy
  const air = ({ at = 0, d = .18, g = .03, from = 2000, to = 6000, a = .04 }) => {
    const t = ctx.currentTime + at, n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * (d + .05)), ctx.sampleRate);
    const data = b.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    n.buffer = b;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = .8;
    bp.frequency.setValueAtTime(from, t); bp.frequency.exponentialRampToValueAtTime(to, t + d);
    const v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0001, t + d);
    n.connect(bp).connect(v).connect(out);
    const s = ctx.createGain(); s.gain.value = .6; v.connect(s).connect(room);
    n.start(t); n.stop(t + d + .05);
  };
  // a soft pluck: a rounded note with the top rolled off
  const pluck = (f, at = 0, g = .12, d = .35, lp = 2600) => {
    tone({ f, at, g, d, lp, a: .006, wet: .55 });
    tone({ f: f * 2, at, g: g * .22, d: d * .4, lp, a: .006, wet: .55 });
  };
  // crunchy: squashes a wave into a few steps, like an old sound chip
  const crush = (steps) => { const ws = ctx.createWaveShaper(), c = new Float32Array(1024); for (let i = 0; i < 1024; i++) c[i] = Math.round((i / 511.5 - 1) * steps) / steps; ws.curve = c; return ws; };

  const MADE = {
    // moving between buttons: a muted, woody tuk with a puff of air
    move: () => { tone({ f: jitter(980, .03), to: 760, d: .055, g: .16, lp: 1800, wet: .3 }); air({ d: .06, g: .012, from: 5000, to: 3000, a: .005 }); },
    // text printing out: a faint, soft whir of air, like a printer far away. it wobbles a little so it's not a flat hiss
    print: () => { air({ d: .7, g: .012, from: 2200, to: 3200, a: .08 }); air({ at: .05, d: .6, g: .008, from: 3600, to: 2600, a: .1 }); },
    // picking up the lens on the bottom bar: a little glassy lift of air
    lift: () => air({ d: .14, g: .03, from: 1400, to: 4200, a: .02 }),
    // running a command: two warm rising plucks on a soft upward whoosh
    pick: () => { air({ d: .28, g: .035, from: 1500, to: 7000, a: .06 }); pluck(659.3, 0, .11, .45); pluck(987.8, .07, .1, .6); },
    // clearing: the same, falling
    back: () => { air({ d: .22, g: .028, from: 5000, to: 1200, a: .03 }); pluck(880, 0, .09, .3); pluck(587.3, .06, .08, .45); },
    // typing: a tiny soft tap, barely there
    key: () => { tone({ f: jitter(1400, .06), to: 1100, d: .025, g: .13, lp: 3200, wet: .12 }); air({ d: .03, g: .02, from: 6000, to: 5000, a: .003 }); },
    backspace: () => tone({ f: jitter(950, .05), to: 700, d: .035, g: .14, lp: 2400, wet: .12 }),
    // unknown command: two low muted knocks, more "hm" than buzz
    nope: () => { tone({ f: 330, to: 290, type: "triangle", d: .09, g: .16, lp: 900, wet: .25 }); tone({ f: 294, to: 250, type: "triangle", at: .12, d: .13, g: .15, lp: 900, wet: .25 }); },
    // switches: two soft ticks, up for on and down for off
    on: () => { tone({ f: 900, d: .035, g: .09, lp: 2400, wet: .25 }); tone({ f: 1350, at: .05, d: .05, g: .09, lp: 2400, wet: .35 }); },
    off: () => { tone({ f: 1200, d: .035, g: .09, lp: 2400, wet: .25 }); tone({ f: 800, at: .05, d: .05, g: .08, lp: 2400, wet: .35 }); },
    // poking my face: a crunchy little zap to go with the glitch
    poke: () => {
      const t = ctx.currentTime, o = ctx.createOscillator(), v = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 2200;
      o.type = "sawtooth"; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(80, t + .2);
      v.gain.setValueAtTime(.06, t); v.gain.exponentialRampToValueAtTime(.0001, t + .24);
      o.connect(crush(6)).connect(lp).connect(v).connect(out); o.start(t); o.stop(t + .28);
      air({ d: .12, g: .03, from: 3000, to: 900, a: .01 });
    },
    // found an easter egg: a little trophy moment, a rising run with some shimmer
    egg: () => {
      air({ d: .7, g: .03, from: 1200, to: 8000, a: .25 });
      [523.3, 659.3, 784, 1046.5].forEach((f, i) => pluck(f, .05 + i * .085, .09, i === 3 ? 1.2 : .5, 3400));
      tone({ f: 2093, at: .32, d: 1.2, g: .025, wet: .9 }); tone({ f: 2093 * 1.004, at: .32, d: 1.2, g: .02, wet: .9 });
    },
    // neofetch: my face dropping in like a pile of puzzle pieces. little wooden clacks that land top to
    // bottom with the rows, thick in the middle and thinning out, then one soft thunk as it all settles
    fall: () => {
      const notes = [587, 659, 740, 880, 988, 1175];
      for (let i = 0; i < 24; i++) {
        const at = (i / 24) * .58 + Math.random() * .06, f = jitter(notes[Math.floor(Math.random() * notes.length)], .03);
        tone({ f, to: f * .72, type: "triangle", at, a: .002, d: jitter(.045, .3), g: .06 + Math.random() * .06, lp: 2600, wet: .18 });
        air({ at, d: .018, g: .025, from: 4200, to: 3000, a: .001 });   // the click of the edge hitting
      }
      tone({ f: 190, to: 120, at: .68, d: .2, g: .14, lp: 700, wet: .3 });
      air({ at: .68, d: .12, g: .02, from: 1800, to: 700, a: .01 });
    },
  };
  // real samples, fetched the first time each one plays
  const loaded = {};
  const file = (name) => {
    loaded[name] ||= fetch(FILES[name]).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)));
    loaded[name].then((buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out); s.start(); }, () => MADE[name]?.());
  };
  const go = (name) => (FILES[name] ? file(name) : MADE[name]?.());
  const last = {};
  const play = (name) => {
    if (!on || !AC || document.hidden) return;
    const now = performance.now();
    if (now - (last[name] || 0) < 18) return;   // a burst of the same sound just turns into mush
    last[name] = now;
    wake();
    if (ctx.state === "running") return go(name);
    // still asleep: wake it, but only play if that was quick. otherwise it'd go off much later, out of nowhere
    ctx.resume().then(() => performance.now() - now < 300 && go(name), () => {});
  };
  return {
    play,
    get on() { return on; },
    set(v) {
      if (!v) play("off");
      on = !!v;
      try { localStorage.setItem("sound", on ? "on" : "off"); } catch {}
      if (on) play("on");
    },
  };
})();
