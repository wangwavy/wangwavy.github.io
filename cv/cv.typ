// Jia Wang - terminal-style CV, built from the site's data.js.
// Don't edit the text here: change data.js and the CV rebuilds itself on GitHub.
// To build it on your own computer: node cv/export.js && typst compile cv/cv.typ cv.pdf

#let d = json("cv.json")

#let bg  = rgb("#161b22")
#let txt = rgb("#c9d1d9")
#let key = rgb("#ffa657")
#let val = rgb("#a5d6ff")
#let cc  = rgb("#616e7f")
#let add = rgb("#3fb950")

#set document(title: "Jia Wang - CV", author: "Jia Wang", date: none)
#set page(paper: "a4", fill: bg, margin: (x: 30pt, top: 34pt, bottom: 22pt))
#set text(font: "DejaVu Sans Mono", size: 8.6pt, fill: txt)
#set par(leading: 5.8pt, spacing: 5.8pt)
#set smartquote(enabled: false)
#let ln(body) = block(width: 100%, above: 5.8pt, below: 5.8pt, body)

// ". key: ........ value"
#let kv(k, v, vcol: val) = ln[#text(fill: cc)[. ]#text(fill: key)[#k]:#text(fill: cc)[ #box(width: 1fr, repeat[.]) ]#text(fill: vcol)[#v]]
// "- Title ———————-—-"
#let rule(title) = ln[#if title != none [\- #title \- ]#text(fill: cc)[#box(width: 1fr, repeat[—])-—-]]
#let section(title) = {
  v(11pt)
  rule(title)
}
#let bar(n) = [#text(fill: txt)[\[]#text(fill: add)[#("#" * n)]#text(fill: cc)[#("-" * (5 - n))]#text(fill: txt)[\]] #text(fill: val)[#n/5]]
#let bullet(body) = ln(pad(left: 2.2em)[#text(fill: cc)[> ]#body])

// ---------- header: photo + info ----------
#grid(
  columns: (200pt, 1fr),
  column-gutter: 28pt,
  [
    #box(stroke: 0.8pt + cc, image("jia.png", width: 196pt))
    #v(2pt)
    #text(fill: cc)[\~/]#text(fill: val)[jia.png]
  ],
  [
    #ln(text(weight: "bold")[jia#text(fill: cc)[\@]wang #text(fill: cc)[#box(width: 1fr, repeat[—])-—-]])
    #for r in d.info { kv(r.k, r.v, vcol: if r.green { add } else { val }) }
    #ln(text(fill: cc)[.])

    #rule("Contact")
    #for c in d.contact { kv(c.k, c.v) }
    #ln(text(fill: cc)[.])

    #rule("Skills")
    #for s in d.skills { kv(s.k, bar(s.n), vcol: txt) }
  ],
)

// ---------- Profile ----------
#section("Profile")
#pad(left: 2.2em)[
  #d.profile

  #text(fill: key)[focus]: #text(fill: val)[#d.focus]
]

// ---------- Experience ----------
#section("Experience")
#for j in d.experience {
  ln[#text(fill: cc)[. ]#text(fill: key)[#j.role] #text(fill: cc)[\@] #text(fill: val)[#j.org]#text(fill: cc)[ #box(width: 1fr, repeat[.]) ]#j.dates]
  for p in j.points { bullet(p) }
  v(3pt)
}

// ---------- Education ----------
#section("Education")
#for e in d.education {
  kv(e.school, e.dates, vcol: txt)
  if e.course != "" or e.note != "" {
    bullet[#e.course#if e.note != "" [ #text(fill: cc)[|] #text(fill: add)[#e.note]]]
  }
}

// ---------- Languages ----------
#section("Languages")
#grid(columns: (1fr, 1fr), column-gutter: 3em, ..d.languages.map(l => kv(l.k, l.v)))

// ---------- Certifications & Awards ----------
#let cert(issuer, name, date) = ln[#text(fill: cc)[. ]#box(width: 11em)[#text(fill: key)[#issuer]]#name#text(fill: cc)[ #box(width: 1fr, repeat[.]) ]#text(fill: val)[#date]]
#section("Certifications & Awards")
#for c in d.certs { cert(c.issuer, c.name, c.date) }
#if d.awards.len() > 0 {
  grid(columns: (11em + 1.2em, 1fr),
    [#text(fill: cc)[. ]#text(fill: key)[awards]:],
    text(fill: val)[#d.awards.map(a => box(a)).join(", ")])
}

#v(8pt)
#text(fill: add)[jia\@wang]:#text(fill: val)[\~]\$ \_
