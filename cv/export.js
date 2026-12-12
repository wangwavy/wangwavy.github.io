// turns data.js into cv/cv.json so the typst template can build my CV from it.
// run it from the repo root: node cv/export.js [where to write it]
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "data.js"), "utf8"), sandbox);
const S = sandbox.window.SITE;

const skip = new Set(S.cvInfoSkip || []);
const cv = {
  info: S.info.filter(([k, v]) => !skip.has(k) && v !== "@uptime").map(([k, v, c]) => ({ k, v, green: c === "add" })),
  contact: S.contact.map(([k, shown, , onCV]) => ({ k, v: onCV || shown })),   // paper can't click, so discord shows just my handle
  skills: S.skills.map(([k, n]) => ({ k, n })),
  profile: S.about.join(" "),
  focus: S.focus,
  experience: S.experience.map((j) => ({ role: j.role, org: j.org, dates: j.dates, points: j.points || [] })),
  education: S.education.map((e) => ({ school: e.school, dates: e.dates, course: e.course || "", note: e.note || "" })),
  languages: S.languages.map(([k, v]) => ({ k, v })),
  certs: S.certs.map(([issuer, name, date]) => ({ issuer, name, date })),
  awards: S.awards,
};

const out = process.argv[2] || path.join(__dirname, "cv.json");
fs.writeFileSync(out, JSON.stringify(cv, null, 2));
console.log("wrote " + out);
