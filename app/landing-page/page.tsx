
"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const WHATSAPP = "https://wa.me/94756676628";
const PHONE = "+94 75 667 6628";
const INSTAGRAM = "https://www.instagram.com/khalifa___niyas/";
const LMS = "https://www.lms.khalifaniyas.lk/";

const NAV = [
  { label: "Programs", href: "#programs" },
  { label: "Classes", href: "#classes" },
  { label: "Syllabus", href: "#syllabus" },
  { label: "About", href: "#instructor" },
];

const CENTRES = [
  { id: "maxicon", name: "Maxicon Institute", area: "Kiribathgoda", mode: "In person", days: "Wednesdays", format: "Full-day sessions", description: "A full day dedicated to theory, revision and intensive practical work." },
  { id: "sigma", name: "Sigma Institute", area: "Kirulapone, Colombo", mode: "In person", days: "Sundays", format: "Weekend batch", description: "A focused weekend class in a dedicated learning environment." },
  { id: "farade", name: "Farade Institute", area: "Kandy City Centre", mode: "In person", days: "Mondays", format: "Weekday batch", description: "A structured ICT class for students in and around Kandy." },
  { id: "sasik", name: "Sasik Institute", area: "Gampaha", mode: "In person", days: "Thursdays & Saturdays", format: "Two sessions a week", description: "Small, focused groups with time to practise and ask questions." },
  { id: "online", name: "Online classroom", area: "Zoom + LMS", mode: "Online", days: "Tuesdays, Thursdays & Fridays", format: "Live + recordings", description: "Join interactive live lessons from anywhere in Sri Lanka, then revisit them on the LMS." },
];

const UNITS = [
  "Concepts of ICT", "History of Computers", "Data Representation", "Logic Gates",
  "Operating System", "Networking", "Information System", "Database",
  "Programming", "Web Development", "Internet of Things", "E-Business", "Trends in ICT",
];

