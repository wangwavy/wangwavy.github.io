// the terminal itself. all my actual info lives in data.js, so I barely touch this file.
// new command? add it to CMDS with a desc and a run() that returns some lines.
{
  const S = window.SITE;
  const $ = (s) => document.querySelector(s);
  const out = $("#out"), input = $("#cmd"), form = $("#prompt"), term = $("#term"), chips = $("#chips");

  // media queries get checked live, so flipping a setting mid-visit just works
  const prefers = (q) => matchMedia(q).matches;
  const calm = () => prefers("(prefers-reduced-motion: reduce)");
  const solid = () => prefers("(prefers-reduced-transparency: reduce)");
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
    if (/^(https:\/\/|mailto:)/.test(href) || /^[\w.-]+\.pdf$/.test(href)) a.href = href;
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
  // ". left ........ value" with whatever I want on the left
  const row = (left, val) => {
    const d = el("div", "kv");
    const v = val instanceof Node ? val : span(val, "v");
    v.classList.add("val");
    d.append(span(". ", "cc"), ...left, span("", "lead"), v);
    return d;
  };
  const kv = (key, val, vcls = "v") => row([span(key, "k"), ":"], val instanceof Node ? val : span(val, vcls));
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
  ].map(([k, label, href]) => {
    const r = kv(k, href ? link(label, href) : label);
    r.dataset.k = k;
    return r;
  });

  // ---------- uptime and the clock, both on singapore time ----------
  // so a visitor in another timezone still sees my age tick over on my actual birthday
  const TZ = S.timeZone || "Asia/Singapore";
  const nowFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
  const today = () => {
    const p = Object.fromEntries(nowFmt.formatToParts(new Date()).map((x) => [x.type, Number(x.value)]));
    return [p.year, p.month, p.day, p.hour % 24, p.minute, p.second];
  };
  // years, months and days, then the hours, minutes and seconds into today (counting from midnight,
  // I don't know what time I was born). minutes and seconds keep two digits so the line doesn't jiggle
  const uptime = () => {
    const [by, bm, bd] = S.birthday.split("-").map(Number), [ty, tm, td, h, mi, sc] = today();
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
  let live = [];                             // [cell, template] pairs that get refreshed every second
  const drawFetch = () => {
    art.textContent = S.art.replace(/^\n+|\n+$/g, "");
    const head = rule();
    head.classList.add("head");
    const who = el("span");
    who.append(span(S.user), span("@", "cc"), span(S.host));
    head.prepend(who);
    live = [];
    const rows = S.header.flatMap((h) => {
      if (h === null) return [blank()];
      if (typeof h === "string") return [rule(h), ...(h === "Contact" ? contactRows("Email.Personal") : [])];
      const [k, v, c] = h, ticking = v.includes("@");
      const r = kv(k, ticking ? fillIn(v) : v, c || "v");
      if (ticking) live.push([r.querySelector(".val"), v]);
      return [r];
    });
    panel.replaceChildren(head, ...rows);
    fitArt();
  };
  const tickLive = () => { for (const [cell, v] of live) if (cell.isConnected) cell.textContent = fillIn(v); };
  // sizes my ascii portrait so it runs the full height of the info next to it, like on my readme.
  // a bigger portrait squeezes the info column, which can wrap lines and make it taller,
  // so it measures again a few times until the two settle. if it can't grow that tall without eating
  // the info's room, it just sits in the middle of it (the css centres it). on a phone they stack, so it skips all this
  const fitArt = () => {
    art.style.fontSize = "";
    if (getComputedStyle(fetchBox).gridTemplateColumns.split(" ").length < 2) return;
    const rows = art.textContent.split("\n"), end = panel.lastElementChild;
    const widest = Math.max(...rows.map((r) => r.length));
    const cap = fetchBox.clientWidth * .45 / (widest * .6);   // never let it take more than ~45% of the width
    let limit = cap;
    for (let i = 0, prev = 0; i < 5 && end; i++) {
      const target = end.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      // if a line in the info no longer fits on one row, give it the room back from the portrait
      const spill = panel.scrollWidth - panel.clientWidth;
      if (spill > 1 && prev) limit = Math.min(limit, prev - spill / (widest * .6));
      const size = Math.max(6, Math.min(limit, target / (rows.length * 1.2)));
      if (Math.abs(size - prev) < .05) break;
      art.style.fontSize = size.toFixed(2) + "px"; prev = size;
    }
  };
  addEventListener("resize", afterFrame(fitArt));
  document.fonts?.ready.then(fitArt);

  // ---------- commands ----------
  // the "files" you can cat, and what ls calls them
  const FILES = { about: "about.txt", experience: "experience.log", education: "education.txt", skills: "skills.json",
    projects: "projects/", certs: "certs.txt", awards: "awards.txt", hobbies: "hobbies.txt", contact: "contact.txt", cv: "cv.pdf" };
  const ALIAS = { exp: "experience", work: "experience", edu: "education", study: "education", proj: "projects", certifications: "certs",
    "?": "help", man: "help", cls: "clear", gh: "github", resume: "cv", fetch: "neofetch" };
  const CMDS = {
    help: { desc: "list commands", run: () => {
      const g = el("div", "cmds");
      for (const [name, c] of Object.entries(CMDS)) if (!c.hidden) g.append(cmdLink(name, name), span(c.desc, "dim"));
      return [line([["Commands", "add"], ["  (tab completes, ↑ ↓ for history)", "dim"]]), g,
        line([["A few hidden ones too, if you poke around.", "dim"]])];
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
      kv("IDE", S.ide || ""),
      ...S.languages.map(([k, v]) => kv(k, v)),
    ])},
    projects: { desc: "things I've built", run: () => section("Projects", S.projects.map((p) => {
      const d = el("div", "proj");
      const name = p.link ? link(p.name, p.link, "k") : span(p.name, "k");
      d.append(line([["~/", "cc"], name, ...p.tags.map((t) => [` [${t}]`, "dim"])]), line(p.desc, "desc"));
      return d;
    }))},
    certs: { desc: "certifications and awards", run: () => [
      ...section("Certifications", S.certs.map(([who, what, when]) => row([span(who, "k w"), span(what)], span(when, "v")))),
      ...CMDS.awards.run(),
    ]},
    awards: { desc: "awards", run: () => section("Awards", S.awards.map((a) => line([["* ", "add"], a], "indent")))},
    hobbies: { desc: "off the clock", run: () => section("Hobbies", S.hobbies.map(([k, v]) => kv(k, v)))},
    contact: { desc: "how to reach me", run: () => section("Contact", [
      ...contactRows(),
      ...(S.cvFile ? [kv("CV", cmdLink("type cv to view", "cv"))] : []),
    ])},
    github: { desc: "live GitHub stats", run: githubStats },
    cv: { desc: "view my CV", run: () => {
      if (!S.cvFile) return [line(["My full CV is on ", link("LinkedIn", S.contact.find((c) => c[0] === "LinkedIn")?.[2] || ""), "."])];
      const dl = link("download", S.cvFile); dl.setAttribute("download", "Jia-Wang-CV.pdf");
      const frame = el("iframe", "cvframe");
      frame.src = S.cvFile; frame.title = "Jia Wang's CV"; frame.loading = "lazy";
      return section("CV", [line([["  ", ""], link("open in a new tab", S.cvFile), ["  ·  ", "cc"], dl]), frame]);
    }},
    neofetch: { desc: "show the header again", run: () => {
      drawFetch();
      stopFollowing();                       // going up on purpose, so don't drag the page back down
      scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
      return [line([["Scrolled up to the header.", "dim"]])];
    }},
    ls: { desc: "list files", run: () => [line(Object.values(FILES).flatMap((f) => [[f, f.endsWith("/") ? "v" : ""], "  "]))] },
    cat: { desc: "read a file, e.g. cat about.txt", run: (args) => {
      const f = (args[0] || "").replace(/\/$/, "").replace(/\.\w+$/, "").toLowerCase();
      if (!f) return [line([["cat: name a file. Try ", "dim"], ["ls", "k"]])];
      if (f in FILES) return CMDS[f].run([]);
      return [line([[`cat: ${args[0]}: No such file`, "del"]])];
    }},
    open: { desc: "open a link, e.g. open github", run: (args) => {
      const c = S.contact.find((x) => x[0].toLowerCase() === (args[0] || "").toLowerCase());
      if (!c || !c[2]) return [line([["usage: open " + S.contact.filter((x) => x[2]).map((x) => x[0].toLowerCase()).join(" | "), "dim"]])];
      window.open(c[2], "_blank", "noopener");
      return [line(["Opening ", link(c[1], c[2]), " ..."])];
    }},
    history: { desc: "past commands", run: () => hist.length
      ? hist.map((h, i) => line([[String(i + 1).padStart(3, " ") + "  ", "cc"], h]))
      : [line([["No history yet.", "dim"]])] },
    clear: { desc: "clear the screen", run: () => { clearScreen(); return null; }},
    whoami: { hidden: true, run: () => [line("Jia Wang. Student, game developer, automation tinkerer.")] },
    date: { hidden: true, run: () => [line(new Date().toString())] },
    echo: { hidden: true, run: (args) => [line(args.join(" "))] },
  };
  // clear wipes the output and takes you back to plain wangwavy.github.io, scrolled to the top
  const clearScreen = () => {
    skip?.();
    out.replaceChildren();
    stopFollowing();
    cd("~");
    if (location.hash) { try { history.replaceState(null, "", location.pathname + location.search); } catch {} }
    scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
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
  const paintWhere = () => {
    titleEl.textContent = where();
    document.title = document.hidden ? `${where()} (come back, I'm still here)` : where();   // when you switch tabs
    ps1.replaceChildren(...ps());
  };
  const cd = (path) => { cwd = path; view = ""; paintWhere(); };
  const look = (file) => { view = file; paintWhere(); };
  // prints something that didn't come from typing, like the easter eggs below
  const post = (nodes) => {
    const blk = el("div", "blk");
    blk.append(...nodes);
    out.append(blk);
    while (out.childElementCount > KEEP) out.firstElementChild.remove();
    followBlock(blk);
    if (!calm()) stream(nodes);
  };
  const DIRS = Object.values(FILES).filter((f) => f.endsWith("/")).map((f) => f.slice(0, -1));
  Object.assign(CMDS, {
    cd: { hidden: true, run: ([to = "~"]) => {
      const t = to.replace(/^~\/?/, "").replace(/\/+$/, "");
      if (["..", "-", "/home/" + S.user].includes(t) || to === "~" || to === "~/") { cd("~"); return []; }
      if (to.startsWith("/")) return [line([[`cd: ${to}: Permission denied. You can look around my home, not my whole computer.`, "del"]])];
      if (DIRS.includes(t.toLowerCase())) { cd("~/" + t.toLowerCase()); return [line([["Try ", "dim"], ["ls", "k"], [" or ", "dim"], [t.toLowerCase(), "k"], [".", "dim"]])]; }
      if (Object.values(FILES).includes(t.toLowerCase())) return [line([[`cd: ${to}: Not a directory. Try `, "del"], [`cat ${t}`, "k"]])];
      return [line([[`cd: ${to}: No such file or directory`, "del"]])];
    }},
    pwd: { hidden: true, run: () => [line((who === "root" ? "/root" : "/home/" + S.user) + cwd.slice(1))] },
    rm: { hidden: true, run: () => [line([["rm: nope. This site took way too many late nights to delete.", "del"]])] },
    sudo: { hidden: true, run: (args) => who === "root"
      ? [line([["You're already root. Relax.", "dim"]])]
      : args[0] === "rm" ? CMDS.rm.run()
      : [line([[`${S.user} is not in the sudoers file. This incident will be reported.`, "del"]])] },
    exit: { hidden: true, run: () => {
      if (who !== "root") return [line([["There's no exit, only ", "dim"], ["contact", "k"], [".", "dim"]])];
      who = S.user; paintWhere();
      return [line([["logout. Back to being me.", "dim"]])];
    }},
    hack: { hidden: true, run: () => [
      line([["Connecting to mainframe...", "dim"]]),
      line([["Bypassing firewall ", "dim"], ["[##########]", "add"], [" 100%", "dim"]]),
      line([["Access granted.", "add"]]),
      line([["Just kidding. If you actually want to talk, try ", "dim"], ["contact", "k"], [".", "dim"]]),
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
    who = "root"; paintWhere();
    post([line([["Konami code accepted. You're root now. Don't break anything (", "add"], ["exit", "k"], [" to go back).", "add"]])]);
  });
  // the traffic lights do something too
  const [red, yellow, green] = document.querySelectorAll(".dots i");
  const win = $("#win");
  red.onclick = () => {
    if (!calm()) { win.classList.remove("shake"); void win.offsetWidth; win.classList.add("shake"); }
    post([line([["Nice try. This window doesn't close.", "dim"]])]);
  };
  yellow.onclick = () => post([line([["Can't minimise a portfolio. Scroll down instead?", "dim"]])]);
  green.onclick = async () => {
    const d = document;
    try {
      if (d.fullscreenElement) { await d.exitFullscreen(); post([line([["Fullscreen off.", "dim"]])]); }
      else if (d.documentElement.requestFullscreen) { await d.documentElement.requestFullscreen(); post([line([["Fullscreen on. Press Esc or the green dot again to leave.", "dim"]])]); }
      else throw 0;
    } catch { post([line([["Your browser won't let me go fullscreen here.", "dim"]])]); }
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
  // spamming github used to refetch everything every time. now a good answer is kept for 2 minutes,
  // and a failed one isn't kept at all, so running it again really does retry
  let ghKept = null;
  const githubData = async () => {
    if (ghKept && Date.now() - ghKept.at < 120000) return ghKept;
    let g = null, repos = [];
    try { g = await getJSON(S.githubStatsUrl || `https://raw.githubusercontent.com/${S.handle}/${S.handle}/main/card_stats.json`, { cache: "no-store" }); } catch {}
    try {
      repos = await getJSON(`https://api.github.com/users/${S.handle}/repos?sort=pushed&per_page=20`,
        { headers: { Accept: "application/vnd.github+json" } });
    } catch {}
    const live = sane(g), got = { at: Date.now(), live, g: live ? g : S.githubSaved, recent: Array.isArray(repos) ? repos.filter((r) => !r.fork).slice(0, 5) : [] };
    if (live) ghKept = got;
    return got;
  };
  async function githubStats() {
    const n = (x) => Number(x || 0).toLocaleString("en");
    const { live, g, recent } = await githubData();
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
    if (recent.length) rows.push(blank(), line([["Recently pushed:", "dim"]]),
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
  const KEEP = 40;
  let hpos = 0;
  async function exec(raw, { echo = true, record = true } = {}) {
    const text = raw.trim();
    if (record && text && hist[hist.length - 1] !== text) { hist.push(text); if (hist.length > 200) hist.shift(); }
    hpos = hist.length;
    const [first = "", ...args] = text.split(/\s+/);
    const name = ALIAS[first.toLowerCase()] || first.toLowerCase();
    const cmd = Object.hasOwn(CMDS, name) ? CMDS[name] : null;
    if (cmd) mark(name === "clear" ? "" : name);

    const blk = el("div", "blk");
    if (echo) blk.append(line([...ps(), " ", text], "echo"));
    out.append(blk);
    // only the last 40 commands stay on screen. spamming used to grow the page forever and slow everything down
    while (out.childElementCount > KEEP) out.firstElementChild.remove();
    followBlock(blk);
    if (!text) return;

    let nodes;
    if (!cmd) {
      const near = Object.keys(CMDS).find((k) => k.startsWith(name.slice(0, 2)) && !CMDS[k].hidden);
      nodes = [line([[`command not found: ${first}`, "del"], ["  Try ", "dim"], [near || "help", "k"]])];
    } else {
      const wait = line([["working", "dim"]], "spin");
      blk.append(wait);
      nudge();
      nodes = await cmd.run(args);
      wait.remove();
      if (nodes === null) return;          // that was clear
      if (ROUTES.includes(name)) {
        if (location.hash !== "#" + name) { try { history.replaceState(null, "", "#" + name); } catch {} }
        // folders move you there, files just show up in the title bar while you read them
        const f = FILES[name] || name;
        if (f.endsWith("/")) cd("~/" + f.slice(0, -1)); else look("~/" + f);
      }
    }
    if (!blk.isConnected) return;          // someone cleared the screen while this was loading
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
      input.value += ch;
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
  const completions = (parts) => parts.length === 1
    ? Object.keys(CMDS).filter((k) => !CMDS[k].hidden)
    : { cat: Object.values(FILES), open: S.contact.filter((c) => c[2]).map((c) => c[0].toLowerCase()) }[parts[0]] || [];
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); if (hpos > 0) input.value = hist[--hpos]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hpos = Math.min(hist.length, hpos + 1); input.value = hist[hpos] || ""; }
    else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.value.split(" ");
      const last = parts[parts.length - 1];
      const hits = completions(parts).filter((p) => p.startsWith(last));
      if (hits.length === 1) { parts[parts.length - 1] = hits[0]; input.value = parts.join(" ") + (parts.length === 1 ? " " : ""); }
      else if (hits.length > 1) { const l = line([[hits.join("   "), "dim"]]); out.append(l); followBlock(l); }
    }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); clearScreen(); mark(""); }
  });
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
  };
  const box = (b) => boxes.find((o) => o.b === b);
  // closest button to a point (so pressing in the little gaps still counts)
  const nearest = (x, y) => {
    let best = null, bd = Infinity;
    for (const o of boxes) { const d = Math.hypot((o.x - x) / o.w, (o.y - y) / o.h); if (d < bd) { bd = d; best = o.b; } }
    return best;
  };
  // measured once per press, because the bar itself stretches mid-drag and would move under the finger
  let barRect = null;
  const local = (e) => { const r = barRect || chips.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const P = { x: 0, y: 0, vx: 0, vy: 0, s: 1, vs: 0, w: 0, h: 0, shown: false };
  const LIFT = 1.1;                          // how much it swells when picked up
  let mode = "rest";                         // rest | press | drag | coast | land
  let current = null, goal = null, finger = null, onLand = null, raf = 0, last = 0;
  const isClear = (b) => b?.dataset.cmd === "clear";
  // pull the glass past an edge and the bar bulges out right there, like two drops of liquid glass
  // pulling on each other. only that bit of the edge moves; the rest of the bar stays put.
  // B is how far the bulge sticks out (px): x for the round ends, y for the top/bottom edge.
  const B = { x: 0, vx: 0, y: 0, vy: 0 };
  const over = (v, lo, hi) => v < lo ? v - lo : v > hi ? v - hi : 0;
  const give = (o, max) => Math.sign(o) * max * (1 - Math.exp(-Math.abs(o) / (max * 2)));   // eases toward max, never past it
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // the bulge is its own bit of glass hugging the bar, cut to shape with a clip-path.
  // it sits just under the bar so the highlight pill can slide into it
  const bulge = el("div", "bulge");
  bulge.setAttribute("aria-hidden", "true");
  chips.before(bulge);
  // plain glass on its own was too faint to see, so it gets a bright rim along its outer edge too
  // (just the outside, not where it joins the bar)
  const SVGNS = "http://www.w3.org/2000/svg";
  const rim = document.createElementNS(SVGNS, "svg"), rimPath = document.createElementNS(SVGNS, "path");
  rim.setAttribute("class", "bulge-rim"); rim.setAttribute("aria-hidden", "true");
  rim.append(rimPath);
  chips.after(rim);
  let bulgeAt = null;                        // the bar's box + corner radius, measured once per bulge
  const paintBar = () => {
    const ax = Math.abs(B.x), ay = Math.abs(B.y);
    if (ax < .3 && ay < .3) { if (bulgeAt) { bulge.style.display = rim.style.display = "none"; bulgeAt = null; } return; }
    if (!bulgeAt) {
      const r = barRect || chips.getBoundingClientRect();
      bulgeAt = { r, R: Math.min(parseFloat(getComputedStyle(chips).borderTopLeftRadius) || r.height / 2, r.height / 2) };
      bulge.style.display = "block";
    }
    const { r, R } = bulgeAt, H = r.height, f = (n) => n.toFixed(2);
    let x, y, w, h, path, edge;
    if (ax >= ay) {
      // off a round end: the end cap reaches out by e, and only the sliver outside the bar is drawn
      const e = ax, right = B.x > 0;
      w = R + e; h = H; y = r.top; x = right ? r.right - R : r.left - e;
      const X = (n) => f(right ? n : w - n), s1 = right ? 1 : 0, s0 = right ? 0 : 1;
      edge = `M${X(0)},0 H${X(e)} A${R},${R} 0 0 ${s1} ${X(e + R)},${R} V${f(H - R)} A${R},${R} 0 0 ${s1} ${X(e)},${H} H${X(0)}`;
      path = edge + ` `
        + `A${R},${R} 0 0 ${s0} ${X(R)},${f(H - R)} V${R} A${R},${R} 0 0 ${s0} ${X(0)},0 Z`;
    } else {
      // off the top or bottom: a soft hump under the pill that blends into the flat edge on both sides
      const e = ay, up = B.y < 0;
      w = clamp(P.w * 1.6, 40, r.width - 2 * R); h = e + .5;
      x = clamp(r.left + P.x - w / 2, r.left + R, r.right - R - w); y = up ? r.top - e : r.bottom - .5;
      const base = up ? f(h) : "0", peak = up ? "0" : f(h);
      edge = `M0,${base} C${f(w * .32)},${base} ${f(w * .3)},${peak} ${f(w / 2)},${peak} C${f(w * .7)},${peak} ${f(w * .68)},${base} ${f(w)},${base}`;
      path = edge + " Z";
    }
    const at = `display:block;transform:translate(${f(x)}px,${f(y)}px);width:${f(w)}px;height:${f(h)}px;`;
    bulge.style.cssText = at + `clip-path:path("${path}")`;
    rim.style.cssText = at;
    rimPath.setAttribute("d", edge);
  };
  const limits = (s) => { const hw = P.w * s / 2 + 4, hh = P.h * s / 2 + 3; return { lx: hw, hx: barW - hw, ly: hh, hy: barH - hh }; };
  const spring = (pos, vel, to, k, c, dt) => { vel += (-k * (pos - to) - c * vel) * dt; return [pos + vel * dt, vel]; };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const swell = new Map();                   // last scale I gave each label, so I only touch the ones that change

  const paint = () => {
    const sp = Math.hypot(P.vx, P.vy), st = calm() ? 0 : Math.min(.22, sp / 4000);
    const along = sp > 1 ? Math.abs(P.vx) / sp : 1;   // stretch the way it's moving, squash the other way
    const sx = P.s * (1 + st * along - st * .5 * (1 - along)), sy = P.s * (1 + st * (1 - along) - st * .5 * along);
    thumb.style.width = P.w + "px"; thumb.style.height = P.h + "px";
    thumb.style.transform = `translate(${(P.x - P.w / 2).toFixed(2)}px, ${(P.y - P.h / 2).toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
    thumb.classList.toggle("on", P.shown);
    // labels swell a little as the glass passes over them, like looking through a lens
    const lifted = (mode === "drag" || mode === "coast") && !calm();
    for (const o of boxes) {
      const over = lifted ? Math.max(0, 1 - Math.abs(o.x - P.x) / o.w) * Math.max(0, 1 - Math.abs(o.y - P.y) / o.h) : 0;
      const s = Math.round(over * 140) / 1000;
      if (swell.get(o.b) !== s) { swell.set(o.b, s); o.b.style.transform = s ? `scale(${1 + s})` : ""; }
    }
  };
  const jump = (b) => { const o = box(b); Object.assign(P, { x: o.x, y: o.y, vx: 0, vy: 0, w: o.w, h: o.h }); };

  function step(now) {
    const dt = Math.min(.032, (now - last) / 1000); last = now;
    let sTo = 1, bx = 0, by = 0;           // bx/by: how far the bar should stretch this frame
    if (mode === "drag" && finger) {
      // stays right under the finger, with just enough lag to feel like it has some weight
      const L = limits(LIFT), o = box(nearest(P.x, P.y));
      bx = give(over(finger.x, L.lx, L.hx), 24); by = give(over(finger.y, 0, barH), 16);
      // the glass can go as far as the bar has stretched, so it always stays inside it
      [P.x, P.vx] = spring(P.x, P.vx, clamp(finger.x, L.lx + Math.min(0, B.x), L.hx + Math.max(0, B.x)), 900, 45, dt);
      [P.y, P.vy] = spring(P.y, P.vy, clamp(finger.y, L.ly + Math.min(0, B.y), L.hy + Math.max(0, B.y)), 900, 45, dt);
      P.w += (o.w - P.w) * .3; P.h += (o.h - P.h) * .3;
      sTo = LIFT;
    } else if (mode === "coast") {
      // after a flick: friction slows it down and the ends bounce it back
      P.vx *= Math.pow(.04, dt); P.vy *= Math.pow(.04, dt);   // keeps 4% of its speed after a second
      P.x += P.vx * dt; P.y += P.vy * dt;
      const L = limits(LIFT);
      // hitting an end gives the bar a little knock too
      if (P.x < L.lx) { B.vx -= Math.min(400, Math.abs(P.vx) * .25); P.x = L.lx; P.vx = Math.abs(P.vx) * .55; }
      else if (P.x > L.hx) { B.vx += Math.min(400, Math.abs(P.vx) * .25); P.x = L.hx; P.vx = -Math.abs(P.vx) * .55; }
      if (P.y < L.ly) { P.y = L.ly; P.vy = Math.abs(P.vy) * .55; } else if (P.y > L.hy) { P.y = L.hy; P.vy = -Math.abs(P.vy) * .55; }
      sTo = LIFT;
      if (Math.hypot(P.vx, P.vy) < 260) { goal = nearest(P.x, P.y); mode = "land"; }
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
    if (calm()) bx = by = 0;
    // springs back with a little wobble, but never swings through to bulge out the opposite side
    const sx = Math.sign(B.x), sy = Math.sign(B.y);
    [B.x, B.vx] = spring(B.x, B.vx, bx, 520, 26, dt);
    [B.y, B.vy] = spring(B.y, B.vy, by, 520, 26, dt);
    if (sx && Math.sign(B.x) === -sx) B.x = B.vx = 0;
    if (sy && Math.sign(B.y) === -sy) B.y = B.vy = 0;
    paint(); paintBar();
    // stop the loop once it's settled (also while a finger is just resting on a button)
    const o = goal && box(goal);
    const settled = (mode === "rest" || mode === "press")
      && (!o || (Math.abs(o.x - P.x) < .3 && Math.abs(o.y - P.y) < .3 && Math.abs(P.vx) < 5 && Math.abs(P.vy) < 5))
      && Math.abs(P.s - sTo) < .002 && Math.abs(P.vs) < .01
      && Math.abs(B.x) + Math.abs(B.y) < .05 && Math.abs(B.vx) + Math.abs(B.vy) < 1;
    if (!settled) { raf = requestAnimationFrame(step); return; }
    raf = 0;
    if (o) { P.x = o.x; P.y = o.y; P.vx = P.vy = 0; }
    P.s = sTo; P.vs = 0; B.x = B.y = B.vx = B.vy = 0; paint(); paintBar();
  }

  // puts the glass on a button: glides there if it's already showing, otherwise just appears
  const select = (b) => {
    current = b;
    for (const x of BTNS) x.setAttribute("aria-current", x === b ? "true" : "false");
    if (mode !== "rest") return;             // mid-gesture, the gesture decides where it goes
    goal = b;
    if (!b) { P.shown = false; paint(); return; }
    if (!P.shown || calm()) { jump(b); P.shown = true; paint(); if (calm()) return; }
    kick();
  };
  const mark = (name) => select(BTNS.find((b) => b.dataset.cmd === name) || null);
  const relayout = () => { measure(); if (goal && mode === "rest") { jump(goal); paint(); } };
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
    barRect = chips.getBoundingClientRect();
    const p = local(e), b = nearest(p.x, p.y);
    if (!b) return;
    chips.setPointerCapture?.(e.pointerId);
    press = { id: e.pointerId, x0: p.x, y0: p.y, moved: false, hist: [{ ...p, t: performance.now() }] };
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
    if (!press.moved && Math.hypot(p.x - press.x0, p.y - press.y0) > 6) {
      press.moved = true;
      if (calm()) return;
      if (!P.shown) { jump(nearest(p.x, p.y)); P.s = .9; P.shown = true; }
      mode = "drag"; thumb.classList.add("lift");
    }
    if (press.moved && !calm()) { finger = p; kick(); }
  });
  const release = (go) => (e) => {
    if (!press || e.pointerId !== press.id) return;
    const was = press, p = e.clientX === undefined ? was.hist[was.hist.length - 1] : local(e);
    press = null; finger = null; barRect = null; thumb.classList.remove("lift");
    if (!go) { mode = "rest"; goal = current; P.shown = !!current; kick(); return; }
    if (calm() || !was.moved) { mode = "rest"; run(nearest(p.x, p.y)); return; }
    // how fast it was thrown, from the last tenth of a second only
    // (so holding still before letting go means it just drops where you are)
    const now = performance.now(), recent = was.hist.filter((h) => now - h.t < 100);
    if (recent.length > 1) {
      const a = recent[0], z = recent[recent.length - 1], dt = Math.max(16, z.t - a.t) / 1000;
      P.vx = (z.x - a.x) / dt; P.vy = (z.y - a.y) / dt;
    } else P.vx = P.vy = 0;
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
  const savedTheme = () => { try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark" ? t : null; } catch { return null; } };
  const shownTheme = () => root.dataset.theme || systemTheme();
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
  root.dataset.theme ||= systemTheme();
  themeBtn.onclick = () => setTheme(shownTheme() === "dark" ? "light" : "dark");
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", () => { if (!savedTheme()) { root.dataset.theme = systemTheme(); paintThemeBtn(); } });
  paintThemeBtn();
  CMDS.theme = {
    desc: "switch light / dark mode (or: theme light, theme dark)",
    run: (args = []) => {
      const want = args[0] === "light" || args[0] === "dark" ? args[0] : (shownTheme() === "dark" ? "light" : "dark");
      setTheme(want);
      return [line([["Switched to " + want + " mode.", "dim"]])];
    },
  };

  // ---------- mouse glow ----------
  // with a mouse the glass lights up around the cursor: a soft glow inside, and the edge brightens
  // as you get close. no hover on touch screens, so phones skip this.
  if (prefers("(hover: hover) and (pointer: fine)") && !solid()) {
    const panes = [...document.querySelectorAll(".glass, .win")].map((g) => ({ g, big: g.classList.contains("win"), was: {} }));
    let pt = null, scrolling = 0;
    // only touch a value when it actually changed. the main window is huge, and repainting its glow on
    // every scroll frame (auto-scroll included) was what made spamming commands stutter, so it waits
    // until the scrolling stops. the bars are small and stay live.
    const put = (p, k, v) => { if (p.was[k] !== v) { p.was[k] = v; p.g.style.setProperty(k, v); } };
    const glow = afterFrame(() => {
      for (const p of panes) {
        if (p.big && scrolling) continue;
        if (!pt) { put(p, "--hl", "0"); continue; }
        const r = p.g.getBoundingClientRect(), x = pt.x - r.left, y = pt.y - r.top;
        const away = Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height));
        const hl = away > 120 ? "0" : (1 - away / 120).toFixed(2);   // fades in as you get near
        put(p, "--hl", hl);
        if (hl !== "0") { put(p, "--mx", Math.round(x) + "px"); put(p, "--my", Math.round(y) + "px"); }
      }
    });
    addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") { pt = { x: e.clientX, y: e.clientY }; glow(); } }, { passive: true });
    root.addEventListener("pointerleave", () => { pt = null; glow(); });
    addEventListener("scroll", () => {
      clearTimeout(scrolling);
      scrolling = setTimeout(() => { scrolling = 0; glow(); }, 150);
      glow();
    }, { passive: true });
  }

  // ---------- liquid glass lensing ----------
  // chromium can run an svg filter on whatever's behind an element, so there the bars actually bend
  // the page near their rounded edges like real glass. other browsers keep the plain glass from the css.
  const lensOK = !solid() && !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
  if (lensOK && window.ResizeObserver) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg"), defs = document.createElementNS(NS, "defs");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    svg.append(defs); document.body.append(svg);
    // displacement map: red pushes sideways, green pushes up/down, strongest right at the rim
    const lensMap = (w, h, r, bezel) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"), img = g.createImageData(w, h), px = img.data;
      const hx = w / 2, hy = h / 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 128; px[i + 3] = 255;
        const qx = Math.abs(x + .5 - hx) - (hx - r), qy = Math.abs(y + .5 - hy) - (hy - r);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), ol = Math.hypot(ox, oy);
        const dist = r - ol - Math.min(Math.max(qx, qy), 0);     // how far inside the rounded edge
        if (dist <= 0 || dist >= bezel) continue;
        let nx, ny;
        if (ol > 0) { nx = ox / ol; ny = oy / ol; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
        nx *= Math.sign(x + .5 - hx) || 1; ny *= Math.sign(y + .5 - hy) || 1;
        const m = (1 - dist / bezel) ** 2;                       // eases in toward the rim
        px[i] = 128 - nx * m * 127; px[i + 1] = 128 - ny * m * 127;
      }
      g.putImageData(img, 0, 0);
      return c.toDataURL();
    };
    const lens = (node, id) => {
      let last = "";
      const build = () => {
        const w = Math.round(node.offsetWidth), h = Math.round(node.offsetHeight);
        const r = Math.min(parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0, h / 2, w / 2);
        if (!w || !h || last === `${w}x${h}x${r}`) return;
        last = `${w}x${h}x${r}`;
        const bezel = Math.min(16, h / 2), scale = Math.min(26, h * .55);
        const f = document.createElementNS(NS, "filter");
        f.id = id;
        for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, v);
        f.innerHTML = `<feImage href="${lensMap(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" edgeMode="duplicate" result="soft"/>
          <feDisplacementMap in="soft" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>`;
        defs.querySelector("#" + id)?.remove();
        defs.append(f);
        const v = `url(#${id}) saturate(1.5) brightness(1.04)`;
        node.style.backdropFilter = v; node.style.webkitBackdropFilter = v;
        node.classList.add("lens");
      };
      build();
      new ResizeObserver(afterFrame(build)).observe(node);   // rebuilding mid-resize is wasted work, so once a frame max
    };
    lens($(".bar"), "lg-bar");
    lens(chips, "lg-chips");
  }

  // ---------- start ----------
  drawFetch();
  // tick right on the second (a plain setInterval slowly drifts off it, so I re-aim every time).
  // background tabs get their timers slowed down, so catch up when the tab comes back too
  const tick = () => { tickLive(); setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  document.addEventListener("visibilitychange", () => { paintWhere(); if (!document.hidden) tickLive(); });
  const [, bm, bd] = S.birthday.split("-").map(Number), [, tm, td] = today();
  out.append(line([["Welcome! Type ", "dim"], ["help", "k"], [" and press Enter, or tap a command below.", "dim"],
    ...(bm === tm && bd === td ? [["  (it's my birthday today)", "add"]] : [])]));
  paintWhere();
  const route = () => { const h = decodeURIComponent(location.hash.slice(1)).toLowerCase(); if (ROUTES.includes(h)) exec(h); };
  route();
  addEventListener("hashchange", route);
  if (prefers("(pointer: fine)")) input.focus({ preventScroll: true });
}
