// everything on my site comes from this file, so this is the only one I need to edit.
// change something, save, refresh. skill levels are out of 5, and links have to start with https://

window.SITE = {
  handle: "wangwavy",          // my github username, for the live stats
  user: "jia",                 // the prompt reads jia@wang
  host: "wang",
  birthday: "2006-06-13",      // for the "Uptime" line

  // ---- the info list for my CV ----
  info: [
    ["Name", "Jia Wang"],
    ["Role", "Student"],
    ["Host", "Republic Polytechnic"],
    ["Kernel", "Diploma in Applied AI & Analytics"],
    ["GPA", "3.92", "add"],
    ["Location", "Singapore"],
    ["IDE", "VS Code, Zed"],   // skills on the site reads this one too
  ],
  // the header on the site, a copy of my github readme minus the stats.
  // null is a blank line, a plain string starts a section. "@uptime" and "@time" fill themselves in
  // and keep ticking, and "@contact" drops in my email and contact links
  header: [
    ["OS", "Windows 11, iOS"],
    ["Uptime", "@uptime"],
    ["Host", "Republic Polytechnic"],
    ["Location", "Singapore (@time)"],
    ["Kernel", "Applied AI & Analytics"],
    ["IDE", "VSCode, Zed"],
    null,
    ["Languages.Programming", "Python, TypeScript, SQL, Luau"],
    ["Languages.Real", "English, Chinese"],
    null,
    ["Hobbies.Software", "Game Development"],
    ["Hobbies.Hardware", "PC Building"],
    ["Hobbies.Personal", "Gym, Muay Thai, Music Production"],
    null,
    "Contact",
    "@contact",
  ],
  timeZone: "Asia/Singapore",

  about: [
    "I'm a Year 1 IT student with a keen interest in software development, machine learning, and AI. Through hands-on technical projects, collaborative work, and an overseas tech study trip, I've built a solid foundation in programming, problem-solving, and system design.",
    "Exploring how emerging technologies tackle real-world challenges continues to motivate me to keep learning, adapting, and growing in a fast-moving industry. I'm always eager to connect with industry professionals, exchange ideas, and explore opportunities where I can apply my skills to contribute meaningfully.",
  ],
  focus: "Agentic AI, LLMs, OOP, Machine Learning, Software Engineering",

  experience: [
    { role: "Data Analyst", org: "COURTS Singapore", dates: "Jul 2025 - Mar 2026",
      points: ["Built and deployed API automation systems that removed manual workload and raised productivity.",
               "Supported data warehousing work."] },
    { role: "Data Analyst Intern", org: "COURTS Singapore", dates: "Jan 2025 - Jun 2025",
      points: ["Built an account deduplication automation, using web scraping and similarity-check logic to pick the next best action."] },
    { role: "Customer Service Intern", org: "COURTS Singapore", dates: "Jan 2024 - Jun 2024",
      points: ["Handled housekeeping of internal software system processes."] },
  ],

  education: [
    { school: "Republic Polytechnic (RP)", dates: "2026 - 2029", course: "Diploma in Applied AI & Analytics", note: "GPA 3.92" },
    { school: "Institute of Technical Education (ITE)", dates: "2023 - 2026", course: "Higher Nitec in Business Information Systems" },
    { school: "Yishun Secondary School (YSS)", dates: "2019 - 2023", course: "GCE N Level" },
  ],

  skills: [
    ["Python", 4], ["TypeScript", 3], ["SQL", 3], ["Luau", 4],
  ],
  languages: [["English", "Native"], ["Chinese", "Professional"]],

  // ---- projects, in the order they show ----
  // link is optional. tags show up as [tag] after the name
  // descriptions come from each repo's About on GitHub, so edit them there, not here.
  // public ones update right away, private ones with my card's nightly update
  projects: [
    { name: "tiktok-streak", tags: ["Rust", "Chrome CDP", "Docker"],
      link: "https://github.com/wangwavy/tiktok-streak" },
    { name: "wangwavy.github.io", tags: ["HTML", "CSS", "JS"],
      link: "https://github.com/wangwavy/wangwavy.github.io" },
    { name: "wangwavy", tags: ["Python", "GitHub Actions"],
      link: "https://github.com/wangwavy/wangwavy" },
    // private ones, so no link. desc is a backup for when their About is empty or won't load
    { name: "KILLCAM", tags: ["Rojo", "Flamework", "rbxts", "Luau"],
      desc: "A bodycam-style tactical shooter on Roblox, in the style of Ready or Not" },
    { name: "GASP", tags: ["Rojo", "Flamework", "rbxts", "Luau"],
      desc: "A full port of Unreal Engine 5's Game Animation Sample Project to Roblox, written in TypeScript and Luau" },
  ],

  certs: [
    ["Anthropic", "Claude Academy: Claude Code 101", "Nov 2026"],
    ["OpenAI", "Applied AI Foundations", "Nov 2026"],
    ["Google", "Google AI", "Mar 2026"],
    ["IBM", "Artificial Intelligence Fundamentals", "Mar 2026"],
    ["EXIN", "EXIN EPI Data Centre Foundation", "Mar 2025"],
  ],
  awards: [
    "Director's Roll of Honour (RP '26)",
    "Director's List (ITE '23)",
    "Edusave Scholarship (YSS '19)",
    "Edusave Certificate of Academic Achievement (x3)",
    "Edusave Merit Bursary (x2)",
  ],

  hobbies: [
    ["Software", "Game development"],
    ["Hacking", "Game reverse engineering & porting"],
    ["Hardware", "PC building"],
    ["Personal", "Gym, Muay Thai, music production"],
  ],

  // [label, what shows, link, what the CV shows if it should be different]. no link means plain text
  contact: [
    ["GitHub", "github.com/wangwavy", "https://github.com/wangwavy"],
    ["LinkedIn", "linkedin.com/in/wangwavy", "https://www.linkedin.com/in/wangwavy"],
    ["Instagram", "instagram.com/wangwavy", "https://www.instagram.com/wangwavy", "@wangwavy"],
    ["Discord", "wangwavy", "https://discord.com/users/699128444344205312", "wangwavy"],
  ],
  // on the site only, never on the CV
  email: "jiabiscuit@gmail.com",

  // github rebuilds my CV from this file whenever I push (cv/ and .github/workflows/cv.yml),
  // so it never goes out of date. no phone number or email on it, on purpose.
  cvFile: "cv.pdf",


  // "github" reads the live numbers from my github card's card_stats.json.
  // githubSaved is a backup copy for when that can't load.
  githubStatsUrl: "https://raw.githubusercontent.com/wangwavy/wangwavy/main/card_stats.json",
  githubSaved: { repos: 11, contributed: 11, stars: 2, commits: 1241, followers: 0, additions: 702681, deletions: 457430, updated: "2026-12-12 11:19 UTC" },

  // my ascii portrait, same one as on my github card
  art: `
                   oxc=+coooooo
              %OO#@@@@@@@@@@@@Oxx
             #%@@@@@@@@@@@@@@@@#OoO
            O%%@@#oc+===+ccxoO@@%%Oo
           coOooOoc*=-;-=+*ccoO%%%%#Oo
          Oooxxxxc*+=-;;-=xOoo#%%%@@%OO
          #OooO#%%o+=-;;-=#@@@@@@%@@@%O
         ##%@@%o*+=--;;-=--=**x#@@@@@@#
         ##@@*===o%*;:;+-;=o%@#oo#@@@%#
          #@+;;;;;;:::-%O-;;-+*xoO%@@@%
          ##=;:,,::::;=%@*;::;=coo%@@@
          oo-;::;=;;-=o@@@O=--+xOO%O#
           --;-cc;;;--+oOOx***c##O#o#
           ;;;;-*%#=-=*o#@@%*+cooOOO#
            --;;;;+-;-=*o%O++*cxo###
            **-:::::;-+coc**cxxo#@@
             ++-;::::;-=+*coOOOO%@@
             ++===---==+cO%@%#OO#@@
              --;-=co##%%%#OoxxoO@@
              c-:::;;-*cxxoxcccxO@@@@@%%%%
            %@o-:,:::;-=====+*co@@@@@%###%%##
          #O@@c-:,,:::;-;::;-+c%@@@#####@@%###
        #OO%@@+;:,,,:;;::,:;-+%@%#####%@@%@@@@##
       OOOO%@@c-:,,,,:,,,,:;+%@####%@@@@@@@OoooooO
    %##ooooO@@O*;,,,,,,,,,;+@@@@@@@@@@@@#oxxxooooo
`,
};