const PROGRAMS = [
  {
    number: "01", name: "Sprint60", descriptor: "Quick-paper series", accent: "red",
    intro: "Build recall, accuracy and speed — one focused hour at a time.",
    details: ["One-hour timed papers", "Questions combine two or more units", "Review answers and close knowledge gaps", "Practise managing exam time", "Regular sessions throughout revision"],
  },
  {
    number: "02", name: "Revision", descriptor: "Exam-standard paper series", accent: "dark",
    intro: "Go deeper with challenging questions designed to test your understanding.",
    details: ["Monthly paper sessions", "Lesson-based and term-based papers", "Challenging, exam-focused questions", "Identify strengths and weaknesses", "Prepare against actual exam standards"],
  },
];

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } },
};

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      variants={fadeUp}
      initial={reduce ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.14 }}
      transition={{ delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span aria-hidden className="inline-flex text-lg leading-none">{diagonal ? "↗" : "→"}</span>;
}

function SectionIntro({ eyebrow, title, copy, light = false }: { eyebrow: string; title: React.ReactNode; copy?: string; light?: boolean }) {
  return (
    <div className={`mb-10 grid gap-5 md:mb-14 md:grid-cols-[1fr_0.65fr] md:items-end ${light ? "text-white" : ""}`}>
      <div>
        <p className={`mb-4 text-[11px] font-bold uppercase tracking-[0.22em] ${light ? "text-red-300" : "text-red-700"}`}>{eyebrow}</p>
        <h2 className="max-w-3xl text-balance text-4xl font-semibold leading-[0.98] tracking-[-0.055em] sm:text-5xl md:text-6xl">{title}</h2>
      </div>
      {copy && <p className={`max-w-md text-[15px] leading-7 ${light ? "text-white/80" : "text-neutral-600"}`}>{copy}</p>}
    </div>
  );
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="absolute inset-x-0 top-0 z-50 px-5 pt-5 sm:px-8">
      <nav className="mx-auto flex max-w-[1320px] items-center justify-between border-b border-white/20 pb-4 text-white" aria-label="Main navigation">
        <a href="#top" className="flex items-center gap-3" aria-label="Khalifa Niyas home">
          <img src="/logo.png" alt="Khalifa Niyas" className="h-9 w-auto max-w-[180px] object-contain brightness-0 invert" />
        </a>
        <div className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => <a key={item.href} href={item.href} className="text-[13px] font-medium text-white/85 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{item.label}</a>)}
          <a href={LMS} className="text-[13px] font-medium text-white/85 transition-colors hover:text-white">LMS login</a>
          <a href={WHATSAPP} className="inline-flex items-center gap-3 bg-white px-4 py-2.5 text-[13px] font-semibold text-neutral-950 transition-colors hover:bg-red-100">Enquire now <Arrow diagonal /></a>
        </div>
        <button type="button" className="md:hidden border border-white/50 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? "Close" : "Menu"}</button>
      </nav>
      {menuOpen && <div id="mobile-menu" className="mx-auto max-w-[1320px] border-b border-white/20 bg-neutral-950 px-5 py-5 text-white md:hidden">
        <div className="flex flex-col gap-4">{NAV.map((item) => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="text-sm">{item.label}</a>)}<a href={LMS} className="text-sm">LMS login</a><a href={WHATSAPP} className="text-sm font-semibold text-red-300">Enquire on WhatsApp <Arrow diagonal /></a></div>
      </div>}
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="relative isolate overflow-hidden bg-[#171717] text-white">
      <div className="mx-auto grid min-h-[720px] max-w-[1440px] items-center gap-12 px-5 pb-16 pt-32 sm:px-8 lg:min-h-[790px] lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-14 lg:pt-32">
        <div className="relative z-10 max-w-3xl">
          <Reveal>
            <p className="mb-7 flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-white/85"><span className="h-px w-8 bg-[#ed1c24]" /> 2027 A/L · English-medium ICT</p>
            <h1 className="max-w-3xl text-balance text-[clamp(3.25rem,7.5vw,7.4rem)] font-semibold leading-[0.88] tracking-[-0.075em]">Fulfilling the<br />A/L ICT <span className="text-[#ed1c24]">'A'</span> dream<span className="text-[#ed1c24]">.</span></h1>
            <p className="mt-8 max-w-xl text-base leading-7 text-white/80 sm:text-lg sm:leading-8">Join the highest producing A/L ICT class in the island and pave your path to success.</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href={WHATSAPP} className="inline-flex items-center gap-5 bg-[#c8101e] px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#a80e19]">Join a class <Arrow diagonal /></a>
              <a href="#programs" className="inline-flex items-center gap-4 border border-white/25 px-6 py-4 text-sm font-semibold text-white transition-colors hover:border-white/60">Explore the programs <Arrow /></a>
            </div>
            <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/15 pt-5 font-mono text-[10px] font-medium uppercase tracking-[0.15em] text-white/80"><span>13 syllabus units</span><span>5 learning locations</span><span>2027 A/L preparation</span></div>
          </Reveal>
        </div>
        <Reveal delay={0.12} className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
          <div className="relative aspect-[4/5] max-h-[620px] overflow-hidden border border-white/15 bg-[#f3f1ed]">
            <img src="/posters/khalifa-ict-poster.jpeg" alt="Khalifa Niyas A/L ICT revision programme poster" className="h-full w-full object-cover object-center" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between border-t border-white/30 bg-black/75 px-4 py-3 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-white"><span>Learn · Practise · Progress</span><span>KN / 2027</span></div>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden border-l-4 border-[#ed1c24] bg-white px-5 py-4 text-[#171717] sm:block"><p className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-gray-900">The goal</p><p className="mt-1 font-serif text-2xl italic">Your A. Your future.</p></div>
        </Reveal>
      </div>
      <div className="border-t border-white/15 bg-[#171717]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-4 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-white/80 sm:px-8 lg:px-14"><span>Learn with clarity</span><span className="hidden sm:block">A/L Information & Communication Technology</span><span>Built around the real exam <Arrow /></span></div>
      </div>
    </section>
  );
}

