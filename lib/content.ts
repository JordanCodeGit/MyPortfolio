/**
 * Every word, link and picture description on the page.
 * If a fact isn't known yet, write [PLACEHOLDER: what is missing]. The build refuses to go live with one.
 */

/** The places in the town, in walking order. Each one is a section of the page with this id. */
export const STOPS = [
  "start",
  "about",
  "education",
  "hiowy",
  "hiowy-app",
  "uemkasolve",
  "uemkasolve-app",
  "logicheck",
  "logicheck-app",
  "experience",
  "experience-more",
  "stage",
  "awards",
  "contact",
] as const;

export type StopId = (typeof STOPS)[number];
export type Companion = "owy" | "fluffy" | "panda";
export type Picture = { src: string; width: number; height: number; alt: string };
export type Link = { label: string; href: string };

export const site = {
  title: "Jordan | Portfolio",
  url: "https://jordanaw.vercel.app",
  description:
    "Junior Project Manager, full-time from January 2028. Computer science student at Telkom University. Projects: HiOwy, UEMKASolve and LogiCheck.",
};

export const me = {
  name: "Jordan Angkawijaya",
  role: "Junior Project Manager",
  study: "computer science student at Telkom University.",
  start: "Full-time from January 2028.",
  email: "jordanaw0117@gmail.com",
  linkedin: "https://www.linkedin.com/in/jordan-angkawijaya",
  cv: "/cv.pdf",
  photo: {
    src: "/pictures/jordan.webp",
    width: 843,
    height: 1264,
    alt: "Jordan Angkawijaya in glasses and a checked vest, holding an open book",
  } satisfies Picture,
};

/** `short` replaces the label where there is little room. */
export const menu: { label: string; short?: string; to: StopId }[] = [
  { label: "About me", short: "About", to: "about" },
  { label: "Projects", to: "hiowy" },
  { label: "Experience", to: "experience" },
  { label: "On stage", to: "stage" },
  { label: "Awards", to: "awards" },
  { label: "Contact", to: "contact" },
];

export const companions: Record<Companion, { name: string; who: string; says: string }> = {
  owy: { name: "Owy", who: "the owl from HiOwy", says: "Hoo hoo!" },
  fluffy: { name: "Fluffy", who: "my childhood dog doll", says: "Woof!" },
  panda: { name: "Panda", who: "my cat", says: "Meow!" },
};

export const about = {
  title: "About me",
  lines: [
    "I'm a computer science student who manages software projects. Right now that's HiOwy, a web app for reporting bullying at school. I'm also shadowing a senior project manager at PT EIT Developer Indonesia.",
    "Before that, I managed UEMKASolve, which has a registered copyright, and LogiCheck, which won a gold medal at ISIF 2025.",
  ],
  /** Followed by the name of the companion and who it is. */
  walking: "Walking with me is",
};

export const education = {
  title: "Education",
  school: "Telkom University",
  degree: "Computer Science, 2023 to 2027 (expected)",
  lines: [
    "GPA 3.99 of 4.00, on a full OPES scholarship.",
    "3rd place, Outstanding Student 2026, across all four campuses.",
    {
      label: "First author of a paper on cafe reviews, published by IEEE in 2026.",
      href: "https://doi.org/10.1109/IWBIS71523.2026.11829139",
    },
  ],
};

export type Project = {
  id: "hiowy" | "uemkasolve" | "logicheck";
  name: string;
  lines: string[];
  /** What Jordan says in the speech bubble. */
  said: string;
  /** The second part of the project, next to the billboard. */
  app: { lines: string[]; link?: Link; picture: Picture; full: Omit<Picture, "alt"> };
};

export const projects: Project[] = [
  {
    id: "hiowy",
    name: "HiOwy",
    lines: [
      "A web app for students to report bullying at their school. I'm the project manager in a team of six.",
      "A reporter can choose to show who they are, and can also name other students.",
    ],
    said: "That's why we never promise 100% anonymity.",
    app: {
      lines: [
        "Before anyone reports, the app shows what it stores, what it doesn't, and that their own story can still show who they are.",
        "We presented it to a middle school on 10 December 2026, and we're handing it over now. In our survey that day, 19 teachers and staff gave the app 4.65 out of 5.",
      ],
      link: {
        label: "Read our article",
        href: "https://jatengku.com/sosialisasi-hiowy-platform-pelaporan-kasus-perundungan-untuk-mendukung-layanan-bimbingan-dan-konseling-di-smp-telkom-purwokerto/",
      },
      picture: {
        src: "/pictures/hiowy-board.webp",
        width: 762,
        height: 425,
        alt: "The privacy note in HiOwy. Owy lists what the app stores and what it doesn't, and warns that your own story can reveal who you are.",
      },
      full: { src: "/pictures/hiowy.webp", width: 766, height: 834 },
    },
  },
  {
    id: "uemkasolve",
    name: "UEMKASolve",
    lines: [
      "A digital cash book for small shops. I was the project manager in a team of five.",
      "The receipt scanner had to wait until the main features were done.",
    ],
    said: "I advised setting it aside first, because the team was also juggling classes and other projects.",
    app: {
      lines: [
        "In a usability test with 15 people, task times fell by 12.82% on average.",
        "It has a registered copyright, paid for by our university.",
      ],
      picture: {
        src: "/pictures/uemkasolve.webp",
        width: 608,
        height: 339,
        alt: "The dashboard of UEMKASolve, with the balance, the income, the expenses and the profit of a shop, and a chart of its cash.",
      },
      full: { src: "/pictures/uemkasolve.webp", width: 608, height: 339 },
    },
  },
  {
    id: "logicheck",
    name: "LogiCheck",
    lines: [
      "It asks questions about a claim instead of telling you if it's true. I planned the features and coordinated our team of six.",
      "Everyone in our group presented an idea for ISIF 2025. We voted, and mine won.",
    ],
    said: "The core of our concept is asking people to think it through themselves.",
    app: {
      lines: [
        "Gold medal at ISIF 2025, in the education category.",
        "The copyright was registered in 2026.",
      ],
      link: { label: "Open LogiCheck", href: "https://logi-check.vercel.app/" },
      picture: {
        src: "/pictures/logicheck-board.webp",
        width: 840,
        height: 467,
        alt: "The home page of LogiCheck, with its three tools: Core Analyzer, The Dojo and Essay Clinic.",
      },
      full: { src: "/pictures/logicheck.webp", width: 1600, height: 889 },
    },
  },
];

