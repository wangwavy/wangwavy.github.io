// the terminal itself. all my actual info lives in data.js, so I barely touch this file.
// new command? add it to CMDS with a desc and a run() that returns some lines.
{
  const S = window.SITE;
  const own = (o, k) => Object.hasOwn(o, k);  // so typing "constructor" or "__proto__" can't reach object internals
  const $ = (s) => document.querySelector(s);
  const out = $("#out"), input = $("#cmd"), form = $("#prompt"), term = $("#term"), chips = $("#chips");

  // media queries get checked live, so flipping a setting mid-visit just works
  const prefers = (q) => matchMedia(q).matches;
  const calm = () => prefers("(prefers-reduced-motion: reduce)");
  const solid = () => prefers("(prefers-reduced-transparency: reduce)");
  const sfx = (name) => window.SFX?.play(name);   // sfx.js. stays quiet if you've muted it
  const afterFrame = (fn) => { let q = 0; return () => { if (!q) q = requestAnimationFrame(() => { q = 0; fn(); }); }; };

  // ---------- small DOM helpers (everything goes in as text, never HTML) ----------
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const span = (text, cls) => el("span", cls, text);
  const link = (text, href, cls = "v") => {
    const a = el("a", cls, text);
    // https, mailto, or a file on my own site (like the cv). anything else stays a dead link
    if (/^(https:\/\/|mailto:)/.test(href) || /^[\w./-]+$/.test(href) && !href.includes("..")) a.href = href;
    if (!href.startsWith("mailto:")) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  };
  // a link that runs one of my commands instead of leaving the page
  const cmdLink = (text, cmd, cls = "k") => {
    const a = el("a", cls, text);
    a.href = "#" + cmd;
    a.onclick = (e) => { e.preventDefault(); exec(cmd); };
    return a;
  };
  // parts can be strings, nodes, or [text, class]
  const line = (parts, cls = "") => {
    const d = el("div", "ln " + cls);
    for (const p of [].concat(parts)) d.append(Array.isArray(p) ? span(p[0], p[1]) : p);
    return d;
  };
  // one grey line on its own, which is most of what the little commands say
  const note = (text, cls = "dim") => [line([[text, cls]])];
  // ". left ........ value" with whatever I want on the left
  const row = (left, val, vcls = "v") => {
    const d = el("div", "kv");
    const v = val instanceof Node ? val : span(val, vcls);
    v.classList.add("val");
    d.append(span(". ", "cc"), ...left, span("", "lead"), v);
    return d;
  };
  const kv = (key, val, vcls) => row([span(key, "k"), ":"], val, vcls);
  const rule = (title) => {
    const d = el("div", "rule");
    if (title) d.append(span("- " + title + " -"));
    d.append(span("", "lead"), span("-—-", "cc"));
    return d;
  };
  const blank = () => line([[". ", "cc"]], "blank");
  const bar = (n) => {
    const f = el("span");
    f.append(span("["), span("#".repeat(n), "add"), span("-".repeat(5 - n), "cc"), span("]"), span(` ${n}/5`, "v"));
    return f;
  };
  const section = (title, nodes) => [rule(title), ...nodes];
  // email first (like my readme), then the rest. the CV never gets the email
  const contactRows = (emailKey = "Email") => [
    ...(S.email ? [[emailKey, S.email, "mailto:" + S.email]] : []),
    ...S.contact,
  ].map(([k, label, href]) => kv(k, href ? link(label, href) : label));

  // ---------- uptime and the clock, both on singapore time ----------
  // so a visitor in another timezone still sees my age tick over on my actual birthday
  const TZ = S.timeZone;
  const [by, bm, bd] = S.birthday.split("-").map(Number);
  const nowFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
  const today = () => {
    const p = Object.fromEntries(nowFmt.formatToParts(new Date()).map((x) => [x.type, Number(x.value)]));
    return [p.year, p.month, p.day, p.hour, p.minute, p.second];
  };
  // years, months and days, then the hours, minutes and seconds into today (counting from midnight,
  // I don't know what time I was born). minutes and seconds keep two digits so the line doesn't jiggle
  const uptime = () => {
    const [ty, tm, td, h, mi, sc] = today();
    let y = ty - by, m = tm - bm, d = td - bd;
    if (d < 0) { m -= 1; d += new Date(Date.UTC(ty, tm - 1, 0)).getUTCDate(); }   // borrow last month's days
    if (m < 0) { y -= 1; m += 12; }
    const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const two = (n) => String(n).padStart(2, "0");
    return `${pl(y, "year")}, ${pl(m, "month")}, ${pl(d, "day")}, ${h}h ${two(mi)}m ${two(sc)}s`;
  };
  const clockFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", second: "2-digit" });
  const clock = () => clockFmt.format(new Date());
  // anything in the header with @uptime or @time in it gets filled in and kept ticking
  const fillIn = (v) => v.replace(/@uptime/g, uptime).replace(/@time/g, clock);

  // ---------- the header, laid out like my github readme ----------
  const art = $("#art"), panel = $("#panel"), fetchBox = $(".fetch");
  const FACE = S.art.replace(/^\n+|\n+$/g, "");   // my ascii portrait, same one as on my github card
  // its rows padded to the widest one, so the poke glitch can shift a row without making the portrait wider
  const ROWS = FACE.split("\n"), WIDE = Math.max(...ROWS.map((r) => r.length)), PADDED = ROWS.map((r) => r.padEnd(WIDE));
  let live = [];                             // [cell, template] pairs that get refreshed every second
  const drawFetch = () => {
    art.textContent = FACE;
    const head = rule();
    head.classList.add("head");
    const who = el("span");
    who.append(span(S.user), span("@", "cc"), span(S.host));
    head.prepend(who);
    live = [];
    const rows = S.header.flatMap((h) => {
      if (h === null) return [blank()];
      if (h === "@contact") return contactRows("Email.Personal");
      if (typeof h === "string") return [rule(h)];
      const [k, v, c] = h, ticking = v.includes("@");
      const r = kv(k, ticking ? fillIn(v) : v, c || "v");
      if (ticking) live.push([r.querySelector(".val"), v]);
      return [r];
    });
    panel.replaceChildren(head, ...rows);
    fitArt();
  };
  // when a ticking line changes length (9h to 10h, day to days) the portrait gets refitted so nothing spills
  const tickLive = () => {
    let grew = false;
    for (const [cell, v] of live) {
      if (!cell.isConnected) continue;
      const t = fillIn(v);
      if (t.length !== cell.textContent.length) grew = true;
      cell.textContent = t;
    }
    if (grew) fitArt();
  };
  // sizes my ascii portrait so it runs the full height of the info next to it, like on my readme.
  // a bigger portrait squeezes the info column, which can wrap lines and make it taller,
  // so it measures again a few times until the two settle. if it can't grow that tall without eating
  // the info's room, it just sits in the middle of it (the css centres it). on a phone they stack, so it skips all this
  const fitArt = () => {
    art.style.fontSize = "";
    if (getComputedStyle(fetchBox).gridTemplateColumns.split(" ").length < 2) return;
    const end = panel.lastElementChild;
    const cap = fetchBox.clientWidth * .45 / (WIDE * .6);   // never let it take more than ~45% of the width
    let limit = cap;
    for (let i = 0, prev = 0; i < 5 && end; i++) {
      const target = end.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      // if a line in the info no longer fits on one row, give it the room back from the portrait
      const spill = panel.scrollWidth - panel.clientWidth;
      if (spill > 1 && prev) limit = Math.min(limit, prev - spill / (WIDE * .6));
      const size = Math.max(6, Math.min(limit, target / (ROWS.length * 1.2)));
      if (Math.abs(size - prev) < .05) break;
      art.style.fontSize = size.toFixed(2) + "px"; prev = size;
    }
  };
  // my face can play little animations by rewriting its text: one frame every so often, then back to
  // normal. spaces stay where they are and it's monospace, so the shape and size never move and poking
  // still works mid-way. one timer for all of them, so starting one cuts off whatever was playing
  const glyph = () => pick(".:-=+*cxoO#%@");
  let anim = 0;
  const settle = () => { clearTimeout(anim); art.classList.remove("glitch"); art.firstChild.data = FACE; };
  const play = (frames, ms, frame) => {
    settle();
    if (calm()) return;
    let i = 0;
    const next = () => { if (i === frames) return settle(); art.firstChild.data = frame(i++); anim = setTimeout(next, ms); };
    next();
  };
  // prints in when the page opens: every character starts as a random one and they settle top to bottom,
  // with some jitter so it doesn't read as a plain wipe. 15 frames, 45ms each (every frame was too flickery)
  const printIn = () => {
    let row = 0;
    const chars = [...FACE], at = chars.map((ch) => ch === "\n" ? (row++, 0) : ch === " " ? 0 : row / ROWS.length * 390 + Math.random() * 260);
    play(15, 45, (i) => chars.map((ch, j) => at[j] > i * 45 ? glyph() : ch).join(""));
  };
  // poking glitches it: 4 frames, 65ms each. two bands of rows tear sideways by 1 to 3 characters,
  // a few characters flip to random ones, and the css splits the colours red and cyan
  const glitch = () => {
    play(4, 65, () => {
      const out = PADDED.slice();
      for (let b = 0; b < 2; b++) {
        const top = Math.random() * out.length | 0, h = pick([2, 3, 4]), k = pick([1, 2, 3]) * pick([-1, 1]);
        for (let r = top; r < Math.min(out.length, top + h); r++)
          out[r] = k > 0 ? " ".repeat(k) + out[r].slice(0, WIDE - k) : out[r].slice(-k) + " ".repeat(-k);
      }
      return out.map((r) => r.replace(/\S/g, (c) => Math.random() < .07 ? glyph() : c)).join("\n");
    });
    if (!calm()) art.classList.add("glitch");
  };
  addEventListener("resize", afterFrame(fitArt));
  document.fonts?.ready.then(fitArt);

  // ---------- commands ----------
  // the "files" you can cat, and what ls calls them
  const FILES = { about: "about.txt", experience: "experience.log", education: "education.txt", skills: "skills.json",
    projects: "projects/", certs: "certs.txt", awards: "awards.txt", hobbies: "hobbies.txt", contact: "contact.txt", cv: "cv.pdf" };
  const ALIAS = { exp: "experience", work: "experience", edu: "education", study: "education", proj: "projects", certifications: "certs",
    "?": "help", man: "help", cls: "clear", gh: "github", resume: "cv", fetch: "neofetch",
    vi: "vim", nano: "vim", emacs: "vim", ":wq": ":q", ":q!": ":q", ":x": ":q", hello: "hi", hey: "hi" };
  const CMDS = {
    help: { desc: "list commands", run: () => {
      const g = el("div", "cmds");
      for (const [name, c] of Object.entries(CMDS)) if (!c.hidden) g.append(cmdLink(name, name), span(c.desc, "dim"));
      const head = line([["Commands", "add"], ["  (tab completes, ↑ ↓ for history)", "dim"]]);
      if (who !== "root") return [head, g, line([["A few hidden ones too, if you poke around.", "dim"]])];
      // root gets to see the secret ones too
      const h = el("div", "cmds");
      for (const [name, c] of Object.entries(CMDS)) if (c.hidden) h.append(cmdLink(name, name), span(c.hint || "", "dim"));
      return [head, g, line([["Hidden (you're root, so no secrets)", "del"]]), h,
        line([["Also: ls -a, cat .secrets, poking my portrait, the traffic lights, and the konami code that got you here.", "dim"]])];
    }},
    about: { desc: "who I am", run: () => section("About", [
      ...S.about.map((t) => line(t, "para")),
      line([["  focus", "k"], ": ", [S.focus, "v"]]),
    ])},
    experience: { desc: "where I've worked", run: () => section("Experience", S.experience.flatMap((j) => [
      row([span(j.role, "k"), span(" @ ", "cc"), span(j.org, "v")], span(j.dates)),
      ...j.points.map((p) => line([["> ", "cc"], p], "indent")),
    ]))},
    education: { desc: "where I study", run: () => section("Education", S.education.flatMap((e) => [
      kv(e.school, e.dates, ""),
      line([["> ", "cc"], e.course, ...(e.note ? [[" | ", "cc"], [e.note, "add"]] : [])], "indent"),
    ]))},
    skills: { desc: "languages and tools", run: () => section("Skills", [
      ...S.skills.map(([k, n]) => kv(k, bar(n))),
      blank(),
      kv("IDE", S.info.find(([k]) => k === "IDE")?.[1] ?? ""),
      ...S.languages.map(([k, v]) => kv(k, v)),
    ])},
    // every project shows its repo's About. public ones come straight from github, private ones from
    // card_stats.json (my github card's nightly update copies them there). desc in data.js is only the backup
    projects: { desc: "things I've built", run: async () => {
      const [repos, stats] = await Promise.all([reposNow(), statsNow()]);
      const about = (p) => {
        const saved = stats?.about?.[p.name.toLowerCase()];
        return repos?.find((r) => r.html_url === p.link)?.description || (typeof saved === "string" && saved) || p.desc;
      };
      const rows = S.projects.map((p) => {
        const d = el("div", "proj"), desc = about(p);
        const name = p.link ? link(p.name, p.link, "k") : span(p.name, "k");
        d.append(line([["~/", "cc"], name, ...p.tags.map((t) => [` [${t}]`, "dim"])]));
        if (desc) d.append(line(desc, "desc"));
        return d;
      });
      if (!repos && !S.projects.every(about)) rows.push(line([["  Some descriptions come from GitHub and didn't load. Run projects again to retry.", "dim"]]));
      return section("Projects", rows);
    }},
    certs: { desc: "certifications and awards", run: () => [
      ...section("Certifications", S.certs.map(([who, what, when]) => row([span(who, "k w"), span(what)], span(when, "v")))),
      ...CMDS.awards.run(),
    ]},
    awards: { desc: "awards", run: () => section("Awards", S.awards.map((a) => line([["* ", "add"], a], "indent")))},
    hobbies: { desc: "off the clock", run: () => section("Hobbies", S.hobbies.map(([k, v]) => kv(k, v)))},
    contact: { desc: "how to reach me", run: () => section("Contact", [
      ...contactRows(),
      kv("CV", cmdLink("type cv to view", "cv")),
    ])},
    github: { desc: "live GitHub stats", run: githubStats },
    cv: { desc: "view my CV", run: () => {
      const dl = link("download", S.cvFile); dl.setAttribute("download", "Jia-Wang-CV.pdf");
      const frame = el("iframe", "cvframe");
      frame.src = S.cvFile; frame.title = "Jia Wang's CV"; frame.loading = "lazy";
      return section("CV", [line([["  ", ""], link("open in a new tab", S.cvFile), ["  ·  ", "cc"], dl]), frame]);
    }},
    neofetch: { desc: "show the header again", run: () => {
      drawFetch();
      printIn(); sfx("fall");
      toTop();
      return note("Scrolled up to the header.");
    }, ownSound: true },
    ls: { desc: "list files", run: (args = []) => [line([...(args.some((a) => /^-\w*a/.test(a)) ? [[".secrets", "cc"], "  "] : []),   // ls -a shows a hidden one
      ...Object.values(FILES).flatMap((f) => [[f, f.endsWith("/") ? "v" : ""], "  "])])] },
    cat: { desc: "read a file, e.g. cat about.txt", run: (args) => {
      if ((args[0] || "").toLowerCase() === ".secrets") return note("the only secret is that i don't sleep");
      const f = (args[0] || "").replace(/\/$/, "").replace(/\.\w+$/, "").toLowerCase();
      if (!f) return [line([["cat: name a file. Try ", "dim"], ["ls", "k"]])];
      if (own(FILES, f)) return CMDS[f].run([]);
      return note(`cat: ${args[0]}: No such file`, "del");
    }},
    open: { desc: "open a link, e.g. open github", run: (args) => {
      const c = S.contact.find((x) => x[2] && x[0].toLowerCase() === (args[0] || "").toLowerCase());
      if (!c) return note("usage: open " + OPENABLE.join(" | "));
      window.open(c[2], "_blank", "noopener");
      return [line(["Opening ", link(c[1], c[2]), " ..."])];
    }},
    history: { desc: "past commands", run: () => hist.length
      ? hist.map((h, i) => line([[String(i + 1).padStart(3, " ") + "  ", "cc"], h]))
      : note("No history yet.") },
    clear: { desc: "clear the screen", run: () => { clearScreen(); return []; }},
    whoami: { hidden: true, hint: "who's this", run: () => [line("Jia Wang. Student, game developer, AI enthusiast.")] },
    date: { hidden: true, hint: "what day it is", run: () => [line(new Date().toString())] },
    echo: { hidden: true, hint: "says it back", run: (args) => [line(args.join(" "))] },
  };
  const OPENABLE = S.contact.filter((c) => c[2]).map((c) => c[0].toLowerCase());
  // going up on purpose, so auto-scroll lets go first or it would drag the page back down
  const toTop = () => { stopFollowing(); scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); };
  // safari throws if you change the address too often, and losing the #section is no big deal
  const setHash = (h) => { if (location.hash !== h) { try { history.replaceState(null, "", h || location.pathname + location.search); } catch {} } };
  // clear wipes the output and takes you back to plain wangwavy.github.io, scrolled to the top
  const clearScreen = () => {
    skip?.();
    runs++;                                   // anything still loading won't land on the clean screen
    out.replaceChildren();
    cd("~");
    setHash("");
    toTop();
  };
  // anything here can be opened straight from a link, like wangwavy.github.io/#projects
  const ROUTES = [...Object.keys(FILES), "github"];

  // ---------- where you are ----------
  // the title bar, the tab title and the prompt all follow along: open projects and it reads
  // jia@wang: ~/projects, clear takes it back to ~. (and there's a way to become root, if you know it)
  const titleEl = $(".title"), ps1 = $(".ps1");
  let who = S.user, cwd = "~", view = "";
  const where = () => `${who}@${S.host}: ${view || cwd}`;
  const ps = () => [span(`${who}@${S.host}`, who === "root" ? "del" : "add"), ":", span(cwd, "v"), who === "root" ? "#" : "$"];
  // aside is a passing line in the window's title bar, gone is the tab title while you're away.
  // they never cross: mutters stay in the window, the tab only changes when you leave
  // once a line goes away from either place, the idle lines stay quiet for 10s after, so one never
  // lands straight after another (a poke, the tab nagging you, or a mutter)
  let aside = "", gone = "", talking = false, quietTill = 0;
  const paintWhere = () => {
    const t = where();
    titleEl.textContent = aside || t; document.title = gone || t;
    if (talking && !aside && !gone) quietTill = performance.now() + 10000;
    talking = !!(aside || gone);
    ps1.replaceChildren(...ps());
    document.documentElement.classList.toggle("root", who === "root");   // turns the cursor red too
  };
  const cd = (path) => { cwd = path; view = ""; paintWhere(); };
  // the tab has a mind of its own. switch away and, after a random little wait, it says something
  // to get you back. the window's title bar mutters to itself now and then while you're reading too
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // for the random lines: each one remembers what it said last and never says it twice in a row
  const noRepeat = () => { let last; return (a) => (last = pick(a.filter((m) => m !== last))); };
  const mutterLine = noRepeat(), ouchLine = noRepeat(), awayLine = noRepeat();
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  let asideT = 0, awayT = 0;
  const call = (msg) => { gone = msg; paintWhere(); };
  const say = (msg, ms) => {
    clearTimeout(asideT); aside = msg; paintWhere();
    if (ms) asideT = setTimeout(() => { aside = ""; paintWhere(); }, ms);
  };
  const AWAY = ["come back, i'm still here", "psst, over here", "don't leave me in the background", "i'll wait",
    "hello? anyone?", "you left your terminal open", "i miss you already", "the cursor's still blinking for you",
    "i'll just be here then", "did you find a better portfolio?", "it's lonely in here", "one more tab won't hurt, come back"];
  const MUTTER = ["probably fixing a bug rn", "brb, gym", "still compiling...", "it's 3am and i'm still coding",
    "try the konami code", "there are hidden commands btw", "sudo make me a sandwich", "have you tried turning it off and on again",
    "works on my machine", "hire me?"];
  // counts as away when the tab is hidden or you've clicked into another window. the moment you're
  // back, the tab goes straight back to normal
  // while you're gone it keeps switching to a new line every few seconds, never the same one twice in a row
  // (browsers slow timers down in background tabs, so it may take a bit longer there)
  // clicking into my cv's pdf viewer blurs the page too, but you haven't gone anywhere. the catch is the
  // page hears nothing while you're in there, so it checks every couple of seconds whether you left from it
  const inCv = () => document.activeElement?.tagName === "IFRAME";
  const here = () => !document.hidden && document.hasFocus();
  const later = () => setTimeout(nag, rand(2000, 9000));
  const watch = () => { awayT = !here() ? later() : inCv() ? setTimeout(watch, 2000) : 0; };
  const nag = () => {
    if (here()) { call(""); if (inCv()) awayT = setTimeout(watch, 2000); return; }   // came back straight into the cv
    call(awayLine(AWAY));
    awayT = setTimeout(nag, rand(6000, 12000));
  };
  const away = (e) => {
    clearTimeout(awayT);
    if (document.hidden || (e.type === "blur" && !inCv())) awayT = later();
    else { if (gone) call(""); if (inCv()) awayT = setTimeout(watch, 2000); }
  };
  document.addEventListener("visibilitychange", away);
  addEventListener("blur", away);
  addEventListener("focus", away);
  if (document.hidden) away({ type: "visibilitychange" });   // opened in a background tab, so it's already away
  // once you're root you've found the secrets, so it stops hinting at them
  const HINTS = ["try the konami code", "there are hidden commands btw"];
  // if something else is talking it tries again a bit later, or right after the quiet ends, instead of
  // waiting a whole round. a hidden tab just waits for the next round
  const mutter = (ms = rand(35000, 95000)) => setTimeout(() => {
    if (document.hidden) return mutter();
    if (gone || aside || performance.now() < quietTill) return mutter(Math.max(0, quietTill - performance.now()) + rand(3000, 8000));
    say(mutterLine(who === "root" ? MUTTER.filter((m) => !HINTS.includes(m)) : MUTTER), 4500);
    mutter();
  }, ms);
  mutter();
  // poke my portrait
  // only counts if you actually hit a character, not the blank space around my head. the browser tells me
  // which letter is nearest the click, then I check the click really landed on it (or the one before)
  const onFace = (e) => {
    const cp = document.caretPositionFromPoint?.(e.clientX, e.clientY), cr = !cp && document.caretRangeFromPoint?.(e.clientX, e.clientY);
    const node = cp ? cp.offsetNode : cr?.startContainer, at = cp ? cp.offset : cr?.startOffset;
    if (!node || node.nodeType !== 3 || !art.contains(node)) return false;
    const r = document.createRange();
    return [at, at - 1].some((i) => {
      if (i < 0 || i >= node.length || /\s/.test(node.data[i])) return false;
      r.setStart(node, i); r.setEnd(node, i + 1);
      const b = r.getBoundingClientRect();
      return e.clientX >= b.left - 1 && e.clientX <= b.right + 1 && e.clientY >= b.top - 2 && e.clientY <= b.bottom + 2;
    });
  };
  const OUCH = ["hey, that's my face", "ow", "stop poking me", "yes, that's really me", "made of 100% ascii"];
  art.addEventListener("click", (e) => onFace(e) && (glitch(), sfx("poke"), say(ouchLine(OUCH), 2500)));
  const look = (file) => { view = file; paintWhere(); };
  // prints something that didn't come from typing, like the easter eggs below
  const post = (nodes) => {
    const blk = el("div", "blk");
    blk.append(...nodes);
    addOut(blk);
    if (!calm()) stream(nodes);
  };
  const DIRS = Object.values(FILES).filter((f) => f.endsWith("/")).map((f) => f.slice(0, -1));
  Object.assign(CMDS, {
    cd: { hidden: true, hint: "move around (~/projects)", run: ([to = "~"]) => {
      const t = to.replace(/^~\/?/, "").replace(/\/+$/, "");
      if (["..", "-", "/home/" + S.user].includes(t) || to === "~" || to === "~/") { cd("~"); return []; }
      if (to.startsWith("/")) return note(`cd: ${to}: Permission denied. You can look around my home, not my whole computer.`, "del");
      if (DIRS.includes(t.toLowerCase())) { cd("~/" + t.toLowerCase()); return [line([["Try ", "dim"], ["ls", "k"], [" or ", "dim"], [t.toLowerCase(), "k"], [".", "dim"]])]; }
      if (Object.values(FILES).includes(t.toLowerCase())) return [line([[`cd: ${to}: Not a directory. Try `, "del"], [`cat ${t}`, "k"]])];
      return note(`cd: ${to}: No such file or directory`, "del");
    }},
    pwd: { hidden: true, hint: "where you are", run: () => [line((who === "root" ? "/root" : "/home/" + S.user) + cwd.slice(1))] },
    rm: { hidden: true, hint: "try it", run: () => note("nope. this site took way too many late nights to delete", "del") },
    sudo: { hidden: true, hint: "try sudo make me a sandwich", run: (args) => who === "root"
      ? note("you're already root. relax")
      : args[0] === "rm" ? CMDS.rm.run()
      : args.join(" ").toLowerCase() === "make me a sandwich" ? [line([["okay.", "add"]])]
      : note(`${S.user} is not in the sudoers file. This incident will be reported.`, "del") },
    exit: { hidden: true, hint: "stop being root", run: () => {
      if (who !== "root") return [line([["there's no exit, only ", "dim"], ["contact", "k"]])];
      who = S.user; paintWhere();
      return note("logout. back to being me");
    }},
    make: { hidden: true, hint: "make me a sandwich", run: (args) => note(args.join(" ").toLowerCase() === "me a sandwich" ? "what? make it yourself" : "make: *** no rule to make that. try sudo") },
    vim: { hidden: true, hint: "good luck", run: () => [line([["you're in vim now. good luck getting out (", "dim"], [":q", "k"], [")", "dim"]])] },
    ":q": { hidden: true, hint: "get out of vim", run: () => note("phew, you made it out") },
    coffee: { hidden: true, hint: "refuel", run: () => note("out of coffee. try again after the gym") },
    gym: { hidden: true, hint: "rest day?", run: () => note("it's never a rest day") },
    music: { hidden: true, hint: "now playing", run: () => note("now playing: something i made at 3am") },
    ping: { hidden: true, hint: "pong", run: () => [line([["pong", "add"]])] },
    hi: { hidden: true, hint: "say hi", run: () => [line([["hey! try ", "dim"], ["help", "k"]])] },
    sl: { hidden: true, hint: "typo'd ls", run: () => [line([["choo choo. you meant ", "dim"], ["ls", "k"]])] },
    42: { hidden: true, hint: "the answer", run: () => note("the answer to everything. still doesn't explain my sleep schedule") },
    hack: { hidden: true, hint: "hacker mode", run: () => [
      line([["connecting to mainframe...", "dim"]]),
      line([["bypassing firewall ", "dim"], ["[##########]", "add"], [" 100%", "dim"]]),
      line([["access granted", "add"]]),
      line([["jk. if you actually want to talk, try ", "dim"], ["contact", "k"]]),
    ]},
  });
  // ↑ ↑ ↓ ↓ ← → ← → b a makes you root
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kpos = 0;
  addEventListener("keydown", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = k === KONAMI[kpos] ? kpos + 1 : k === "ArrowUp" ? (kpos === 2 ? 2 : 1) : 0;
    if (kpos < KONAMI.length) return;
    kpos = 0;
    if (who === "root") return;
    who = "root"; paintWhere(); sfx("egg");
    post([line([["konami code accepted. you're root now, don't break anything (", "add"], ["exit", "k"], [" to go back)", "add"]])]);
  });
  // the traffic lights do something too
  const [red, yellow, green] = document.querySelectorAll(".dots i");
  const win = $("#win");
  red.onclick = () => {
    if (!calm()) { win.classList.remove("shake"); void win.offsetWidth; win.classList.add("shake"); }
    sfx("nope");
    post(note("nice try, this window doesn't close"));
  };
  yellow.onclick = () => { sfx("nope"); post(note("can't minimise a portfolio. scroll down instead?")); };
  green.onclick = async () => {
    const d = document;
    try {
      if (d.fullscreenElement) { await d.exitFullscreen(); sfx("off"); post(note("fullscreen off")); }
      else if (d.documentElement.requestFullscreen) { await d.documentElement.requestFullscreen(); sfx("on"); post(note("fullscreen on. esc or the green dot again to leave")); }
      else throw 0;
    } catch { sfx("nope"); post(note("your browser won't let me go fullscreen here")); }
  };
  win.addEventListener("animationend", () => win.classList.remove("shake"));

  // ---------- github stats ----------
  // same numbers as my github card. its action refreshes card_stats.json, and I fall back to the
  // copy saved in data.js if that can't be reached (or comes back weird).
  const getJSON = (url, opts = {}) => {
    const signal = AbortSignal.timeout?.(6000);
    return fetch(url, { ...opts, signal }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
  };
  const sane = (g) => g && ["repos", "stars", "commits", "followers", "additions", "deletions"].every((k) => Number.isFinite(g[k]));
  // spamming github used to refetch everything every time. now both requests go out together, a run
  // that starts while they're still on the way just waits for the same ones, and whatever came back fine
  // is kept for 2 minutes. a failed one isn't kept, so running it again really does retry
  // (github only lets a visitor ask its api 60 times an hour, so this matters)
  const keep = (load) => {
    let kept = null, pending = null;
    return () => {
      if (kept && Date.now() - kept.at < 120000) return Promise.resolve(kept.v);
      return pending ||= load().then((v) => { if (v) kept = { at: Date.now(), v }; return v; }).finally(() => { pending = null; });
    };
  };
  const statsNow = keep(() => getJSON(S.githubStatsUrl, { cache: "no-store" }).then((g) => (sane(g) ? g : null), () => null));
  const reposNow = keep(() => getJSON(`https://api.github.com/users/${S.handle}/repos?sort=pushed&per_page=100`,
    { headers: { Accept: "application/vnd.github+json" } })
    .then((r) => (Array.isArray(r) ? r : null), () => null));
  async function githubStats() {
    const n = (x) => Number(x || 0).toLocaleString("en");
    const [fresh, repos] = await Promise.all([statsNow(), reposNow()]);
    const recent = repos?.filter((x) => !x.fork).slice(0, 5);
    const live = !!fresh, g = fresh || S.githubSaved;
    const loc = el("span");
    loc.append(span(n(g.additions - g.deletions), "v"), span(" ( "), span(n(g.additions) + "++", "add"),
      span(", "), span(n(g.deletions) + "--", "del"), span(" )"));
    const when = g.updated ? ` ${g.updated}` : "";
    const rows = [
      kv("Repos", `${n(g.repos)} {Contributed: ${n(g.contributed ?? g.repos)}}`),
      kv("Stars", n(g.stars)),
      kv("Commits", n(g.commits)),
      kv("Followers", n(g.followers)),
      kv("Lines of Code", loc),
      line([["  " + (live ? `Updated${when}.` : `Live stats didn't load, so these are from${when || " earlier"}. Run github again to retry.`), "dim"]]),
    ];
    // my most recently pushed public repos, if github's api felt like answering
    if (recent?.length) rows.push(blank(), line([["Recently pushed:", "dim"]]),
      ...recent.map((r) => line([["> ", "cc"],
        /^https:\/\/github\.com\//.test(r.html_url) ? link(r.name, r.html_url, "k") : span(r.name, "k"),
        ...(r.language ? [[` [${r.language}]`, "dim"]] : []),
        ...(r.description ? [["  " + r.description, ""]] : [])], "indent")));
    return section(live ? "GitHub (live)" : "GitHub", rows);
  }

  // ---------- auto-scroll ----------
  // keeps you at the very bottom while new output types out, so the newest line is always in view.
  // scroll up yourself and it backs off until the next command.
  let following = false, target = null, chase = 0;
  const gap = () => document.documentElement.scrollHeight - innerHeight - scrollY;
  const chaseFrame = () => {
    chase = 0;
    if (!following || !target?.isConnected) return;
    const d = gap();
    if (d < 1) return;
    const y = scrollY;
    scrollBy(0, calm() ? d : Math.max(1, d * .22));   // eases in, a fifth of the way each frame
    if (scrollY !== y) chase = requestAnimationFrame(chaseFrame);   // hit the bottom of the page, nothing left to do
  };
  const nudge = () => { if (following && !chase) chase = requestAnimationFrame(chaseFrame); };
  const followBlock = (blk) => { target = blk; following = true; nudge(); };
  const stopFollowing = () => { following = false; };
  addEventListener("wheel", (e) => { if (e.deltaY < 0) stopFollowing(); }, { passive: true });
  addEventListener("touchmove", (e) => { if (!chips.contains(e.target)) stopFollowing(); }, { passive: true });
  addEventListener("keydown", (e) => { if (["PageUp", "Home"].includes(e.key) && e.target !== input) stopFollowing(); });

  // ---------- running a command ----------
  const hist = [];
  let hpos = 0;
  // only the last 40 things stay on screen. spamming used to grow the page forever and slow everything down
  const KEEP = 40;
  const addOut = (n) => {
    out.append(n);
    while (out.childElementCount > KEEP) out.firstElementChild.remove();
    followBlock(n);
  };
  // every command gets a number, so one that's still loading can tell a newer one (or clear) came after it
  let runs = 0;
  async function exec(raw) {
    const text = raw.trim();
    if (text && hist[hist.length - 1] !== text) { hist.push(text); if (hist.length > 200) hist.shift(); }
    hpos = hist.length;
    const [first = "", ...args] = text.split(/\s+/);
    const low = first.toLowerCase(), name = own(ALIAS, low) ? ALIAS[low] : low;
    const cmd = own(CMDS, name) ? CMDS[name] : null;
    if (cmd) mark(name === "clear" ? "" : name);
    const me = ++runs;

    const blk = el("div", "blk");
    blk.append(line([...ps(), " ", text]));
    addOut(blk);
    if (!text) return;
    if (!cmd?.ownSound) sfx(!cmd ? "nope" : name === "clear" ? "back" : "pick");

    let nodes;
    if (!cmd) {
      const near = Object.keys(CMDS).find((k) => k.startsWith(name.slice(0, 2)) && !CMDS[k].hidden);
      nodes = [line([[`command not found: ${first}`, "del"], ["  Try ", "dim"], [near || "help", "k"]])];
    } else {
      const wait = line([["working", "dim"]], "spin");
      blk.append(wait);
      nudge();
      // if a command ever breaks, say so instead of leaving the spinner going forever
      try { nodes = await cmd.run(args); } catch { nodes = note(`${name}: something broke, try again`, "del"); }
      wait.remove();
      if (!blk.isConnected) return;        // the screen got cleared while this was loading (or it was clear itself)
      // only the newest command gets to move you, so a slow github can't drag you back after you've moved on
      if (me === runs && ROUTES.includes(name)) {
        setHash("#" + name);
        // folders move you there, files just show up in the title bar while you read them
        const f = own(FILES, name) ? FILES[name] : name;
        if (f.endsWith("/")) cd("~/" + f.slice(0, -1)); else look("~/" + f);
      }
    }
    blk.append(...nodes);
    // pdf viewers are heavy, so when a new cv opens the older ones get swapped for a note
    if (blk.querySelector(".cvframe")) {
      for (const f of out.querySelectorAll(".cvframe")) if (!blk.contains(f)) f.replaceWith(line([["  (closed, the newest copy is further down)", "dim"]]));
    }
    nudge();
    if (!calm()) {
      blk.setAttribute("aria-busy", "true");   // screen readers wait for the finished text
      await stream(nodes);
      blk.removeAttribute("aria-busy");
    }
  }

  // ---------- text types itself out, AI style ----------
  // quick on purpose (about 0.7s for anything). any key or tap shows the whole thing at once.
  let skip = null;
  function stream(nodes) {
    skip?.();                                // finish whatever was still typing first
    const texts = [];
    for (const n of nodes) {
      const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) texts.push([w.currentNode, w.currentNode.data]);
    }
    const total = texts.reduce((s, t) => s + t[1].length, 0);
    if (!total) return Promise.resolve();
    for (const [t] of texts) t.data = "";
    const per = Math.max(2, Math.ceil(total / 42));   // 42 frames, roughly 0.7s
    let i = 0;
    return new Promise((done) => {
      const finish = () => { for (const [t, full] of texts) t.data = full; if (skip === finish) skip = null; done(); };
      skip = finish;
      const tick = () => {
        if (skip !== finish) return;
        let budget = per;
        while (budget > 0 && i < texts.length) {
          const [t, full] = texts[i];
          const take = Math.min(budget, full.length - t.data.length);
          t.data = full.slice(0, t.data.length + take);
          budget -= take;
          if (t.data.length === full.length) i++;
        }
        nudge();
        if (i >= texts.length) finish(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  addEventListener("keydown", () => skip?.());
  addEventListener("pointerdown", () => skip?.());

  // the buttons "type" their command into the prompt first, like a person would.
  // tapping another one mid-type just switches to the newer one.
  let typing = 0;
  async function typeAndRun(c) {
    skip?.();
    const me = ++typing;
    if (calm()) return exec(c);
    input.value = "";
    for (const ch of c) {
      input.value += ch; sfx("key");
      await new Promise((r) => setTimeout(r, 22));
      if (me !== typing) return;
    }
    input.value = "";
    exec(c);
  }

  // ---------- typing ----------
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    typing++;                                // a real enter beats a button that's still typing
    const v = input.value;
    input.value = "";
    exec(v);
  });
  const ARGS = { cat: Object.values(FILES), open: OPENABLE };
  const completions = (parts) => parts.length === 1
    ? Object.keys(CMDS).filter((k) => !CMDS[k].hidden || who === "root")
    : own(ARGS, parts[0]) ? ARGS[parts[0]] : [];
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); if (hpos > 0) input.value = hist[--hpos]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hpos = Math.min(hist.length, hpos + 1); input.value = hist[hpos] || ""; }
    else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.value.split(" ");
      const last = parts[parts.length - 1];
      const hits = completions(parts).filter((p) => p.startsWith(last));
      if (hits.length === 1) { parts[parts.length - 1] = hits[0]; input.value = parts.join(" ") + (parts.length === 1 ? " " : ""); }
      else if (hits.length > 1) post(note(hits.join("   ")));
    }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); clearScreen(); mark(""); sfx("back"); }
  });
  // real typing. the buttons tick their own keys as they type (see typeAndRun)
  input.addEventListener("input", (e) => e.inputType && sfx(e.inputType.startsWith("delete") ? "backspace" : "key"));
  // click anywhere in the terminal to start typing (but not on links, buttons or while selecting text)
  term.addEventListener("click", (e) => {
    if (e.target.closest("a, button, iframe") || String(getSelection()) || !prefers("(pointer: fine)")) return;
    input.focus({ preventScroll: true });
  });

  // ---------- the bottom bar ----------
  // [label, command]. short labels so 5 fit across on a phone
  const TABS = [["about", "about"], ["projects", "projects"], ["skills", "skills"], ["work", "experience"], ["study", "education"],
    ["certs", "certs"], ["contact", "contact"], ["github", "github"], ["help", "help"], ["clear", "clear"]];
  const thumb = el("span", "thumb");
  thumb.setAttribute("aria-hidden", "true");
  chips.append(thumb);
  const BTNS = TABS.map(([label, c]) => {
    const b = el("button", "", label);
    b.type = "button";
    b.dataset.cmd = c;
    b.onclick = () => typeAndRun(c);         // keyboard + screen readers land here
    b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && !press && sfx("move"));
    chips.append(b);
    return b;
  });

  // the highlight is its own little drop of glass, moved by a tiny spring sim. it glides between
  // buttons, lifts and follows your finger when you drag, and if you flick it, it slides, bounces
  // off the ends, settles on whatever command it stops at and runs it. a fun little easter egg.
  // button positions only change on resize, so I measure them once and keep them around.
  let boxes = [], barW = 0, barH = 0;
  const measure = () => {
    boxes = BTNS.map((b) => ({ b, x: b.offsetLeft + b.offsetWidth / 2, y: b.offsetTop + b.offsetHeight / 2, w: b.offsetWidth, h: b.offsetHeight }));
    barW = chips.clientWidth; barH = chips.clientHeight;
    if (barW) outline();
  };
  const box = (b) => boxes.find((o) => o.b === b);
  // closest button to a point (so pressing in the little gaps still counts)
  const nearest = (x, y) => {
    let best = null, bd = Infinity;
    for (const o of boxes) { const d = Math.hypot((o.x - x) / o.w, (o.y - y) / o.h); if (d < bd) { bd = d; best = o.b; } }
    return best;
  };
  // the bar grows a touch while you hold it (barS) and leans after the lens (Bx, screen px). the live box
  // already has both in it, so working from its middle and undoing the scale is all it takes
  let barS = 1, Bx = 0, Bvx = 0;
  const local = (e) => {
    const r = chips.getBoundingClientRect();
    return { x: barW / 2 + (e.clientX - r.left - r.width / 2) / barS, y: barH / 2 + (e.clientY - r.top - r.height / 2) / barS };
  };

  const P = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, w: 0, h: 0, shown: false };
  const LIFT = 1.1;                          // how much it swells when picked up
  let mode = "rest";                         // rest | press | drag | coast | land
  let current = null, goal = null, finger = null, onLand = null, raf = 0, last = 0, over = null;
  const isClear = (b) => b?.dataset.cmd === "clear";
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const SVGNS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const radiusOf = (node) => parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
  // the glass lives in a box a bit bigger than the bar (M px each side), so its shadow, rim light and the
  // lifted lens have room to poke out.
  // the css owns the number (--bar-m) so the two can't drift apart
  const M = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-m")) || 40;
  const glassBox = el("div", "barglass"), shell = el("div", "shell glass");
  glassBox.setAttribute("aria-hidden", "true");
  const shadow = svgEl("svg", { class: "bg-shadow" }), rim = svgEl("svg", { class: "bg-rim" });
  shadow.innerHTML = `<defs><filter id="bgSh" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="13"/><feOffset dy="8"/></filter>
    <mask id="bgMask" maskUnits="userSpaceOnUse" x="-200" y="-200" width="4000" height="1000"><rect x="-200" y="-200" width="4000" height="1000" fill="#fff"/><path fill="#000"/></mask></defs>
    <path class="sh" filter="url(#bgSh)" mask="url(#bgMask)"/>`;
  // rim: bright top-left fading out along the sides and a soft inner glow. only used when webgl isn't
  // there, otherwise the webgl light further down draws the rim
  rim.innerHTML = `<defs><linearGradient id="bgRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:var(--rim-hi)"/><stop offset=".22" style="stop-color:var(--rim-hi);stop-opacity:0"/>
      <stop offset=".74" style="stop-color:var(--rim-mid);stop-opacity:0"/><stop offset="1" style="stop-color:var(--rim-mid)"/></linearGradient>
    <filter id="bgGlow" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
    <path class="glowp" filter="url(#bgGlow)"/><path class="rimp"/>`;
  glassBox.append(shadow, shell, rim);
  chips.before(glassBox);
  const barNodes = [chips, glassBox];   // everything that swells and leans with the bar (the webgl box joins later)
  const shadowPaths = [...shadow.querySelectorAll("path")], rimPaths = [...rim.querySelectorAll("path")];
  // the bar's outline (one rounded shape that the fill, rim and shadow all follow), redone per resize
  let R = 0, fx = null;
  const outline = () => {
    const W = barW, H = barH;
    R = Math.min(radiusOf(chips) || H / 2, H / 2, W / 2);
    const a = (x, y) => `A${R},${R} 0 0 1 ${M + x},${M + y}`;
    setShape(`M${M + R},${M} H${M + W - R} ${a(W, R)} V${M + H - R} ${a(W - R, H)} H${M + R} ${a(0, H - R)} V${M + R} ${a(R, 0)} Z`);
    document.documentElement.style.setProperty("--bar-h", H + "px");   // both bar boxes size off this
    fx?.layout();
  };
  const setShape = (d) => {
    const cp = `path("${d}")`;
    shell.style.clipPath = cp;
    for (const p of shadowPaths) p.setAttribute("d", d);
    // the svg rim is hidden while webgl draws it, so don't bother reshaping it then
    if (fx) return;
    rim.style.clipPath = cp;                 // the rim is clipped too, so only its inner half shows
    for (const p of rimPaths) p.setAttribute("d", d);
  };
  // ---------- liquid glass light (webgl) ----------
  // the light on the glass is drawn with webgl, so it works on phones too (safari can't run svg
  // filters on what's behind an element, webgl doesn't care). it does three things, the same way apple's
  // glass does: a soft shine all round the rim, a brighter glare on the curves facing the light (top-left
  // and bottom-right), and a thin dark line right at the very edge.
  // while you hold or drag the highlight it lifts into a lens that really bends what's under it: the
  // middle shows the bar a little smaller, the rim pulls the picture in like a thick drop of glass, and red, green
  // and blue bend by slightly different amounts. that split is the rainbow you see at the rim, it's
  // the light doing it, not a painted gradient.
  // the refraction, glare and dark edge maths follows Charles Yin's Liquid Glass Studio
  // (github.com/iyinchao/liquid-glass-studio, MIT licence, (c) 2024 Charles Yin). I rewrote it for webgl1
  // so it runs on older phones and only draws the bits this site needs.
  // the lifted lens shows what's under it a little smaller, like the app store's (under 1 shrinks)
  const ZOOM = .88;
  const FX_FRAG = `precision highp float;
uniform vec2 uRes; uniform float uDpr;
uniform vec2 uBc, uBh; uniform float uBr;
uniform float uLa; uniform vec2 uLc, uLh; uniform float uZoom, uThick, uDist;
uniform sampler2D uTex; uniform vec2 uTexSize;
uniform vec2 uLight; uniform float uShine, uGlare, uDark, uShadow;
uniform float uBT, uBD, uBA;
float rr(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float barD(vec2 p) { return rr(p - uBc, uBh, uBr); }
float lensD(vec2 p) { return rr(p - uLc, uLh, uLh.y); }
vec2 barN(vec2 p) { vec2 e = vec2(0.5, 0.0); return normalize(vec2(barD(p + e) - barD(p - e), barD(p + e.yx) - barD(p - e.yx)) + 1e-6); }
vec2 lensN(vec2 p) { vec2 e = vec2(0.5, 0.0); return normalize(vec2(lensD(p + e) - lensD(p - e), lensD(p + e.yx) - lensD(p - e.yx)) + 1e-6); }
// shine + glare + dark hairline for one colour channel. d is px from the edge (negative inside)
vec2 rim(float d, vec2 n) {
  float band = min(pow(max(1.2 + d * 0.185, 0.0), 5.0), 1.0);
  float a = dot(n, uLight);
  float g = clamp(pow(a * a, 2.2) * 1.1 * (a < 0.0 ? 0.8 : 1.0), 0.0, 1.0);
  float light = band * (uShine + g * uGlare);
  float across = acos(clamp(2.0 * a * a - 1.0, -1.0, 1.0)) / 3.14159;
  float dark = uDark * (1.0 - smoothstep(0.25, 0.75, across)) * (1.0 - smoothstep(0.6, 1.4, -d));
  float cover = clamp(0.5 - d * uDpr, 0.0, 1.0);
  return vec2(light, dark) * cover;
}
// premultiplied white light over a black hairline, red and blue nudged apart a touch
vec4 rimRGB(float d, vec2 n, float k) {
  vec2 r = rim(d + k, n), g = rim(d, n), b = rim(d - k, n);
  vec3 light = vec3(r.x, g.x, b.x);
  float dark = g.y, l = max(light.r, max(light.g, light.b));
  return vec4(light, l + dark * (1.0 - l));
}
// how much of a spot in the picture is the bar itself. past the bar the picture is only a flat stand-in
// for the page, so the lens lets the real page show through there instead of painting over it
float onBar(vec2 q) { return clamp(0.5 - barD(q) * uDpr, 0.0, 1.0); }
vec4 lensColor(vec2 p, float d) {
  vec2 n = lensN(p);
  float inside = -d;
  float x = clamp(1.0 - inside / uThick, 0.0, 1.0);
  float ti = asin(x * x), tt = asin(sin(ti) / 1.4);
  float edge = inside < uThick ? -tan(tt - ti) : 0.0;
  vec2 off = n * edge * uDist, base = uLc + (p - uLc) / uZoom;
  vec2 qr = base + off * 1.2, qg = base + off, qb = base + off * 0.8;
  // over the bar itself the picture stays solid, so the real bar's edge never shows through a second time
  // one mask for all three colours, or a spot where only red fell off the bar came out solid with no red
  float m = max(onBar(qg), onBar(p));
  vec3 c = vec3(texture2D(uTex, qr / uTexSize).r, texture2D(uTex, qg / uTexSize).g, texture2D(uTex, qb / uTexSize).b) * m;
  vec4 l = rimRGB(d, n, 0.3);
  return vec4(c, m) * (1.0 - l.a) + l;
}
// the bar's own thick edge, the same bend as the lifted lens: near the rim the glass looks outward,
// so the picture past the edge gets pulled in and curved, then it fades into the plain glass inside
vec4 barGlass(vec2 p, float d) {
  vec2 n = barN(p);
  float x = clamp(1.0 + d / uBT, 0.0, 1.0);
  float ti = asin(x * x), tt = asin(sin(ti) / 1.4);
  vec2 off = n * -tan(tt - ti) * uBD;
  vec3 c = vec3(texture2D(uTex, (p + off * 1.2) / uTexSize).r,
                texture2D(uTex, (p + off) / uTexSize).g,
                texture2D(uTex, (p + off * 0.8) / uTexSize).b);
  float a = clamp(0.5 - d * uDpr, 0.0, 1.0) * x * x * uBA;
  vec4 l = rimRGB(d, n, 0.3);
  return vec4(c * a, a) * (1.0 - l.a) + l;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  vec4 o = vec4(0.0);
  float db = barD(p);
  if (uBT > 0.0 && db < 1.0 && db > -uBT) o = barGlass(p, db);
  else if (abs(db) < 6.0) o = rimRGB(db, barN(p), 0.12);
  if (uLa > 0.0) {
    float dl = lensD(p);
    // the drop's shadow, only outside it now that you can see through the lens (chrome doesn't get here,
    // its real lens has a css shade instead)
    float sh = uShadow * (1.0 - smoothstep(-6.0, 12.0, lensD(p - vec2(0.0, 5.0)))) * smoothstep(-1.0, 1.0, dl) * uLa;
    o = o * (1.0 - sh) + vec4(0.0, 0.0, 0.0, sh);
    if (dl < 1.0) {
      float a = clamp(0.5 - dl * uDpr, 0.0, 1.0) * uLa;
      vec4 lc = lensColor(p, dl) * a;
      o = lc + o * (1.0 - lc.a);
    }
  }
  gl_FragColor = o;
}`;
  // sets up one canvas. returns null if webgl isn't there, and the css glass stays as it was
  const glassGL = (canvas, lost) => {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, "attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }"), fs = sh(gl.FRAGMENT_SHADER, FX_FRAG);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, "a"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = {}, u = (k) => (U[k] ??= gl.getUniformLocation(pr, k));
    const set = (k, ...v) => gl["uniform" + v.length + "f"](u(k), ...v);
    let tex = null;
    const setTex = (src) => {
      tex ||= gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    };
    // fits the canvas to its box, returns the px ratio used
    const size = (w, h, cap = 2) => {
      const dpr = Math.min(cap, devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); set("uRes", w, h); set("uDpr", dpr);
      return dpr;
    };
    const draw = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const light = () => {
      const lightMode = document.documentElement.dataset.theme === "light";
      // light comes from the top-left. in light mode the white shine barely shows on white glass, so the
      // dark hairline does more of the work there. toned down a bit, the edges were too bright
      set("uLight", -Math.SQRT1_2, -Math.SQRT1_2);
      set("uShine", lightMode ? .2 : .09); set("uGlare", lightMode ? .6 : .45); set("uDark", lightMode ? .2 : .45); set("uShadow", parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--lens-sh")) || .3);
      set("uBA", lightMode ? .75 : .9);     // how solid the bent edge band is before it fades into the glass
    };
    // if the gpu drops the canvas (rare, low memory on phones), quietly go back to the plain glass
    canvas.addEventListener("webglcontextlost", () => { canvas.remove(); lost?.(); }, { once: true });
    // both bars share these so they always look the same: the bar's own bent edge (kept shallow so it
    // stays clear of the labels), and the drop that lifts off when you press
    const edge = (h) => { set("uBT", Math.min(h * .26, 15)); set("uBD", h * .42); };
    // zoom: over 1 magnifies (the title bar's press lens), under 1 shrinks (the bottom bar's, like the app store's)
    const lens = (LH, zoom = 1.12) => { set("uThick", LH * .3); set("uDist", LH * .42); set("uZoom", zoom); };
    return { gl, set, setTex, size, draw, light, edge, lens };
  };
  // the start of every lens picture: what's behind the bar (the page, plus the window's tint for the
  // top bar), then the bar's own fill and edge. each bar draws its labels on top
  const lensBase = (c, W, H, x, y, w, h, r, under) => {
    const cs = getComputedStyle(document.documentElement), v = (k) => cs.getPropertyValue(k).trim();
    c.fillStyle = v("--lens-bg"); c.fillRect(0, 0, W, H);
    if (under) { c.fillStyle = under; c.fillRect(0, 0, W, H); }
    c.beginPath(); c.roundRect ? c.roundRect(x + .5, y + .5, w - 1, h - 1, r) : c.rect(x, y, w, h);
    c.fillStyle = v("--lens-fill"); c.fill(); c.lineWidth = 1; c.strokeStyle = v("--lens-rim"); c.stroke();
    return v;
  };
  // only reallocate a canvas when its size actually changes (setting width/height always does)
  const fit = (cv, W, H) => { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } };

  // the bottom bar's light and the drag lens share one canvas, sat just above the buttons.
  // Lm is how far the highlight has lifted into a lens (0 resting, 1 fully lifted)
  let Lm = 0, Lv = 0, sqx = 1, sqy = 1;
  let drops = [];   // chrome's real lens and its shade, see makeFx
  const DROP_E = 14;
  // svg filters on what's behind an element only work in chromium (safari has no url() backdrop filter)
  const lensOK = !solid() && !!window.ResizeObserver && !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
  const makeFx = () => {
    if (solid()) return null;
    const fxBox = el("div", "glassfx"), cv = el("canvas");
    fxBox.setAttribute("aria-hidden", "true"); fxBox.append(cv);
    const g = glassGL(cv, () => {
      fx = null; fxBox.remove(); document.documentElement.classList.remove("fx-chips");
      barNodes.splice(barNodes.indexOf(fxBox), 1);
      for (const n of drops) n.remove();
      drops = [];
      thumb.style.opacity = thumb.style.transition = "";
      if (barW) outline();   // the svg rim was skipped while webgl drew it, so give it its shape back
    });
    if (!g) return null;
    chips.after(fxBox); barNodes.push(fxBox);
    document.documentElement.classList.add("fx-chips");
    // chrome only: the lifted lens as a real element so it bends the actual page (its filter is set up further
    // down). it shrinks what's under it, so it has to see a bit past its own edge, and chrome only hands a
    // backdrop filter what's inside the element's box. so the box is DROP_E bigger all round and clip-path
    // trims it back to the capsule. the shade is its shadow, on top so the lens can't see it and bend it in
    if (lensOK) {
      drops = ["droplens", "droplens shade"].map((c) => {
        const n = el("div", c); n.setAttribute("aria-hidden", "true"); n.append(el("i"));
        n.style.setProperty("--drop-e", DROP_E + "px"); document.body.append(n);
        return n;
      });
    }
    // the lens needs a picture of what's under it to bend, so I draw the bar into a hidden canvas once
    // per resize: the bar's fill and edge, and every label in the tint colour like apple's tab lens
    const tc = el("canvas");
    let LW = 0, LH = 0, dpr = 1, W = 0, H = 0;
    const texture = () => {
      if (!barW) return;
      fit(tc, Math.round(W * dpr), Math.round(H * dpr));
      const c = tc.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = lensBase(c, W, H, M, M, barW, barH, R);
      const bs = getComputedStyle(BTNS[0]);
      c.font = `700 ${bs.fontSize} ${bs.fontFamily}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = v("--tint");
      for (const o of boxes) c.fillText(o.b.textContent, M + o.x, M + o.y + .5);
      g.setTex(tc); g.set("uTexSize", W, H);
    };
    // the bar's light only changes when the bar resizes or the lens moves, so most frames (like the
    // highlight just gliding between buttons) skip the redraw. force is for a new size or theme
    let drawn = "", dropOn = "", dropAt = "";
    // chrome's lens stays one size (so its bend map never has to be redrawn) and gets scaled into shape.
    // it lives on the page, not in the bar, so it's placed from the bar's live box every frame, lean and swell included
    const placeDrops = (la, lw, lh) => {
      const on = la > 0 ? la.toFixed(3) : "";
      if (on !== dropOn) { dropOn = on; for (const n of drops) { n.style.opacity = on || "0"; n.style.visibility = on ? "visible" : "hidden"; } }
      if (!on) return;
      const b = cv.getBoundingClientRect(), k = b.width / W || 1;   // k: how much the bar has swollen
      const t = `translate(${(b.left + (M + P.x) * k - LW / 2 - DROP_E).toFixed(2)}px, ${(b.top + (M + P.y) * k - LH / 2 - DROP_E).toFixed(2)}px) scale(${(lw * k / LW).toFixed(3)}, ${(lh * k / LH).toFixed(3)})`;
      if (t !== dropAt) { dropAt = t; for (const n of drops) n.style.transform = t; }
    };
    const draw = (force) => {
      if (!barW) return;
      const la = P.shown ? clamp(Lm * 2.5, 0, 1) : 0;
      // grows out of the resting pill into the full lens, and keeps the little squash while it moves
      const e = clamp(Lm, 0, 1.2), lw = (P.w * P.s + (LW - P.w * P.s) * e) * sqx, lh = (P.h * P.s + (LH - P.h * P.s) * e) * sqy;
      // in chrome the real element is the lens, so webgl only draws the bar's light, which the lens doesn't touch
      const gla = drops.length ? (placeDrops(la, lw, lh), 0) : la;
      const k = gla > 0 ? [Lm, P.x, P.y, P.w, P.h, P.s, sqx, sqy].map((n) => n.toFixed(2)).join() : "";
      if (!force && k === drawn) return;
      drawn = k;
      g.set("uLa", gla);
      if (gla > 0) { g.set("uLc", M + P.x, M + P.y); g.set("uLh", lw / 2, lh / 2); }
      g.draw();
    };
    const layout = () => {
      W = barW + 2 * M; H = barH + 2 * M;
      dpr = g.size(W, H);
      // sized off one button (the bar is two rows on a phone): a good bit bigger than a row of the bar,
      // so there's clear space between the bar's edge and the lens above and below, like the app store's
      const bh = Math.max(...boxes.map((o) => o.h)), bw = Math.max(...boxes.map((o) => o.w));
      LH = Math.round(bh + 34); LW = Math.round(Math.max(LH * 1.45, bw + 34));
      g.set("uBc", M + barW / 2, M + barH / 2); g.set("uBh", barW / 2, barH / 2); g.set("uBr", R);
      g.edge(barH); g.lens(LH, ZOOM);
      for (const n of drops) { n.style.width = LW + 2 * DROP_E + "px"; n.style.height = LH + 2 * DROP_E + "px"; }
      g.light(); texture(); draw(true);
    };
    return { layout, draw, texture, light: g.light };
  };
  fx = makeFx();
  document.fonts?.ready.then(() => { if (barW) fx?.texture(); fx?.draw(true); });
  const limits = (s) => { const hw = P.w * s / 2 + 4, hh = P.h * s / 2 + 3; return { lx: hw, hx: barW - hw, ly: hh, hy: barH - hh }; };
  const spring = (pos, vel, to, k, c, dt) => { vel += (-k * (pos - to) - c * vel) * dt; return [pos + vel * dt, vel]; };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const swell = new Map();               // last scale I gave each label, so I only touch the ones that change
  let thumbWH = "", thumbLift = false, barSs = "1.0000", barX = "0.00px";  // the pill's last size and fade state, so I only touch them when they change

  const paint = () => {
    const sp = Math.hypot(P.vx, P.vy), st = calm() ? 0 : Math.min(.22, sp / 4000);
    const along = sp > 1 ? Math.abs(P.vx) / sp : 1;   // stretch the way it's moving, squash the other way
    const sx = P.s * (1 + st * along - st * .5 * (1 - along)), sy = P.s * (1 + st * (1 - along) - st * .5 * along);
    const wh = P.w.toFixed(1) + "px," + P.h.toFixed(1) + "px";
    if (thumbWH !== wh) { thumbWH = wh; [thumb.style.width, thumb.style.height] = wh.split(","); }
    thumb.style.transform = `translate(${(P.x - P.w / 2).toFixed(2)}px, ${(P.y - P.h / 2).toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    thumb.classList.toggle("on", P.shown);
    sqx = sx / P.s; sqy = sy / P.s;
    // holding the lens swells the whole bar a little, smoothly, riding the same spring as the lift
    // set on the bar's own boxes only: on the page root it would restyle the whole page every frame
    const bs = (1 + .02 * clamp(Lm, 0, 1.2)).toFixed(4), bx = (Math.abs(Bx) < .05 ? 0 : Bx).toFixed(2) + "px";
    if (bs !== barSs) { barSs = bs; barS = +bs; for (const n of barNodes) n.style.setProperty("--bar-s", bs); }
    if (bx !== barX) { barX = bx; for (const n of barNodes) n.style.setProperty("--bar-x", bx); }
    // with webgl the lens takes over from the plain pill as it lifts. the pill's css fade is switched off
    // meanwhile, or it lags a frame behind the lens and the two outlines overlap
    if (fx) {
      thumb.style.opacity = P.shown ? String(1 - clamp(Lm * 2.5, 0, 1)) : "";
      const lifting = P.shown && Lm > .001;
      if (thumbLift !== lifting) { thumbLift = lifting; thumb.style.transition = lifting ? "none" : ""; }
    }
    // without webgl, labels swell a little as the glass passes over them instead
    const lifted = !fx && (mode === "drag" || mode === "coast") && !calm();
    for (const o of boxes) {
      const over = lifted ? Math.max(0, 1 - Math.abs(o.x - P.x) / o.w) * Math.max(0, 1 - Math.abs(o.y - P.y) / o.h) : 0;
      const s = Math.round(over * 140) / 1000;
      if (swell.get(o.b) !== s) { swell.set(o.b, s); o.b.style.transform = s ? `scale(${1 + s})` : ""; }
    }
  };
  const jump = (b) => { const o = box(b); Object.assign(P, { x: o.x, y: o.y, vx: 0, vy: 0, w: o.w, h: o.h }); };

  function step(now) {
    const dt = Math.min(.032, (now - last) / 1000); last = now;
    let sTo = 1;
    if (mode === "drag" && finger) {
      // stays right under the finger, with just enough lag to feel like it has some weight
      // like the app store's tab bar it only slides sideways. it doesn't follow you up or down, it just
      // hops to whichever row you're nearest (the bar is two rows on a phone)
      const L = limits(LIFT), o = box(nearest(P.x, P.y)), row = box(nearest(finger.x, finger.y)).y;
      // it stops at the first and last buttons, the bar keeps its shape
      [P.x, P.vx] = spring(P.x, P.vx, clamp(finger.x, L.lx, L.hx), 900, 45, dt);
      [P.y, P.vy] = spring(P.y, P.vy, row, 600, 40, dt);
      P.w += (o.w - P.w) * .3; P.h += (o.h - P.h) * .3;
      sTo = LIFT;
    } else if (mode === "coast") {
      // after a flick: friction slows it down and the ends bounce it back
      P.vx *= Math.pow(.04, dt);   // keeps 4% of its speed after a second
      P.x += P.vx * dt;
      const L = limits(LIFT);
      if (P.x < L.lx) { P.x = L.lx; P.vx = Math.abs(P.vx) * .55; }
      else if (P.x > L.hx) { P.x = L.hx; P.vx = -Math.abs(P.vx) * .55; }
      sTo = LIFT;
      if (Math.abs(P.vx) < 260) { goal = nearest(P.x, P.y); mode = "land"; }
    } else if (goal) {
      // gliding onto a button with a little bounce
      const o = box(goal);
      [P.x, P.vx] = spring(P.x, P.vx, o.x, 340, 26, dt);
      [P.y, P.vy] = spring(P.y, P.vy, o.y, 340, 26, dt);
      P.w += (o.w - P.w) * .25; P.h += (o.h - P.h) * .25;
      sTo = mode === "rest" ? 1 : 1.06;
      if (mode === "land" && Math.hypot(o.x - P.x, o.y - P.y) < 3 && Math.hypot(P.vx, P.vy) < 60) {
        mode = "rest";
        const go = onLand; onLand = null;
        go?.(goal);
      }
    }
    [P.s, P.vs] = spring(P.s, P.vs, sTo, 500, 30, dt);
    // the whole bar leans after the lens, never more than 10px: the further you drag, and once you let go,
    // the faster it's sliding. pull past the first or last button and that's all you get, the bar just leans
    const bTo = mode === "drag" && finger && press ? 10 * Math.tanh((finger.cx - press.cx0) / 160)
      : mode === "coast" || mode === "land" ? 10 * Math.tanh(P.vx / 1400) : 0;
    [Bx, Bvx] = spring(Bx, Bvx, bTo, 260, 22, dt);
    const lTo = fx && (mode === "press" || mode === "drag" || mode === "coast") ? 1 : 0;
    [Lm, Lv] = spring(Lm, Lv, lTo, 420, 30, dt); if (Lm < 0) Lm = Lv = 0;
    // a tick each time the lens slides over another button, dragged or flicked
    const on = mode === "drag" || mode === "coast" ? nearest(P.x, P.y) : null;
    if (on && over && on !== over) sfx("move");
    over = on;
    paint(); fx?.draw();
    // stop the loop once it's settled (also while a finger is just resting on a button)
    const o = goal && box(goal);
    const settled = (mode === "rest" || mode === "press")
      && (!o || (Math.abs(o.x - P.x) < .3 && Math.abs(o.y - P.y) < .3 && Math.abs(P.vx) < 5 && Math.abs(P.vy) < 5))
      && Math.abs(P.s - sTo) < .002 && Math.abs(P.vs) < .01 && Math.abs(Lm - lTo) < .002 && Math.abs(Lv) < .01
      && Math.abs(Bx - bTo) < .05 && Math.abs(Bvx) < .5;
    if (!settled) { raf = requestAnimationFrame(step); return; }
    raf = 0;
    if (o) { P.x = o.x; P.y = o.y; P.vx = P.vy = 0; }
    P.s = sTo; P.vs = 0; Lm = lTo; Lv = 0; Bx = bTo; Bvx = 0; paint(); fx?.draw();
  }

  // puts the glass on a button: glides there if it's already showing, otherwise just appears
  const select = (b) => {
    current = b;
    for (const x of BTNS) x.setAttribute("aria-current", x === b ? "true" : "false");
    if (mode !== "rest") return;             // mid-gesture, the gesture decides where it goes
    goal = b;
    if (!b) { P.shown = false; paint(); fx?.draw(); return; }
    if (!P.shown || calm()) { jump(b); P.shown = true; paint(); fx?.draw(); if (calm()) return; }
    kick();
  };
  const mark = (name) => select(BTNS.find((b) => b.dataset.cmd === name) || null);
  const relayout = () => { measure(); if (goal && mode === "rest") { jump(goal); paint(); fx?.draw(); } };
  if (window.ResizeObserver) new ResizeObserver(afterFrame(relayout)).observe(chips);
  else addEventListener("resize", afterFrame(relayout));
  measure();

  // press, drag, flick
  let press = null;
  // clear isn't a section, so the glass never travels to it. it just fades out where it is
  const run = (b) => { if (!isClear(b)) select(b); typeAndRun(b.dataset.cmd); };
  chips.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || press) return;     // one finger at a time
    if (!boxes.length || !barW) measure();
    const p = local(e), b = nearest(p.x, p.y);
    if (!b) return;
    chips.setPointerCapture?.(e.pointerId);
    press = { id: e.pointerId, cx0: e.clientX, cy0: e.clientY, moved: false, hist: [{ ...p, t: performance.now() }] };
    if (calm() || isClear(b)) return;        // pressing clear leaves the glass alone
    // a press glides it gently to that button and swells it a bit; dragging takes over once you move
    onLand = null;
    if (!P.shown) { jump(b); P.s = .9; P.shown = true; }
    goal = b; mode = "press";
    thumb.classList.add("lift"); kick();
  });
  chips.addEventListener("pointermove", (e) => {
    if (!press || e.pointerId !== press.id) return;
    const p = local(e);
    press.hist.push({ ...p, t: performance.now() }); if (press.hist.length > 6) press.hist.shift();
    // counted on screen, so the bar springing back under a still finger doesn't count as a drag
    if (!press.moved && Math.hypot(e.clientX - press.cx0, e.clientY - press.cy0) > 6) {
      press.moved = true;
      if (calm()) return;
      if (!P.shown) { jump(nearest(p.x, p.y)); P.s = .9; P.shown = true; }
      mode = "drag"; thumb.classList.add("lift");
    }
    if (press.moved && !calm()) { finger = { ...p, cx: e.clientX }; kick(); }
  });
  const release = (go) => (e) => {
    if (!press || e.pointerId !== press.id) return;
    const was = press, p = e.clientX === undefined ? was.hist[was.hist.length - 1] : local(e);
    press = null; finger = null; thumb.classList.remove("lift");
    if (!go) { mode = "rest"; goal = current; P.shown = !!current; kick(); return; }
    if (calm() || !was.moved) { mode = "rest"; run(nearest(p.x, p.y)); return; }
    // how fast it was thrown, from the last tenth of a second only
    // (so holding still before letting go means it just drops where you are)
    const now = performance.now(), recent = was.hist.filter((h) => now - h.t < 100);
    if (recent.length > 1) {
      const a = recent[0], z = recent[recent.length - 1], dt = Math.max(16, z.t - a.t) / 1000;
      P.vx = (z.x - a.x) / dt;
    } else P.vx = 0;
    P.vy = 0;   // a flick only throws it sideways too
    mode = "coast"; onLand = run; kick();
  };
  chips.addEventListener("pointerup", release(true));
  chips.addEventListener("pointercancel", release(false));
  chips.addEventListener("lostpointercapture", release(false));
  // the pointer stuff above already ran the button, so eat the browser's own click (keyboard clicks still go through)
  chips.addEventListener("click", (e) => { if (e.detail > 0) { e.preventDefault(); e.stopPropagation(); } }, true);

  // ---------- light / dark ----------
  // starts on whatever the device uses and keeps following it, until you hit the sun/moon button.
  // after that your pick sticks (index.html reads it back before the page paints).
  const root = document.documentElement;
  const themeBtn = $("#theme");
  const systemTheme = () => (prefers("(prefers-color-scheme: light)") ? "light" : "dark");
  const picked = () => { try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark"; } catch { return false; } };
  const otherTheme = () => (root.dataset.theme === "dark" ? "light" : "dark");
  // everything that looks different per theme hangs off here: the button, and the glass light further down
  const onTheme = [];
  const applyTheme = (t) => {
    root.dataset.theme = t;
    themeBtn.setAttribute("aria-label", `Switch to ${otherTheme()} mode`);
    themeBtn.title = `Switch to ${otherTheme()} mode`;
    themeBtn.dataset.mode = t;
    for (const f of onTheme) f();
  };
  const setTheme = (t) => { try { localStorage.setItem("theme", t); } catch {} applyTheme(t); };
  themeBtn.onclick = () => { setTheme(otherTheme()); sfx(root.dataset.theme === "light" ? "on" : "off"); };
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => { if (!picked()) applyTheme(systemTheme()); });
  applyTheme(root.dataset.theme);   // index.html already picked it before the page painted
  CMDS.theme = {
    desc: "switch light / dark mode (or: theme light, theme dark)",
    run: ([t] = []) => {
      const want = t === "light" || t === "dark" ? t : otherTheme();
      setTheme(want);
      sfx(want === "light" ? "on" : "off");
      return note("Switched to " + want + " mode.");
    },
    ownSound: true,
  };

  // ---------- sound ----------
  // on unless you mute it. the speaker button and `sound` both flip it, and it remembers
  const soundBtn = $("#sound");
  const showSound = () => {
    const on = !!window.SFX?.on;
    soundBtn.dataset.mode = on ? "on" : "off";
    soundBtn.setAttribute("aria-pressed", on);
    soundBtn.setAttribute("aria-label", `Turn sound ${on ? "off" : "on"}`);
    soundBtn.title = `Turn sound ${on ? "off" : "on"}`;
  };
  const setSound = (v) => { window.SFX?.set(v); showSound(); };
  if (!window.SFX) soundBtn.hidden = true;   // sfx.js didn't load, so there's nothing to switch
  soundBtn.onclick = () => setSound(!window.SFX?.on);
  showSound();
  CMDS.sound = {
    desc: "ui sounds on / off (or: sound on, sound off)",
    run: ([v] = []) => {
      if (!window.SFX) return note("sound didn't load, try a refresh", "del");
      setSound(v === "on" || v === "off" ? v === "on" : !window.SFX.on);
      return note(window.SFX.on ? "Sound on. Tap the speaker or type sound to turn it off." : "Sound off.");
    },
    ownSound: true,
  };

  // ---------- mouse glow ----------
  // with a mouse the glass lights up around the cursor: a soft glow inside, and the edge brightens
  // as you get close. no hover on touch screens, so phones skip this.
  if (prefers("(hover: hover) and (pointer: fine)") && !solid()) {
    const panes = [...document.querySelectorAll(".glass, .win")].map((g) => ({ g, big: g.classList.contains("win"), was: {} }));
    // the main window is huge, so its light isn't a css gradient (repainting that every scroll frame is
    // what made spamming commands stutter). it's two small blobs, a soft glow and a rim light, that
    // just slide around. moving them is basically free, so they follow the mouse even mid-scroll
    for (const p of panes) if (p.big) {
      p.lights = ["soft", "rim"].map((k) => { const d = el("div", "wlight " + k); d.setAttribute("aria-hidden", "true"); d.append(el("i")); p.g.prepend(d); return d; });
    }
    let pt = null;
    // only touch a value when it actually changed
    const put = (p, k, v) => { if (p.was[k] !== v) { p.was[k] = v; p.g.style.setProperty(k, v); } };
    const glow = afterFrame(() => {
      for (const p of panes) {
        const r = pt && p.g.getBoundingClientRect(), x = pt ? pt.x - r.left : 0, y = pt ? pt.y - r.top : 0;
        const away = pt ? Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height)) : 999;
        const hl = away > 120 ? "0" : (1 - away / 120).toFixed(2);   // fades in as you get near
        if (p.lights) {
          if (p.was.hl !== hl) { p.was.hl = hl; for (const d of p.lights) d.style.opacity = hl; }
          const t = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
          if (hl !== "0" && p.was.t !== t) { p.was.t = t; for (const d of p.lights) d.firstChild.style.transform = t; }
          continue;
        }
        put(p, "--hl", hl);
        if (hl !== "0") { put(p, "--mx", Math.round(x) + "px"); put(p, "--my", Math.round(y) + "px"); }
      }
    });
    addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { pt = { x: e.clientX, y: e.clientY }; glow(); } }, { passive: true });
    root.addEventListener("pointerleave", () => { pt = null; glow(); });
    // the mouse can sit still while the window moves under it: scrolling, the window growing as output
    // comes in, or the browser being resized. all of those re-aim the light
    addEventListener("scroll", glow, { passive: true });
    addEventListener("resize", glow, { passive: true });
    if (window.ResizeObserver) { const ro = new ResizeObserver(glow); for (const p of panes) ro.observe(p.g); }
    // and while output is typing out the window grows a little every frame, so follow that too
    new MutationObserver(glow).observe(out, { childList: true, subtree: true, characterData: true });
  }

  // ---------- the dots react to you ----------
  // the grey dots get drawn on a canvas instead of css, so the ones near your mouse swell a little, light
  // up and lean away from it. kept cheap: the plain grid is drawn once into a spare canvas, and each frame
  // only copies back the small patch around the mouse and redraws the hundred-ish dots in it, all in a
  // few batched paths. it only reacts to a mouse (so it never fights touch scrolling), and nothing runs
  // while the mouse sits still
  (() => {
    if (calm() || !prefers("(hover: hover) and (pointer: fine)")) return;   // phones and reduced motion keep the css dots
    const cv = el("canvas", "bgdots"), c = cv.getContext("2d"), sc = el("canvas"), s2 = sc.getContext("2d");
    if (!c || !s2) return;
    cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv); root.classList.add("fx-dots");
    const G = 22, R = 110, PAD = 8;   // grid gap (same as the css), how far it reaches, room for pushed dots
    let vw = 0, vh = 0, dpr = 1, hi = "", raf = 0, lit = null;
    const P = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };   // eased mouse, where it's heading, how lit up it is
    const dot = (p, x, y, r) => { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); };
    const full = () => {
      // the canvas's own size, not the window's: a scrollbar would squash a window-sized grid sideways
      vw = cv.clientWidth || innerWidth; vh = cv.clientHeight || innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
      for (const k of [cv, sc]) { k.width = Math.round(vw * dpr); k.height = Math.round(vh * dpr); }
      const cs = getComputedStyle(root); hi = cs.getPropertyValue("--dot-hi").trim();
      // the plain grid, drawn once as one path
      s2.setTransform(dpr, 0, 0, dpr, 0, 0); s2.fillStyle = cs.getPropertyValue("--dot").trim();
      const p = new Path2D();
      for (let y = G / 2; y < vh + G; y += G) for (let x = G / 2; x < vw + G; x += G) dot(p, x, y, 1.3);
      s2.fill(p);
      c.drawImage(sc, 0, 0);   // resizing already wiped both canvases
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = s2.fillStyle;
      lit = null; if (P.a > 0) kick();
    };
    // puts the plain grid back in a box, then redraws the dots near the mouse swollen, pushed and tinted
    const paint = (x0, y0, x1, y1) => {
      // snapped to real pixels, so at 125% or 150% scaling the patch doesn't leave faint seams
      const snap = (v, f) => f(v * dpr) / dpr;
      x0 = Math.max(0, snap(x0, Math.floor)); y0 = Math.max(0, snap(y0, Math.floor)); x1 = Math.min(vw, snap(x1, Math.ceil)); y1 = Math.min(vh, snap(y1, Math.ceil));
      if (x1 <= x0 || y1 <= y0) return;
      const w = x1 - x0, h = y1 - y0;
      c.clearRect(x0, y0, w, h); c.drawImage(sc, x0 * dpr, y0 * dpr, w * dpr, h * dpr, x0, y0, w, h);
      if (P.a <= 0) return;
      const gone = new Path2D(), base = new Path2D(), tint = [new Path2D(), new Path2D(), new Path2D()];
      let any = false;
      for (let gy = Math.ceil((P.y - R - G / 2) / G) * G + G / 2; gy < P.y + R; gy += G) {
        for (let gx = Math.ceil((P.x - R - G / 2) / G) * G + G / 2; gx < P.x + R; gx += G) {
          const dx = gx - P.x, dy = gy - P.y, d = Math.hypot(dx, dy) || 1;
          if (d >= R) continue;
          const k = (1 - d / R) ** 2 * P.a, x = gx + dx / d * k * 4, y = gy + dy / d * k * 4, r = 1.3 * (1 + .45 * k);
          dot(gone, gx, gy, 2.2); dot(base, x, y, r); any = true;
          if (k > .08) dot(tint[Math.min(2, k * 3 | 0)], x, y, r);
        }
      }
      if (!any) return;
      // rub out the plain dots underneath in one go, then draw the moved ones
      c.globalCompositeOperation = "destination-out"; c.fill(gone); c.globalCompositeOperation = "source-over";
      c.fill(base);
      c.save(); c.fillStyle = hi;
      tint.forEach((p, i) => { c.globalAlpha = (i + 1) / 3; c.fill(p); });
      c.restore();
    };
    const frame = () => {
      raf = 0;
      P.x += (P.tx - P.x) * .3; P.y += (P.ty - P.y) * .3; P.a += (P.ta - P.a) * .14;
      const still = Math.abs(P.tx - P.x) < .3 && Math.abs(P.ty - P.y) < .3 && Math.abs(P.ta - P.a) < .01;
      if (still) { P.x = P.tx; P.y = P.ty; P.a = P.ta; }
      const r = R + PAD, box = [P.x - r, P.y - r, P.x + r, P.y + r];
      // one redraw covering where it was lit last frame and where it is now
      paint(...(lit ? [Math.min(box[0], lit[0]), Math.min(box[1], lit[1]), Math.max(box[2], lit[2]), Math.max(box[3], lit[3])] : box));
      lit = P.a > 0 ? box : null;
      if (!still) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const off = () => { if (P.ta) { P.ta = 0; kick(); } };
    addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      if (P.a < .02) { P.x = e.clientX; P.y = e.clientY; }   // coming back in: start where the mouse is, don't slide over
      P.tx = e.clientX; P.ty = e.clientY; P.ta = 1; kick();
    }, { passive: true });
    // the mouse left the page (or went into an embedded frame, which eats its moves)
    addEventListener("pointerout", (e) => { if (!e.relatedTarget || e.relatedTarget.tagName === "IFRAME") off(); });
    addEventListener("blur", off);
    full();
    // redrawing the whole grid isn't free, so wait till a resize settles (the old grid just stretches for a moment)
    let rt = 0;
    const later = () => { clearTimeout(rt); rt = setTimeout(full, 150); };
    if (window.ResizeObserver) new ResizeObserver(later).observe(cv); else addEventListener("resize", later);
    onTheme.push(full);   // new colours on a theme flip
  })();

  // ---------- liquid glass lensing ----------
  // chromium can run an svg filter on whatever's behind an element, so there the bars actually bend
  // the page near their rounded edges like real glass. other browsers keep the plain glass from the css.
  if (lensOK) {
    const svg = svgEl("svg", { "aria-hidden": "true" }), defs = svgEl("defs");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    svg.append(defs); document.body.append(svg);
    // displacement map: red pushes sideways, green pushes up/down, strongest right at the rim
    const EDGE = Math.tan(Math.PI / 2 - Math.asin(1 / 1.4));   // the bend right at the rim, so the map tops out at 1
    // zoom under 1 also shrinks the whole picture a little, like the app store's lens (needs the filter's
    // scale to turn px into map units)
    const mapURL = (w, h, fill) => {
      const c = el("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"), img = g.createImageData(w, h);
      fill(img.data);
      g.putImageData(img, 0, 0);
      return c.toDataURL();
    };
    // zoom gets a pass of its own, before the colour split, so red green and blue all shrink the same
    // (inside the split each colour shrank a different amount and fringed every label under the lens).
    // ZS is how far the map's 0-255 can push, in px
    const ZS = 32;
    const zoomMap = (w, h, zoom) => mapURL(w, h, (px) => {
      const k = (1 / zoom - 1) / ZS * 255, hx = w / 2, hy = h / 2;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        px[i] = 128 + (x + .5 - hx) * k; px[i + 1] = 128 + (y + .5 - hy) * k; px[i + 2] = 128; px[i + 3] = 255;
      }
    });
    const lensMap = (w, h, r, bezel, inset = 0) => {
      const c = el("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"), img = g.createImageData(w, h), px = img.data;
      const hx = w / 2, hy = h / 2, ix = hx - inset, iy = hy - inset;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 128; px[i + 3] = 255;
        const qx = Math.abs(x + .5 - hx) - (ix - r), qy = Math.abs(y + .5 - hy) - (iy - r);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
        const dist = r - ol - Math.min(Math.max(qx, qy), 0);     // how far inside the rounded edge
        if (dist <= 0 || dist >= bezel) continue;
        let nx, ny;
        if (ol > 0) { nx = ox / ol; ny = oy / ol; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
        nx *= Math.sign(x + .5 - hx) || 1; ny *= Math.sign(y + .5 - hy) || 1;
        // how much light bends at this depth, by snell's law on a rounded edge (same as the webgl lens)
        const xr = 1 - dist / bezel, ti = Math.asin(xr * xr), m = Math.tan(ti - Math.asin(Math.sin(ti) / 1.4)) / EDGE;
        px[i] = 128 - nx * m * 127; px[i + 1] = 128 - ny * m * 127;
      }
      g.putImageData(img, 0, 0);
      return c.toDataURL();
    };
    // inset: how far in from the node's edge the glass shape actually starts (the bottom bar's box is
    // bigger than the bar so the light and the lens have room to poke out)
    const lens = (node, id, inset = 0, radius = () => radiusOf(node), zoom = 1) => {
      let last = "", mapKey = "", map = "", zmap = "";
      const build = () => {
        if (!node.isConnected) return;   // (the drop goes away if webgl does)
        const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight), ih = h - 2 * inset;
        const r = Math.min(radius(), ih / 2, w / 2 - inset), bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
        if (!w || ih <= 0 || last === `${w}x${h}x${r}${bg}`) return;
        last = `${w}x${h}x${r}${bg}`;
        const bezel = Math.min(16, ih / 2), scale = Math.min(26, ih * .55);
        // the top bar sits inside the window, and chrome only hands it what's in the window, which is
        // see-through. the colour split below adds the three layers' alpha together, so anything see-through
        // came out as solid grey (really dark in light mode). laying the page colour under it first keeps it opaque
        // real glass splits colours a little where it bends light, so red, green and blue each get
        // pushed a slightly different amount. that's the faint rainbow fringe right at the rim
        const src = zmap ? "zoomed" : "soft";
        const split = (k, keep) => `<feDisplacementMap in="${src}" in2="map" scale="${(scale * k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${keep}"/>
          <feColorMatrix in="d${keep}" type="matrix" values="${keep === "r" ? "1 0 0 0 0" : "0 0 0 0 0"}  ${keep === "g" ? "0 1 0 0 0" : "0 0 0 0 0"}  ${keep === "b" ? "0 0 1 0 0" : "0 0 0 0 0"}  0 0 0 1 0" result="${keep}"/>`;
        const f = svgEl("filter", { id, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
        if (mapKey !== `${w}x${h}x${r}`) { mapKey = `${w}x${h}x${r}`; map = lensMap(w, h, r, bezel, inset); zmap = zoom === 1 ? "" : zoomMap(w, h, zoom); }   // a theme flip only changes the flood colour, so keep the slow pixel-by-pixel map
        f.innerHTML = `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
          <feFlood flood-color="${bg}" result="bg"/>
          <feMerge result="under"><feMergeNode in="bg"/><feMergeNode in="SourceGraphic"/></feMerge>
          <feGaussianBlur in="under" stdDeviation=".6" edgeMode="duplicate" result="soft"/>
          ${zmap ? `<feImage href="${zmap}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="zmap"/>
          <feDisplacementMap in="soft" in2="zmap" scale="${ZS}" xChannelSelector="R" yChannelSelector="G" result="zoomed"/>` : ""}
          ${split(1.14, "r")}${split(1, "g")}${split(.86, "b")}
          <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
          <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/>`;
        defs.querySelector("#" + id)?.remove();
        defs.append(f);
        const v = `url(#${id}) saturate(1.6)`;
        node.style.backdropFilter = v; node.style.webkitBackdropFilter = v;
      };
      build();
      // the map is drawn pixel by pixel, so dragging the window edge would redo it every frame. instead it
      // waits till you stop resizing, and the glass keeps the last one meanwhile
      let wait = 0;
      new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(build, 150); }).observe(node);
      onTheme.push(build);
    };
    lens($(".bar"), "lg-bar");
    lens(shell, "lg-chips", M, () => R);
    // the drag lens. webgl can't see the page, only a picture of the bar I draw for it, so in chrome the
    // lifted lens is a real element on top with the same bend filter, and it bends whatever's actually
    // under it: the labels, the bar's own edge, the text behind
    if (drops.length) lens(drops[0], "lg-drop", DROP_E, () => 999, ZOOM);
  }

  // the title bar gets the same light on its rim, and the same press lens as the bottom bar's highlight:
  // press the theme button or a dot and a drop of glass lifts off it, bending the bar under it, then
  // sinks back when you let go. the canvas pokes out E px past the bar so the drop can stand proud of it
  const barFx = (() => {
    const bar = $(".bar");
    if (solid()) return null;
    const cv = el("canvas", "barfx"); cv.setAttribute("aria-hidden", "true");
    let dead = false;
    const g = glassGL(cv, () => { dead = true; root.classList.remove("fx-bar"); });
    if (!g) return null;
    bar.append(cv); root.classList.add("fx-bar");
    const E = 14, tc = el("canvas");
    let w = 0, h = 0, r = 0, dpr = 1;
    const lay = () => {
      w = bar.offsetWidth; h = bar.offsetHeight; r = Math.min(radiusOf(bar), h / 2);
      if (dead || !w || !h) return;
      dpr = g.size(w + 2 * E, h + 2 * E, 3);
      g.set("uBc", E + w / 2, E + h / 2); g.set("uBh", w / 2, h / 2); g.set("uBr", r); g.light();
      g.edge(h); texture(); draw();
    };
    // a picture of the bar for the glass to bend: its fill and edge, the dots, the title and the sun/moon.
    // the edge band only ever looks outward past the rim, so a stale title there doesn't matter, but a
    // press redraws it anyway since the drop looks straight down at the title
    const texture = () => {
      const W = w + 2 * E, H = h + 2 * E, bx = bar.getBoundingClientRect();
      fit(tc, Math.round(W * dpr), Math.round(H * dpr));
      const c = tc.getContext("2d");
      const at = (n) => { const b = n.getBoundingClientRect(); return { x: E + b.left - bx.left, y: E + b.top - bx.top, w: b.width, h: b.height }; };
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the top bar sits on the window, not the page, so its bent edge has to see the window's tint too.
      // with just the page colour here the edge looked darker than the bar's surroundings
      lensBase(c, W, H, E, E, w, h, r, getComputedStyle(bar.parentElement).backgroundColor);
      for (const d of bar.querySelectorAll(".dots i")) {
        const o = at(d); c.beginPath(); c.arc(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, 0, 7); c.fillStyle = getComputedStyle(d).backgroundColor; c.fill();
      }
      const t = bar.querySelector(".title"), ts = getComputedStyle(t), to = at(t);
      c.font = `${ts.fontWeight} ${ts.fontSize} ${ts.fontFamily}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = ts.color;
      c.fillText(t.textContent, to.x + to.w / 2, to.y + to.h / 2 + .5, to.w);
      for (const svg of bar.querySelectorAll(".mode svg")) {
        if (getComputedStyle(svg).display === "none") continue;
        const o = at(svg);
        c.save(); c.translate(o.x, o.y); c.scale(o.w / 24, o.h / 24);
        c.strokeStyle = c.fillStyle = getComputedStyle(svg).color; c.lineWidth = 1.8; c.lineCap = c.lineJoin = "round";
        for (const n of svg.children) {
          const path = n.tagName === "circle" ? new Path2D() : new Path2D(n.getAttribute("d"));
          if (n.tagName === "circle") path.arc(+n.getAttribute("cx"), +n.getAttribute("cy"), +n.getAttribute("r"), 0, 7);
          svg.classList.contains("moon") ? c.fill(path) : c.stroke(path);
        }
        c.restore();
      }
      g.setTex(tc); g.set("uTexSize", W, H);
    };
    // the drop: grows from the size of what you pressed into the full lens. L is how far it's lifted
    const D = { x: 0, y: 0, w: 0, h: 0, LW: 0, LH: 0 };
    let L = 0, Lvel = 0, to = 0, raf = 0, prev = 0;
    function draw() {
      if (dead || !w) return;
      const la = clamp(L * 2.5, 0, 1);
      g.set("uLa", la);
      if (la > 0) {
        const e = clamp(L, 0, 1.2);
        g.set("uLc", D.x, D.y); g.set("uLh", (D.w + (D.LW - D.w) * e) / 2, (D.h + (D.LH - D.h) * e) / 2);
      }
      g.draw();
    }
    const step = (now) => {
      const dt = Math.min(.032, (now - prev) / 1000); prev = now;
      [L, Lvel] = spring(L, Lvel, to, 420, 30, dt); if (L < 0) L = Lvel = 0;
      const done = Math.abs(L - to) < .002 && Math.abs(Lvel) < .01;
      if (done) { L = to; Lvel = 0; }
      draw();
      raf = done ? 0 : requestAnimationFrame(step);
    };
    const go = (t) => { to = t; if (!raf) { prev = performance.now(); raf = requestAnimationFrame(step); } };
    bar.addEventListener("pointerdown", (e) => {
      const hit = e.target.closest?.(".dots i, .mode");
      if (dead || calm() || !hit || !w) return;
      const bx = bar.getBoundingClientRect(), b = hit.getBoundingClientRect();
      D.x = E + b.left - bx.left + b.width / 2; D.y = E + b.top - bx.top + b.height / 2; D.w = b.width; D.h = b.height;
      // a dot gets a round drop, a button a capsule, both standing a little taller than the bar
      D.LH = Math.round(Math.min(h + 2 * E - 4, (b.height + 12) * 1.18)); D.LW = hit.matches(".dots i") ? D.LH : Math.round(Math.max(D.LH * 1.45, b.width + 22));
      g.lens(D.LH); texture(); go(1);
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) bar.addEventListener(ev, () => { if (to) go(0); });
    lay();
    if (window.ResizeObserver) new ResizeObserver(afterFrame(lay)).observe(bar);
    return { lay };
  })();
  // light and dark mode light the glass a bit differently, and the lens's picture has to be redrawn
  onTheme.push(() => { barFx?.lay(); if (fx) { fx.light(); fx.texture(); fx.draw(true); } });

  // ---------- start ----------
  drawFetch();
  // tick right on the second (a plain setInterval slowly drifts off it, so I re-aim every time).
  // background tabs get their timers slowed down, so catch up when the tab comes back too
  // nobody sees a hidden tab, so it skips the work there and catches up the moment you're back
  const tick = () => setTimeout(() => { if (!document.hidden) tickLive(); tick(); }, 1000 - (Date.now() % 1000) + 5);
  tick();
  document.addEventListener("visibilitychange", () => { paintWhere(); if (!document.hidden) tickLive(); });
  const [, tm, td] = today();
  const welcome = () => out.append(line([["Welcome! Type ", "dim"], ["help", "k"], [" and press Enter, or tap a command below.", "dim"],
    ...(bm === tm && bd === td ? [["  (it's my birthday today)", "add"]] : [])]));
  paintWhere();
  // a broken link like /#% can't be decoded, so it's just ignored instead of stopping the whole page
  const route = () => { let h = ""; try { h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); } catch {} if (ROUTES.includes(h)) exec(h); };
  if (prefers("(pointer: fine)")) input.focus({ preventScroll: true });

  // first visit of the session gets a little intro: the prompt types neofetch by itself, then my header shows up.
  // it's skipped if you've seen it already, came in on a link like /#about, or turned motion off,
  // and any key, tap or link cuts it short so nobody has to sit through it
  const intro = () => new Promise((done) => {
    let seen = true;
    try { seen = !!sessionStorage.getItem("intro"); sessionStorage.setItem("intro", "1"); } catch {}
    if (seen || calm() || location.hash.length > 1) return done();
    const word = "neofetch", skips = ["keydown", "pointerdown", "hashchange"];
    let i = 0, t;
    const finish = (e) => {
      clearTimeout(t);
      for (const ev of skips) removeEventListener(ev, finish, true);
      if (e?.key === "Enter" && e.target === input) e.preventDefault();   // don't let the skip also run a blank command (a focused button still works)
      input.value = "";                             // a skipping keypress then types into a clean prompt
      fetchBox.classList.remove("boot");
      fitArt();
      if (!e) fetchBox.animate?.([{ opacity: 0, transform: "translateY(6px)" }, {}], { duration: 350, easing: "ease-out" });
      done();
    };
    const type = () => {
      if (i < word.length) { input.value = word.slice(0, ++i); sfx("key"); t = setTimeout(type, rand(55, 110)); }
      else t = setTimeout(() => finish(), 280);
    };
    fetchBox.classList.add("boot");
    for (const ev of skips) addEventListener(ev, finish, true);
    t = setTimeout(type, 450);
  });
  // a link like /#about scrolls straight past my face, so it only prints in when you can see it
  intro().then(() => { if (location.hash.length < 2) { printIn(); sfx("fall"); } welcome(); route(); addEventListener("hashchange", route); });
}