function ProgramsSection() {
  return (
    <section id="programs" className="bg-[#f3f1ed] px-5 py-24 sm:px-8 lg:px-14 lg:py-32">
      <div className="mx-auto max-w-[1320px]">
        <SectionIntro eyebrow="Preparation, with a plan" title={<>Two ways to get<br />exam-ready.</>} copy="A consistent rhythm of quick recall and deeper exam practice helps you move from knowing the content to using it with confidence." />
        <div className="grid border-y border-neutral-300 md:grid-cols-2 md:divide-x md:divide-neutral-300">
          {PROGRAMS.map((program, index) => <Reveal key={program.name} delay={index * 0.08} className="group py-8 md:px-9 md:py-10 first:md:pl-0 last:md:pr-0">
            <div className="flex items-start justify-between gap-4"><span className="text-xs font-semibold tabular-nums text-neutral-500">/{program.number}</span><span className={`border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ${program.accent === "red" ? "border-red-700/40 text-red-800" : "border-neutral-400 text-neutral-700"}`}>{program.descriptor}</span></div>
            <h3 className="mt-10 text-5xl font-semibold tracking-[-0.065em] sm:text-6xl">{program.name}<span className="text-[#c8101e]">.</span></h3>
            <p className="mt-4 max-w-md text-base leading-7 text-neutral-700">{program.intro}</p>
            <ul className="mt-8 space-y-3 border-t border-neutral-300 pt-6">{program.details.map((detail) => <li key={detail} className="flex gap-3 text-sm text-neutral-800"><span className="mt-[2px] text-[#c8101e]">↗</span><span>{detail}</span></li>)}</ul>
          </Reveal>)}
        </div>
        <div className="mt-8 flex flex-col justify-between gap-5 bg-[#e8e5df] p-6 sm:flex-row sm:items-center sm:p-8">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-800">Beyond the papers</p><h3 className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-neutral-950">Unit seminars. Term seminars. Final revision.</h3><p className="mt-2 text-sm text-neutral-700">Seminar dates are announced on Instagram.</p></div>
          <a href={INSTAGRAM} className="inline-flex w-fit items-center gap-5 border border-neutral-500 px-5 py-3 text-sm font-semibold text-neutral-950 transition-colors hover:border-neutral-900">Follow on Instagram <Arrow diagonal /></a>
        </div>
      </div>
    </section>
  );
}

function Instructor() {
  return (
    <section id="instructor" className="bg-white px-5 py-24 sm:px-8 lg:px-14 lg:py-32">
      <div className="mx-auto grid max-w-[1320px] gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-24">
        <Reveal className="relative flex min-h-[360px] flex-col justify-between bg-[#f3f1ed] p-7 sm:min-h-[470px] sm:p-10">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">Your ICT instructor</span>
          <div><img src="/logo.png" alt="Khalifa Niyas" className="mb-8 h-auto w-full max-w-[390px] object-contain object-left" /><div className="flex items-end justify-between gap-4 border-t border-neutral-400/70 pt-4"><div><p className="text-[10px] uppercase tracking-[0.16em] text-neutral-600">Qualification</p><p className="mt-1 text-sm font-semibold text-neutral-950">BIT · University of Moratuwa (Reading)</p></div><span className="font-serif text-4xl italic text-red-800">KN.</span></div></div>
        </Reveal>
        <Reveal className="flex flex-col justify-center">
          <p className="mb-5 text-[11px] font-bold uppercase tracking-[0.22em] text-red-800">The person behind the lessons</p>
          <h2 className="max-w-2xl text-4xl font-semibold leading-[1.02] tracking-[-0.055em] sm:text-5xl lg:text-6xl">Complex ideas.<br /><span className="font-serif font-normal italic">Clear understanding.</span></h2>
          <p className="mt-7 max-w-xl text-base leading-8 text-neutral-700">“My goal is to demystify technology, turning abstract concepts into practical, empowering skills for the next digital generation.”</p>
          <div className="mt-10 grid max-w-lg grid-cols-2 border-y border-neutral-300 py-5"><div className="pr-5"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-600">A/L 2023 result</p><p className="mt-2 text-2xl font-semibold tracking-[-0.05em] sm:text-3xl">4th / 25th</p><p className="mt-1 text-xs text-neutral-600">District / Island</p></div><div className="border-l border-neutral-300 pl-5"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-600">Students guided</p><p className="mt-2 text-2xl font-semibold tracking-[-0.05em] sm:text-3xl">2,000+</p><p className="mt-1 text-xs text-neutral-600">And counting</p></div></div>
        </Reveal>
      </div>
    </section>
  );
}