/** Stands above the name of a project, such as "Project 1 of 3". */
export const projectNumber = (index: number) => `Project ${index + 1} of ${projects.length}`;

export type Role = { role: string; where: string; when: string; what?: string };

/** Newest first. The page shows them two at a time. */
export const experience: { title: string; roles: Role[] } = {
  title: "Experience",
  roles: [
    {
      role: "Junior Project Manager",
      where: "PT EIT Developer Indonesia, Purwokerto",
      when: "Since January 2026",
      what: "I'm shadowing a senior project manager on two client projects in Jira and Trello.",
    },
    {
      role: "Head of Hospitality Division",
      where: "The INDEX, Purwokerto",
      when: "Since June 2024",
      what: "I recruited volunteers, and the operations team grew from 3 to 8 people.",
    },
    {
      role: "Vice President",
      where: "Satria Muda Community, Purwokerto",
      when: "December 2023 to October 2025",
      what: "I managed the review of 47 grant proposals for a national selection.",
    },
    {
      role: "Full-stack web developer intern",
      where: "PT Solusi247, Yogyakarta",
      when: "April to September 2022, before university",
    },
  ],
};

export const stage = {
  title: "On stage",
  lines: [
    "Speaker at the campus orientation for new students (PKKMB 2026) and at ORTEPA 2026.",
    "Once, as a moderator, I was suddenly told that the time was cut.",
  ],
  said: "I had to tell the speaker beside me that our time was cut. It wasn't easy news to give.",
  picture: {
    src: "/pictures/ortepa.webp",
    width: 500,
    height: 318,
    alt: "Jordan in glasses and a dark varsity jacket, speaking into a microphone at ORTEPA 2026",
  } satisfies Picture,
};

export type Award = { place: string; what: string; href: string };

export const awards: { title: string; list: Award[]; certificates: (Link | string)[] } = {
  title: "Awards",
  list: [
    {
      place: "Gold medal",
      what: "ISIF 2025, LogiCheck",
      href: "https://drive.google.com/file/d/1zEGuWYKMa52jlghgn1kAQtbwGmobzfXy/view?usp=sharing",
    },
    {
      place: "3rd place",
      what: "Outstanding Student, Telkom University 2026",
      href: "https://purwokerto.telkomuniversity.ac.id/membanggakan-2-mahasiswa-telkom-university-raih-pilmapres-2026/",
    },
    {
      place: "2nd place",
      what: "Innovation proposal, ISC Brawijaya 2025",
      href: "https://drive.google.com/file/d/1T46MycOyk5hk84n51BejtWUcDZETOYWN/view?usp=sharing",
    },
    {
      place: "1st place",
      what: "Best Presentation (group), SUT Thailand 2025",
      href: "https://drive.google.com/file/d/1lIGrHVC7SOdCXzqtBI914nhCFnXYYnNf/view?usp=sharing",
    },
    {
      place: "2nd place",
      what: "National student debate 2024",
      href: "https://drive.google.com/file/d/1KkxUoWjf9rhlJHJHCH59b2w66i1Bp7Ub/view?usp=sharing",
    },
    {
      place: "1st place",
      what: "OSPN English 2023",
      href: "https://drive.google.com/file/d/1SOFqvFVl0iEBRifUFZS-6HJHTMnq-vMu/view?usp=sharing",
    },
  ],
  certificates: [
    {
      label: "Azure AI Fundamentals",
      href: "https://drive.google.com/file/d/1zoN2pNo7aNn8CJhE4Rgoqj_Uj3gerXDT/view?usp=sharing",
    },
    {
      label: "AWS Cloud Foundations",
      href: "https://drive.google.com/file/d/1ssHZ1hxCKH0spuj4WZOJzsnkVfrsaV_J/view?usp=sharing",
    },
    "TOEIC 900 (2022)",
  ],
};

export const contact = {
  title: "Full-time from January 2028",
  line: "On site or online. I expect to graduate in December 2027.",
  place: "Central Java, Indonesia",
};

/** Buttons, settings and the hidden names that screen readers say. */
export const labels = {
  skip: "Skip to the text",
  bar: "Main",
  viewCv: "View CV",
  cv: "CV",
  email: "Email me",
  linkedin: "LinkedIn",
  back: "Back to the start",
  certificates: "Certificates",
  who: "Who should walk with me?",
  settings: "Change who walks with me, the speed, the sound or the wind",
  pace: "Walking speed",
  paces: { slow: "Slow", medium: "Medium", fast: "Fast" },
  sound: "Music and animal sounds",
  wind: "Wind and leaves",
  walking: "Walking",
  on: "On",
  off: "Off",
  photo: "Show the photo of me",
  open: "Open the picture in full size",
  full: "The picture in full size",
  close: "Close the picture",
  notFound: "This page doesn't exist.",
};
