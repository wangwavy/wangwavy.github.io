// Terminal engine. Content lives in data.js; you rarely need to edit this file.
// To add a command: add an entry to CMDS below with a description and a run().
{
  const S = window.SITE;
  const $ = (s) => document.querySelector(s);
  const out = $("#out"), input = $("#cmd"), form = $("#prompt"), term = $("#term");

  // ---------- tiny DOM helpers (all text goes in as text, never HTML) ----------
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const span = (text, cls) => el("span", cls, text);
  const link = (text, href, cls = "v") => {
    const a = el("a", cls, text);
    if (/^https:\/\//.test(href) || /^[\w.-]+\.pdf$/.test(href)) a.href = href;
    a.target = "_blank"; a.rel = "noopener";
    return a;
  };
  // parts: strings, Nodes, or [text, class]
  const line = (parts, cls = "") => {
    const d = el("div", "ln " + cls);
    for (const p of [].concat(parts)) d.append(Array.isArray(p) ? span(p[0], p[1]) : p);
    return d;
  };
  const kv = (key, val, vcls = "v") => {
    const d = el("div", "kv");
    const v = val instanceof Node ? val : span(val, vcls);
    v.classList.add("val");
    d.append(span(". ", "cc"), span(key, "k"), ":", span("", "lead"), v);
    return d;
  };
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

  // ---------- uptime from birthday ----------
  const uptime = () => {
    const [by, bm, bd] = S.birthday.split("-").map(Number);
    const t = new Date();
    let y = t.getFullYear() - by, m = t.getMonth() + 1 - bm, d = t.getDate() - bd;
    if (d < 0) { m -= 1; d += new Date(t.getFullYear(), t.getMonth(), 0).getDate(); }
    if (m < 0) { y -= 1; m += 12; }
    const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    return `${pl(y, "year")}, ${pl(m, "month")}, ${pl(d, "day")}`;
  };

  // ---------- header (neofetch) ----------
  const drawFetch = () => {
    $("#art").textContent = S.art.replace(/^\n+|\n+$/g, "");
    const p = $("#panel");
    p.replaceChildren();
    const head = rule();
    head.classList.add("head");
    const who = el("span");
    who.append(span(S.user), span("@", "cc"), span(S.host));
    head.prepend(who);
    p.append(head);
    for (const [k, v, c] of S.info) p.append(kv(k, v === "@uptime" ? uptime() : v, c || "v"));
    p.append(blank());
    p.append(kv("Languages", S.skills.map((s) => s[0]).join(", ")));
    p.append(kv("Spoken", S.languages.map((l) => l[0]).join(", ")));
    p.append(blank());
    for (const [k, label, href] of S.contact) {
      const row = kv(k, href ? link(label, href) : label);
      row.dataset.k = k;
      p.append(row);
    }
    fitArt();
  };
  // Size the ASCII portrait so its bottom lines up with one row of the panel (S.artAlign, e.g. "Instagram").
  const fitArt = () => {
    const art = $("#art"), row = $(`#panel [data-k="${S.artAlign}"]`);
    art.style.fontSize = "";
    if (!row || getComputedStyle($(".fetch")).gridTemplateColumns.split(" ").length < 2) return;
    const lines = art.textContent.split("\n").length;
    const target = row.getBoundingClientRect().bottom - art.getBoundingClientRect().top;
    if (target > 0) art.style.fontSize = Math.max(6, Math.min(16, target / (lines * 1.2))) + "px";
  };
  addEventListener("resize", fitArt);
  document.fonts?.ready.then(fitArt);

  // ---------- commands ----------
  const section = (title, nodes) => [rule(title), ...nodes];
  const CMDS = {
    help: { desc: "list commands", run: () => {
      const g = el("div", "cmds");
      for (const [name, c] of Object.entries(CMDS)) {
        if (c.hidden) continue;
        const b = link(name, "", "k"); b.removeAttribute("target"); b.href = "#" + name;
        b.onclick = (e) => { e.preventDefault(); exec(name); };
        g.append(b, span(c.desc, "dim"));
      }
      return [line([["Commands", "add"], ["  (tab completes, ↑ ↓ for history)", "dim"]]), g];
    }},
    about: { desc: "who I am", run: () => section("About", [
      ...S.about.map((t) => line(t, "para")),
      line([["  focus", "k"], ": ", [S.focus, "v"]]),
    ])},
    experience: { desc: "where I've worked", run: () => section("Experience", S.experience.flatMap((j) => {
      const top = kv("", "");
      top.replaceChildren(span(". ", "cc"), span(j.role, "k"), span(" @ ", "cc"), span(j.org, "v"), span("", "lead"), span(j.dates, "val"));
      return [top, ...j.points.map((p) => line([["> ", "cc"], p], "indent"))];
    }))},
    education: { desc: "where I study", run: () => section("Education", S.education.flatMap((e) => [
      kv(e.school, e.dates, ""),
      line([["> ", "cc"], e.course, ...(e.note ? [[" | ", "cc"], [e.note, "add"]] : [])], "indent"),
    ]))},
    skills: { desc: "languages and tools", run: () => section("Skills", [
      ...S.skills.map(([k, n]) => kv(k, bar(n))),
      blank(),
      kv("IDE", S.ide),
      ...S.languages.map(([k, v]) => kv(k, v)),
    ])},
    projects: { desc: "things I've built", run: () => section("Projects", S.projects.map((p) => {
      const d = el("div", "proj");
      const name = p.link ? link(p.name, p.link, "k") : span(p.name, "k");
      d.append(line([["~/", "cc"], name, ...p.tags.map((t) => [` [${t}]`, "dim"])]), line(p.desc, "desc"));
      return d;
    }))},
    certs: { desc: "certifications and awards", run: () => [
      ...section("Certifications", S.certs.map(([who, what, when]) => {
        const r = kv("", "");
        r.replaceChildren(span(". ", "cc"), span(who, "k w"), span(what), span("", "lead"), span(when, "v val"));
        return r;
      })),
      ...CMDS.awards.run(),
    ]},
    awards: { desc: "awards", run: () => section("Awards", S.awards.map((a) => line([["* ", "add"], a], "indent")))},
    hobbies: { desc: "off the clock", run: () => section("Hobbies", S.hobbies.map(([k, v]) => kv(k, v)))},
    contact: { desc: "how to reach me", run: () => {
      const rows = S.contact.map(([k, label, href]) => kv(k, href ? link(label, href) : label));
      if (S.cvFile) {
        const c = link("type cv to view", "", "k"); c.removeAttribute("target"); c.href = "#cv";
        c.onclick = (e) => { e.preventDefault(); exec("cv"); };
        rows.push(kv("CV", c));
      }
      return section("Contact", rows);
    }},
    github: { desc: "live GitHub stats", run: githubStats },
    cv: { desc: "view my CV", run: () => {
      if (!S.cvFile) return [line(["My full CV is on ", link("LinkedIn", S.contact.find((c) => c[0] === "LinkedIn")?.[2] || ""), "."])];
      const dl = link("download", S.cvFile); dl.setAttribute("download", "Jia-Wang-CV.pdf");
      const frame = el("iframe", "cvframe");
      frame.src = S.cvFile; frame.title = "Jia Wang's CV"; frame.loading = "lazy";
      return section("CV", [line([["  ", ""], link("open in a new tab", S.cvFile), ["  ·  ", "cc"], dl]), frame]);
    }},
    neofetch: { desc: "show the header again", run: () => { drawFetch(); window.scrollTo({ top: 0, behavior: "smooth" }); return [line([["Scrolled up to the header.", "dim"]])]; }},
    ls: { desc: "list files", run: () => [line(["about.txt  experience.log  education.txt  skills.json  ",
      ["projects/", "v"], "  certs.txt  awards.txt  hobbies.txt  contact.txt  cv.pdf"])] },
    cat: { desc: "read a file, e.g. cat about.txt", run: (args) => {
      const f = (args[0] || "").replace(/\/$/, "").replace(/\.\w+$/, "");
      if (!f) return [line([["cat: name a file. Try ", "dim"], ["ls", "k"]])];
      if (CMDS[f] && FILES.includes(f)) return CMDS[f].run([]);
      return [line([[`cat: ${args[0]}: No such file`, "del"]])];
    }},
    open: { desc: "open a link, e.g. open github", run: (args) => {
      const c = S.contact.find((x) => x[0].toLowerCase() === (args[0] || "").toLowerCase());
      if (!c || !c[2]) return [line([["usage: open " + S.contact.filter((x) => x[2]).map((x) => x[0].toLowerCase()).join(" | "), "dim"]])];
      try { window.open(c[2], "_blank", "noopener"); } catch {}
      return [line(["Opening ", link(c[1], c[2]), " ..."])];
    }},
    history: { desc: "past commands", run: () => hist.length
      ? hist.map((h, i) => line([[String(i + 1).padStart(3, " ") + "  ", "cc"], h]))
      : [line([["No history yet.", "dim"]])] },
    clear: { desc: "clear the screen", run: () => { out.replaceChildren(); return null; }},
    whoami: { hidden: true, run: () => [line("Jia Wang. Student, game developer, automation tinkerer.")] },
    pwd: { hidden: true, run: () => [line("/home/jia")] },
    date: { hidden: true, run: () => [line(new Date().toString())] },
    echo: { hidden: true, run: (args) => [line(args.join(" "))] },
    sudo: { hidden: true, run: () => [line([[`${S.user} is not in the sudoers file. This incident will be reported.`, "del"]])] },
    exit: { hidden: true, run: () => [line([["There's no exit, only ", "dim"], ["contact", "k"], [".", "dim"]])] },
  };
  const FILES = ["cv", "about", "experience", "education", "skills", "projects", "certs", "awards", "hobbies", "contact"];
  const ALIAS = { exp: "experience", work: "experience", edu: "education", study: "education", proj: "projects", certifications: "certs",
    "?": "help", man: "help", cls: "clear", gh: "github", resume: "cv", fetch: "neofetch" };

  // ---------- live GitHub stats ----------
  async function githubStats() {
    // The same numbers as the GitHub card: its card_stats.json is refreshed by the card's GitHub Action.
    const getJSON = (url, opts) => fetch(url, opts).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
    const n = (x) => Number(x || 0).toLocaleString("en");
    let g = null, live = true;
    try { g = await getJSON(S.githubStatsUrl, { cache: "no-store" }); } catch { g = S.githubSaved; live = false; }
    const loc = el("span");
    loc.append(span(n(g.additions - g.deletions), "v"), span(" ( ", ""), span(n(g.additions) + "++", "add"),
      span(", ", ""), span(n(g.deletions) + "--", "del"), span(" )", ""));
    const rows = [
      kv("Repos", `${n(g.repos)} {Contributed: ${n(g.contributed ?? g.repos)}}`),
      kv("Stars", n(g.stars)),
      kv("Commits", n(g.commits)),
      kv("Followers", n(g.followers)),
      kv("Lines of Code", loc),
      line([["  " + (live ? `Updated ${g.updated}.` : `Live stats didn't load, so these are from ${g.updated}. Run github again to retry.`), "dim"]]),
    ];
    // recently pushed public repos, if GitHub's API answers
    try {
      const repos = await getJSON(`https://api.github.com/users/${S.handle}/repos?sort=pushed&per_page=100`,
        { headers: { Accept: "application/vnd.github+json" } });
      const recent = repos.filter((r) => !r.fork).slice(0, 5);
      if (recent.length) rows.push(blank(), line([["Recently pushed:", "dim"]]),
        ...recent.map((r) => line([["> ", "cc"],
          /^https:\/\/github\.com\//.test(r.html_url) ? link(r.name, r.html_url, "k") : span(r.name, "k"),
          ...(r.language ? [[` [${r.language}]`, "dim"]] : []),
          ...(r.description ? [["  " + r.description, ""]] : [])], "indent")));
    } catch {}
    return section(live ? "GitHub (live)" : "GitHub", rows);
  }

  // ---------- run a command ----------
  const hist = [];
  let hpos = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function exec(raw, { echo = true, record = true } = {}) {
    const text = raw.trim();
    if (record && text) { hist.push(text); }
    hpos = hist.length;
    const [first = "", ...args] = text.split(/\s+/);
    const name = ALIAS[first.toLowerCase()] || first.toLowerCase();
    const cmd = CMDS[name];
    if (typeof mark === "function" && cmd) mark(name === "clear" ? "" : name);

    const blk = el("div", "blk");
    if (echo) blk.append(line([["jia@wang", "add"], ":", ["~", "v"], "$ ", text], "echo"));
    out.append(blk);
    if (!text) return;

    let nodes;
    if (!cmd) {
      const near = Object.keys(CMDS).find((k) => k.startsWith(name.slice(0, 2)) && !CMDS[k].hidden);
      nodes = [line([[`command not found: ${first}`, "del"], ["  Try ", "dim"], [near || "help", "k"]])];
    } else {
      const wait = line([["working", "dim"]], "spin");
      blk.append(wait);
      nodes = await cmd.run(args);
      wait.remove();
      if (nodes === null) return;  // clear
      if (FILES.includes(name) && location.hash !== "#" + name) {
        try { history.replaceState(null, "", "#" + name); } catch {}
      }
    }
    for (const n of nodes) blk.append(n);
    const tall = blk.offsetHeight > window.innerHeight * 0.6;
    (tall ? blk : form).scrollIntoView({ block: tall ? "start" : "end", behavior: reduce ? "auto" : "smooth" });
    if (!reduce) await stream(nodes);
  }

  // ---------- AI-style streaming: text appears a few letters at a time ----------
  // Fast on purpose (about 0.7s for any answer). A key press or tap shows it all at once.
  let skip = null;
  function stream(nodes) {
    const texts = [];
    for (const n of nodes) {
      const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) texts.push([w.currentNode, w.currentNode.data]);
    }
    const total = texts.reduce((s, t) => s + t[1].length, 0);
    if (!total) return Promise.resolve();
    for (const [t] of texts) t.data = "";
    const per = Math.max(2, Math.ceil(total / 42));   // 42 frames, about 0.7s
    let i = 0, shown = 0;
    return new Promise((done) => {
      const finish = () => { for (const [t, full] of texts) t.data = full; skip = null; done(); };
      skip = finish;
      const tick = () => {
        if (skip !== finish) return;
        let budget = per;
        while (budget > 0 && i < texts.length) {
          const [t, full] = texts[i];
          const take = Math.min(budget, full.length - t.data.length);
          t.data = full.slice(0, t.data.length + take);
          budget -= take; shown += take;
          if (t.data.length === full.length) i++;
        }
        if (i >= texts.length) finish(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  addEventListener("keydown", () => skip && skip());
  addEventListener("pointerdown", () => skip && skip());

  // a button "types" its command into the prompt first, like a person would
  let busy = false;
  async function typeAndRun(c) {
    if (skip) skip();
    if (busy) return;
    if (reduce) return exec(c);
    busy = true;
    input.value = "";
    for (const ch of c) { input.value += ch; await new Promise((r) => setTimeout(r, 22)); }
    input.value = "";
    busy = false;
    exec(c);
  }

  // ---------- input ----------
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input.value;
    input.value = "";
    exec(v);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); if (hpos > 0) input.value = hist[--hpos]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hpos = Math.min(hist.length, hpos + 1); input.value = hist[hpos] || ""; }
    else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.value.split(" ");
      const pool = parts.length > 1
        ? ({ cat: FILES.map((f) => f + (f === "projects" ? "/" : f === "experience" ? ".log" : f === "skills" ? ".json" : ".txt")),
             open: S.contact.filter((c) => c[2]).map((c) => c[0].toLowerCase()) }[parts[0]] || [])
        : Object.keys(CMDS).filter((k) => !CMDS[k].hidden);
      const last = parts[parts.length - 1];
      const hits = pool.filter((p) => p.startsWith(last));
      if (hits.length === 1) { parts[parts.length - 1] = hits[0]; input.value = parts.join(" ") + (parts.length === 1 ? " " : ""); }
      else if (hits.length > 1) out.append(line([[hits.join("   "), "dim"]]));
    }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); mark(""); }
  });
  // click anywhere in the terminal (not on a link or text selection) to type
  term.addEventListener("click", (e) => {
    if (e.target.closest("a, button") || String(getSelection()) || !matchMedia("(pointer: fine)").matches) return;
    input.focus({ preventScroll: true });
  });

  // ---------- buttons ----------
  const chips = $("#chips");
  // [label, command]: short labels so they fit evenly on a phone
  const TABS = [["about", "about"], ["projects", "projects"], ["skills", "skills"], ["work", "experience"], ["study", "education"],
    ["certs", "certs"], ["contact", "contact"], ["github", "github"], ["help", "help"], ["clear", "clear"]];
  for (const [label, c] of TABS) {
    const b = el("button", "", label);
    b.type = "button";
    b.dataset.cmd = c;
    b.onclick = () => typeAndRun(c);
    chips.append(b);
  }
  // highlight the button for the section on screen, like a selected tab.
  // The highlight is a drop of glass moved by a small spring simulation: it glides between buttons,
  // lifts and follows a press-and-drag, and a flick sends it sliding with momentum until it settles
  // on a command, which then runs.
  const thumb = el("span", "thumb");
  thumb.setAttribute("aria-hidden", "true");
  chips.prepend(thumb);
  const btns = () => [...chips.querySelectorAll("button")];
  const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const center = (b) => ({ x: b.offsetLeft + b.offsetWidth / 2, y: b.offsetTop + b.offsetHeight / 2 });
  // nearest button to a point in the bar's own coordinates (so a press in the gaps still counts)
  const nearest = (x, y) => {
    let best = null, bd = Infinity;
    for (const b of btns()) { const c = center(b), d = Math.hypot((c.x - x) / b.offsetWidth, (c.y - y) / b.offsetHeight); if (d < bd) { bd = d; best = b; } }
    return best;
  };
  const local = (e) => { const r = chips.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const P = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, w: 0, h: 0, shown: false };
  let mode = "rest";           // rest | press | drag | coast | land
  const LIFT = 1.1;
  const isClear = (b) => b && b.dataset.cmd === "clear";
  // keeps the glass inside the bar: past an edge it gives a little, like a rubber band, then stops
  const band = (v, lo, hi) => v < lo ? lo - Math.min(3, (lo - v) * .15) : v > hi ? hi + Math.min(3, (v - hi) * .15) : v;
  const limits = (s) => { const hw = P.w * s / 2 + 4, hh = P.h * s / 2 + 3; return { lx: hw, hx: chips.clientWidth - hw, ly: hh, hy: chips.clientHeight - hh }; };
  let current = null, goal = null, finger = null, onLand = null, raf = 0, last = 0;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const spring = (pos, vel, to, k, c, dt) => { const a = -k * (pos - to) - c * vel; vel += a * dt; return [pos + vel * dt, vel]; };
  const paint = () => {
    const sp = Math.hypot(P.vx, P.vy), st = reduceMotion() ? 0 : Math.min(.22, sp / 4000);
    const ang = sp > 1 ? Math.abs(P.vx) / sp : 1;          // stretch along the direction of travel
    const sx = P.s * (1 + st * ang - st * .5 * (1 - ang)), sy = P.s * (1 + st * (1 - ang) - st * .5 * ang);
    thumb.style.width = P.w + "px"; thumb.style.height = P.h + "px";
    thumb.style.transform = `translate(${P.x - P.w / 2}px, ${P.y - P.h / 2}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    thumb.classList.toggle("on", P.shown);
    // labels swell as the glass passes over them, like looking through a lens
    const lifted = mode === "drag" || mode === "coast";
    for (const b of btns()) {
      const c = center(b), o = Math.max(0, 1 - Math.abs(c.x - P.x) / b.offsetWidth) * Math.max(0, 1 - Math.abs(c.y - P.y) / b.offsetHeight);
      b.style.transform = lifted && o > 0 && !reduceMotion() ? `scale(${(1 + .14 * o).toFixed(3)})` : "";
    }
  };
  const jump = (b) => { const c = center(b); Object.assign(P, { x: c.x, y: c.y, vx: 0, vy: 0, w: b.offsetWidth, h: b.offsetHeight }); };
  function step(now) {
    const dt = Math.min(.032, (now - last) / 1000); last = now;
    const box = { w: chips.clientWidth, h: chips.clientHeight };
    let sTo = 1;
    if (mode === "drag" && finger) {
      // follows the finger closely, with just enough lag to feel like it has weight, but stays in the bar
      const L = limits(LIFT);
      [P.x, P.vx] = spring(P.x, P.vx, band(finger.x, L.lx, L.hx), 900, 45, dt);
      [P.y, P.vy] = spring(P.y, P.vy, band(finger.y, L.ly, L.hy), 900, 45, dt);
      sTo = LIFT;
      const nb = nearest(P.x, P.y); P.w += (nb.offsetWidth - P.w) * .3; P.h += (nb.offsetHeight - P.h) * .3;
    } else if (mode === "coast") {
      // a flick keeps it sliding; friction slows it and the ends of the bar bounce it back
      const f = Math.pow(.04, dt);                          // keeps 4% of its speed after one second
      P.vx *= f; P.vy *= f; P.x += P.vx * dt; P.y += P.vy * dt;
      const L = limits(LIFT);
      if (P.x < L.lx) { P.x = L.lx; P.vx = Math.abs(P.vx) * .55; } else if (P.x > L.hx) { P.x = L.hx; P.vx = -Math.abs(P.vx) * .55; }
      if (P.y < L.ly) { P.y = L.ly; P.vy = Math.abs(P.vy) * .55; } else if (P.y > L.hy) { P.y = L.hy; P.vy = -Math.abs(P.vy) * .55; }
      sTo = LIFT;
      if (Math.hypot(P.vx, P.vy) < 260) { goal = nearest(P.x, P.y); mode = "land"; }
    } else if (goal) {
      // land and rest: a slightly bouncy spring onto the button
      const c = center(goal);
      [P.x, P.vx] = spring(P.x, P.vx, c.x, 340, 26, dt);
      [P.y, P.vy] = spring(P.y, P.vy, c.y, 340, 26, dt);
      P.w += (goal.offsetWidth - P.w) * .25; P.h += (goal.offsetHeight - P.h) * .25;
      sTo = mode === "land" ? 1.06 : mode === "press" ? 1.06 : 1;
      if (mode === "land" && Math.hypot(c.x - P.x, c.y - P.y) < 3 && Math.hypot(P.vx, P.vy) < 60) {
        mode = "rest"; const run = onLand; onLand = null; run && run(goal);
      }
    }
    [P.s, P.vs] = spring(P.s, P.vs, sTo, 500, 30, dt);
    paint();
    const c = goal && center(goal);
    const still = mode === "rest" && (!goal || (Math.abs(c.x - P.x) < .3 && Math.abs(c.y - P.y) < .3 && Math.abs(P.vx) < 5 && Math.abs(P.vy) < 5)) && Math.abs(P.s - 1) < .002 && Math.abs(P.vs) < .01;
    if (still) { if (goal) jump(goal); P.s = 1; P.vs = 0; paint(); raf = 0; } else raf = requestAnimationFrame(step);
  }
  // show the glass on a button; it glides there if it's already showing, or appears in place if not
  const select = (b) => {
    current = b;
    for (const x of btns()) x.setAttribute("aria-current", x === b ? "true" : "false");
    if (mode === "press" || mode === "drag" || mode === "coast" || mode === "land") return;
    goal = b;
    if (!b) { P.shown = false; paint(); return; }
    if (!P.shown || reduceMotion()) { jump(b); P.shown = true; paint(); if (reduceMotion()) return; }
    mode = "rest"; kick();
  };
  const mark = (name) => select(btns().find((b) => b.dataset.cmd === name) || null);
  if (window.ResizeObserver) new ResizeObserver(() => { if (goal && mode === "rest") { jump(goal); paint(); } }).observe(chips);

  // press, drag and flick
  let press = null;
  // clear isn't a section, so the glass never travels to it: it just fades out where it is
  const run = (b) => { if (!isClear(b)) select(b); typeAndRun(b.dataset.cmd); };
  chips.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const p = local(e), b = nearest(p.x, p.y);
    if (!b) return;
    chips.setPointerCapture?.(e.pointerId);
    press = { x0: p.x, y0: p.y, moved: false, hist: [{ ...p, t: performance.now() }] };
    if (reduceMotion()) return;
    press.b = b; onLand = null;
    if (isClear(b)) return;                                 // pressing clear leaves the glass alone
    // a press glides the glass gently to that button and swells it a little; dragging takes over once you move
    if (!P.shown) { jump(b); P.s = .9; P.shown = true; }
    goal = b; mode = "press";
    thumb.classList.add("lift"); kick();
  });
  chips.addEventListener("pointermove", (e) => {
    if (!press) return;
    const p = local(e);
    if (!press.moved && Math.hypot(p.x - press.x0, p.y - press.y0) > 6) {
      press.moved = true;
      if (reduceMotion()) return;
      if (!P.shown) { jump(nearest(p.x, p.y)); P.s = .9; P.shown = true; }
      mode = "drag"; thumb.classList.add("lift");
    }
    press.hist.push({ ...p, t: performance.now() }); if (press.hist.length > 6) press.hist.shift();
    finger = p; kick();
  });
  const release = (go) => (e) => {
    if (!press) return;
    const p = e.clientX === undefined ? press.hist[press.hist.length - 1] : local(e), was = press;
    press = null; finger = null; thumb.classList.remove("lift");
    if (!go) { mode = "rest"; goal = current; P.shown = !!current; kick(); return; }
    if (reduceMotion() || !was.moved) { mode = "rest"; return run(nearest(p.x, p.y)); }
    // release speed from the last few moves
    // (only moves from the last tenth of a second count, so holding still before letting go means no slide)
    const now = performance.now(), recent = was.hist.filter((h) => now - h.t < 100);
    if (recent.length > 1) {
      const a = recent[0], z = recent[recent.length - 1], dt = Math.max(16, z.t - a.t) / 1000;
      P.vx = (z.x - a.x) / dt; P.vy = (z.y - a.y) / dt;
    } else { P.vx = 0; P.vy = 0; }
    mode = "coast"; onLand = run; kick();
  };
  chips.addEventListener("pointerup", release(true));
  chips.addEventListener("pointercancel", release(false));
  // pointer presses are handled above; this stops the browser's own click from running a button twice
  chips.addEventListener("click", (e) => { if (e.detail > 0) { e.preventDefault(); e.stopPropagation(); } }, true);

  // ---------- light / dark ----------
  // Starts on the device's own setting; the button in the title bar switches it and remembers the choice.
  const root = document.documentElement;
  const themeBtn = $("#theme");
  const deviceTheme = () => (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const shownTheme = () => root.dataset.theme || deviceTheme();
  const paintThemeBtn = () => {
    const next = shownTheme() === "dark" ? "light" : "dark";
    themeBtn.setAttribute("aria-label", `Switch to ${next} mode`);
    themeBtn.title = `Switch to ${next} mode`;
    themeBtn.dataset.mode = shownTheme();
  };
  const setTheme = (t) => {
    root.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch {}
    paintThemeBtn();
  };
  themeBtn.onclick = () => setTheme(shownTheme() === "dark" ? "light" : "dark");
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", paintThemeBtn);
  paintThemeBtn();
  CMDS.theme = {
    desc: "switch light / dark mode (or: theme light, theme dark)",
    run: (args = []) => {
      const want = args[0] === "light" || args[0] === "dark" ? args[0] : (shownTheme() === "dark" ? "light" : "dark");
      setTheme(want);
      return [line([["Switched to " + want + " mode.", "dim"]])];
    },
  };

  // ---------- pointer glow ----------
  // With a mouse or pen, the glass lights up around the pointer: a soft glow inside and a brighter
  // rim where it comes close. Touch screens don't get it (there's no pointer hovering).
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !reduceTransparency()) {
    const panes = [...document.querySelectorAll(".glass, .win")];
    let pt = null, queued = false;
    const glow = () => {
      queued = false;
      for (const g of panes) {
        const r = g.getBoundingClientRect();
        if (!pt) { g.style.setProperty("--hl", 0); continue; }
        const x = pt.x - r.left, y = pt.y - r.top;
        const dx = Math.max(0, -x, x - r.width), dy = Math.max(0, -y, y - r.height), out = Math.hypot(dx, dy);
        g.style.setProperty("--mx", x + "px"); g.style.setProperty("--my", y + "px");
        g.style.setProperty("--hl", out > 120 ? 0 : (1 - out / 120).toFixed(2));   // fades in as the pointer gets near
      }
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(glow); } };
    addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; pt = { x: e.clientX, y: e.clientY }; ask(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { pt = null; ask(); });
    addEventListener("scroll", ask, { passive: true });
  }

  // ---------- Liquid Glass lensing ----------
  // Chromium can run an SVG filter on what's behind an element, so there the bars bend the page
  // at their rounded edges like a glass lens. Other browsers keep the clear glass from style.css.
  const lensOK = !reduceTransparency() && !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
  function reduceTransparency() { return matchMedia("(prefers-reduced-transparency: reduce)").matches; }
  const NS = "http://www.w3.org/2000/svg";
  const defs = (() => {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    const d = document.createElementNS(NS, "defs");
    svg.append(d); document.body.append(svg);
    return d;
  })();
  // displacement map: red = sideways shift, green = up/down shift, strongest right at the rim
  const lensMap = (w, h, r, bezel) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), img = g.createImageData(w, h), px = img.data;
    const hx = w / 2, hy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = Math.abs(x + .5 - hx) - (hx - r), qy = Math.abs(y + .5 - hy) - (hy - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
      const sdf = ol + Math.min(Math.max(qx, qy), 0) - r;          // < 0 inside
      let dx = 0, dy = 0;
      const dist = -sdf;
      if (dist > 0 && dist < bezel) {
        let nx, ny;
        if (ol > 0) { nx = ox / ol; ny = oy / ol; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
        nx *= Math.sign(x + .5 - hx) || 1; ny *= Math.sign(y + .5 - hy) || 1;
        const t = 1 - dist / bezel, m = t * t;                         // eases in toward the rim
        dx = -nx * m; dy = -ny * m;
      }
      const i = (y * w + x) * 4;
      px[i] = 128 + dx * 127; px[i + 1] = 128 + dy * 127; px[i + 2] = 128; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  };
  const lens = (node, id) => {
    if (!lensOK || !node) return;
    let last = "";
    const build = () => {
      const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight);
      const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, h / 2, w / 2);
      if (!w || !h || last === `${w}x${h}x${r}`) return;
      last = `${w}x${h}x${r}`;
      const bezel = Math.min(16, h / 2), scale = Math.min(26, h * .55);
      defs.querySelector("#" + id)?.remove();
      const f = document.createElementNS(NS, "filter");
      f.id = id;
      for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, v);
      f.innerHTML = `<feImage href="${lensMap(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
        <feGaussianBlur in="SourceGraphic" stdDeviation="4" edgeMode="duplicate" result="soft"/>
        <feDisplacementMap in="soft" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
      defs.append(f);
      const v = `url(#${id}) saturate(1.5) brightness(1.04)`;
      node.style.backdropFilter = v; node.style.webkitBackdropFilter = v;
      node.classList.add("lens");
    };
    build();
    new ResizeObserver(build).observe(node);
  };
  lens($(".bar"), "lg-bar");
  lens(chips, "lg-chips");

  // ---------- start ----------
  drawFetch();
  setInterval(drawFetch, 60 * 60 * 1000);
  out.append(line([["Welcome! Type ", "dim"], ["help", "k"], [" and press Enter, or tap a command below.", "dim"]]));
  const start = location.hash.slice(1);
  if (FILES.includes(start) || start === "github") exec(start);
  addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (FILES.includes(h)) exec(h);
  });
  if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
}