function Classes() {
  const [active, setActive] = useState(CENTRES[0].id);
  const centre = CENTRES.find((item) => item.id === active) ?? CENTRES[0];
  return (
    <section id="classes" className="bg-[#171717] px-5 py-24 text-white sm:px-8 lg:px-14 lg:py-32">
      <div className="mx-auto max-w-[1320px]">
        <SectionIntro light eyebrow="Find your classroom" title={<>Good teaching.<br /><span className="font-serif font-normal italic text-[#ed1c24]">Within reach.</span></>} copy="Choose the location or learning format that works for you. Select a class to see its schedule and ask about joining." />
        <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:gap-16">
          <div role="tablist" aria-label="Class locations" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1 lg:gap-0">
            {CENTRES.map((item, index) => <button key={item.id} id={`class-tab-${item.id}`} type="button" role="tab" aria-selected={active === item.id} aria-controls="class-panel" onClick={() => setActive(item.id)} className={`group flex min-h-[82px] flex-col items-start justify-center border p-4 text-left transition-colors sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:border-x-0 lg:border-b-0 lg:first:border-t ${active === item.id ? "border-[#c8101e] bg-[#c8101e] text-white" : "border-white/30 text-white hover:border-white/60"}`}><span className="flex items-center gap-3"><span className="text-[10px] tabular-nums opacity-90">0{index + 1}</span><span className="text-sm font-semibold">{item.name}</span></span><span className={`mt-1 pl-6 text-xs lg:mt-0 lg:pl-0 ${active === item.id ? "text-white" : "text-white/85"}`}>{item.area}</span></button>)}
          </div>
          <div id="class-panel" role="tabpanel" aria-labelledby={`class-tab-${centre.id}`} className="min-h-[350px] border border-white/25 bg-[#171717] p-6 sm:p-9 lg:p-12">
            <AnimatePresence mode="wait"><motion.div key={centre.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="flex min-h-[285px] flex-col">
              <div className="flex items-center justify-between gap-4"><span className={`text-[10px] font-bold uppercase tracking-[0.18em] ${centre.mode === "Online" ? "text-[#e7bb72]" : "text-white/85"}`}>{centre.mode} className</span><span className="text-xs text-white/85">{centre.area}</span></div>
              <h3 className="mt-8 text-4xl font-semibold tracking-[-0.055em] sm:text-5xl">{centre.name}<span className="text-[#ed1c24]">.</span></h3>
              <p className="mt-4 max-w-lg text-sm leading-7 text-white/85 sm:text-base">{centre.description}</p>
              <div className="mt-8 grid max-w-lg grid-cols-2 border-y border-white/25 py-4"><div className="pr-4"><p className="text-[10px] uppercase tracking-[0.16em] text-white/85">Class days</p><p className="mt-2 text-sm font-semibold">{centre.days}</p></div><div className="border-l border-white/25 pl-4"><p className="text-[10px] uppercase tracking-[0.16em] text-white/85">Format</p><p className="mt-2 text-sm font-semibold">{centre.format}</p></div></div>
              <div className="mt-auto pt-8"><a href={`${WHATSAPP}?text=${encodeURIComponent(`Hi, I'd like to know more about the ${centre.name} class.`)}`} className="inline-flex items-center gap-5 bg-white px-5 py-3.5 text-sm font-semibold text-neutral-950 transition-colors hover:bg-red-100">Ask about this class <Arrow diagonal /></a></div>
            </motion.div></AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

function Syllabus() {
  return (
    <section id="syllabus" className="bg-[#f3f1ed] px-5 py-24 sm:px-8 lg:px-14 lg:py-32">
      <div className="mx-auto max-w-[1320px]">
        <SectionIntro eyebrow="The complete course" title={<>Thirteen units.<br />One clear path.</>} copy="From the foundations of computing to modern technology, work through the full A/L ICT syllabus in a structured sequence." />
        <ol className="grid grid-cols-1 border-t border-neutral-300 sm:grid-cols-2 lg:grid-cols-3">
          {UNITS.map((unit, index) => <li key={unit} className="group flex min-h-[92px] items-center gap-5 border-b border-neutral-300 py-5 transition-colors hover:bg-white/65 sm:px-4 first:sm:pl-0"><span className="w-9 shrink-0 font-serif text-2xl italic text-red-800">{String(index + 1).padStart(2, "0")}</span><span className="flex-1 text-[15px] font-semibold tracking-[-0.02em] text-neutral-900">{unit}</span><span className="pr-2 text-neutral-500 transition-all group-hover:translate-x-1 group-hover:text-red-800"><Arrow /></span></li>)}
        </ol>
      </div>
    </section>
  );
}

function Experience() {
  const benefits = [
    { n: "01", title: "Learn by doing", copy: "Practical scenarios, live demonstrations and guided problem-solving." },
    { n: "02", title: "Know where you stand", copy: "Quizzes, mock papers and feedback that help you focus your effort." },
    { n: "03", title: "Materials that help", copy: "Printed full-colour booklets, revision maps and concise reference sheets." },
    { n: "04", title: "Keep learning", copy: "LMS access, lesson recordings and a place to revisit difficult topics." },
  ];
  return (
    <section className="bg-white px-5 py-24 sm:px-8 lg:px-14 lg:py-28">
      <div className="mx-auto max-w-[1320px]">
        <SectionIntro eyebrow="More than a lesson" title={<>A system built<br />around progress.</>} copy="The right support makes the difference between simply attending a class and making steady progress." />
        <div className="grid border-t border-neutral-300 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((item) => <Reveal key={item.n} className="border-b border-neutral-300 py-7 sm:px-5 sm:first:pl-0 sm:[&:nth-child(2)]:border-l sm:[&:nth-child(2)]:pl-6 lg:border-b-0 lg:border-l lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0"><span className="text-xs font-semibold text-red-800">/{item.n}</span><h3 className="mt-8 text-2xl font-semibold tracking-[-0.045em]">{item.title}</h3><p className="mt-3 max-w-xs text-sm leading-6 text-neutral-700">{item.copy}</p></Reveal>)}
        </div>
      </div>
    </section>
  );
}

function Join() {
  return (
    <section id="join" className="bg-[#c8101e] px-5 py-20 text-white sm:px-8 lg:px-14 lg:py-28">
      <div className="mx-auto flex max-w-[1320px] flex-col justify-between gap-10 lg:flex-row lg:items-end">
        <div className="max-w-3xl"><p className="mb-5 text-[11px] font-bold uppercase tracking-[0.22em] text-white/90">Your next step starts here</p><h2 className="text-balance text-5xl font-semibold leading-[0.92] tracking-[-0.065em] sm:text-6xl lg:text-7xl">Ready to make<br /><span className="font-serif font-normal italic">your A happen?</span></h2><p className="mt-6 max-w-lg text-base leading-7 text-white/90">Tell us where you’re based and we’ll help you find the right class and batch.</p></div>
        <div className="flex shrink-0 flex-col items-start gap-4"><a href={WHATSAPP} className="inline-flex items-center gap-8 bg-white px-6 py-4 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-100">WhatsApp {PHONE} <Arrow diagonal /></a><a href={INSTAGRAM} className="text-sm font-medium text-white underline decoration-white/60 underline-offset-4 hover:decoration-white">Or message us on Instagram</a></div>
      </div>
    </section>
  );
}

function Footer() {
  const socials = [
    { label: "Facebook", href: "https://www.facebook.com/khalifa.niyas/" },
    { label: "Instagram", href: INSTAGRAM },
    { label: "YouTube", href: "https://www.youtube.com/@khalifaniyas5193" },
    { label: "TikTok", href: "https://www.tiktok.com/@khalifa___niyas" },
  ];
  return (
    <footer className="bg-[#171717] px-5 py-12 text-white sm:px-8 lg:px-14">
      <div className="mx-auto max-w-[1320px]">
        <div className="grid gap-10 border-b border-white/15 pb-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div><img src="/logo.png" alt="Khalifa Niyas" className="h-9 w-auto max-w-[190px] brightness-0 invert" /><p className="mt-5 max-w-xs text-sm leading-6 text-white/85">English-medium A/L ICT education, built around understanding and exam confidence.</p></div>
          <div><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/90">Explore</h3><ul className="mt-5 space-y-3 text-sm text-white">{NAV.map((item) => <li key={item.href}><a href={item.href} className="transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{item.label}</a></li>)}<li><a href={LMS} className="transition-colors hover:text-white">LMS login</a></li></ul></div>
          <div><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/90">Class locations</h3><ul className="mt-5 space-y-3 text-sm text-white">{CENTRES.map((item) => <li key={item.id}>{item.area}</li>)}</ul></div>
          <div><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/90">Follow</h3><ul className="mt-5 space-y-3 text-sm text-white">{socials.map((item) => <li key={item.label}><a href={item.href} target="_blank" rel="noreferrer" className="transition-colors hover:text-white">{item.label} <Arrow diagonal /></a></li>)}</ul></div>
        </div>
        <div className="flex flex-col justify-between gap-3 pt-5 text-[11px] text-white/85 sm:flex-row"><span>© {new Date().getFullYear()} Khalifa Niyas. All rights reserved.</span><span>Learn with clarity. Prepare with purpose.</span></div>
      </div>
    </footer>
  );
}

export default function Page() {
  return (
    <main className="min-h-screen overflow-hidden bg-white font-sans text-neutral-950 selection:bg-red-200 selection:text-neutral-950">
      <Header />
      <Hero />
      <ProgramsSection />
      <Instructor />
      <Classes />
      <Syllabus />
      <Experience />
      <Join />
      <Footer />
    </main>
  );
}
