// Builds public/course-overview.html — a one-page, session-by-session overview of ISOM 260
// for meetings. Reads src/content/sessions/*.json and src/data/calendar.json so it stays in sync.
// Run: node scripts/build-overview.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// --lite: a high-level version (titles, one-liners, dates only) for sharing outside the course team.
const LITE = process.argv.includes('--lite');
const LITE_BLURBS = {
  1: 'The landscape of AI in business, and the course toolkit.',
  2: 'Neural networks and large language models, demystified hands-on.',
  3: 'Tokens, the context window, and a first call to a model API.',
  4: 'The agent loop with production guardrails, then a prototype product shipped as a team.',
  5: 'The agent leaves the notebook and runs as a messaging bot with real tools.',
  6: 'Reasoning patterns and agent architectures. Midterm project assigned.',
  7: 'Agents that answer from documents and cite their sources.',
  8: 'Multi-agent pipelines, and when one agent should become two.',
  9: 'Domain-specific agents for marketing, finance, HR, and operations.',
  10: 'Approval gates, confidence thresholds, and production safety.',
  11: 'Test suites and systematic evaluation of agent quality.',
  12: 'Teams form, scope locks, and final builds begin.',
  13: 'Live demos and peer evaluation.',
};
const cal = JSON.parse(readFileSync(resolve(root, 'src/data/calendar.json'), 'utf8'));
const dir = resolve(root, 'src/content/sessions');
const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();

// Sessions whose content has been rebuilt for Fall 2026 (git history: session-09..13 untouched since Sep 14 import).
const REBUILT = new Set([1, 2, 3, 4, 5, 6, 7, 8]);

const PHASES = [
  { key: 'foundations', name: 'Foundations', sessions: [1, 2, 3], thesis: 'What AI is, how it actually works, and the six lines that turn a user into a builder.' },
  { key: 'build', name: 'Build', sessions: [4, 5, 6], thesis: 'The agent loop, out of Colab and onto a phone, then taught to plan — and the midterm assigned.' },
  { key: 'scale', name: 'Scale', sessions: [7, 8], thesis: 'Agents that read documents and cite them, and the discipline of splitting one agent into two.' },
  { key: 'ship', name: 'Ship', sessions: [9, 10, 11, 12, 13], thesis: 'Industry agents, guardrails, evaluation, a build workshop and live demos.' },
];

const strip = s => (s || '').replace(/<[^>]+>/g, '');
const sessions = files.map(f => {
  const s = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  const calEntry = cal.sessions.find(c => c.number === s.number);
  return {
    n: s.number,
    slug: s.slug,
    title: strip(s.title),
    subtitle: s.subtitle,
    duration: s.duration,
    tags: s.tags || [],
    meetings: calEntry ? calEntry.meetings : [],
    objectives: (s.objectives || []).map(o => ({ title: o.title, description: o.description })),
    agenda: (s.agenda || []).filter(a => !a.isBreak).map(a => a.title),
    takeaways: (s.takeaways || []).map(t => t.text),
    activities: (s.activities || []).map(a => a.title),
    homework: (s.homework || []).map(h => ({ label: h.label, text: strip(h.text) })),
    counts: { resources: (s.resources || []).length, activities: (s.activities || []).length, videos: (s.videos || []).length },
    rebuilt: REBUILT.has(s.number),
  };
}).map(s => LITE ? { n: s.n, title: s.title, subtitle: LITE_BLURBS[s.n] || s.subtitle, duration: s.duration, meetings: s.meetings, objectives: [], agenda: [], takeaways: [], activities: [], homework: [], tags: [], rebuilt: true } : s);

const liteCal = { semester: cal.semester, course: cal.course, timezone: cal.timezone, meetingTime: cal.meetingTime, room: cal.room, holidays: cal.holidays, sessions: cal.sessions, deliverables: cal.deliverables.filter(d => d.id === 'midterm' || d.id === 'final').map(d => ({ ...d, canvas: undefined })), keyDates: cal.keyDates.filter(k => /Midterm Project assigned|Demo Days/.test(k.what)) };
const data = { cal: LITE ? liteCal : { ...cal }, sessions, phases: PHASES, lite: LITE, generated: new Date().toISOString().slice(0, 10) };

const html = `<title>${LITE ? 'ISOM 260 at a Glance' : 'ISOM 260 Semester Map'}</title>
<meta name="description" content="Session-by-session overview of ISOM 260 · AI for Business, Fall 2026.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=Space+Mono:wght@400;700&display=swap">
<style>
  :root {
    --bg: #f4f4f9; --bg-2: #ffffff; --bg-3: #ebebf3; --card: #ffffff;
    --text: #14141c; --text-2: #4e4e62; --muted: #8a8a9c;
    --cyan: #0a86ad; --purple: #6238d9; --magenta: #c2127f; --green: #0f8f5f; --orange: #c46a00;
    --cyan-soft: rgba(10,134,173,.12); --purple-soft: rgba(98,56,217,.12); --green-soft: rgba(15,143,95,.14); --orange-soft: rgba(196,106,0,.14);
    --border: rgba(20,20,28,.10); --border-strong: rgba(20,20,28,.22);
    --shadow: 0 1px 2px rgba(20,20,28,.06), 0 8px 24px -12px rgba(20,20,28,.18);
    --sans: 'Sora', ui-sans-serif, system-ui, sans-serif; --mono: 'Space Mono', ui-monospace, Menlo, monospace;
    color-scheme: light;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --bg: #0a0a0f; --bg-2: #12121a; --bg-3: #1a1a25; --card: #16161f;
      --text: #f0f0f5; --text-2: #a0a0b0; --muted: #606070;
      --cyan: #00d4ff; --purple: #a98bff; --magenta: #ff4fc3; --green: #35e39f; --orange: #ffa033;
      --cyan-soft: rgba(0,212,255,.12); --purple-soft: rgba(136,85,255,.16); --green-soft: rgba(0,255,136,.12); --orange-soft: rgba(255,136,0,.14);
      --border: rgba(255,255,255,.08); --border-strong: rgba(255,255,255,.2);
      --shadow: 0 1px 2px rgba(0,0,0,.4), 0 12px 32px -16px rgba(0,0,0,.8);
      color-scheme: dark;
    }
  }
  :root[data-theme="dark"] {
    --bg: #0a0a0f; --bg-2: #12121a; --bg-3: #1a1a25; --card: #16161f;
    --text: #f0f0f5; --text-2: #a0a0b0; --muted: #606070;
    --cyan: #00d4ff; --purple: #a98bff; --magenta: #ff4fc3; --green: #35e39f; --orange: #ffa033;
    --cyan-soft: rgba(0,212,255,.12); --purple-soft: rgba(136,85,255,.16); --green-soft: rgba(0,255,136,.12); --orange-soft: rgba(255,136,0,.14);
    --border: rgba(255,255,255,.08); --border-strong: rgba(255,255,255,.2);
    --shadow: 0 1px 2px rgba(0,0,0,.4), 0 12px 32px -16px rgba(0,0,0,.8);
    color-scheme: dark;
  }

  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--sans); font-size: 15px; line-height: 1.6; -webkit-font-smoothing: antialiased; }
  .wrap { max-width: 1120px; margin: 0 auto; padding-inline: clamp(16px, 4vw, 40px); padding-block: 0 80px; }
  a { color: var(--cyan); text-decoration: none; } a:hover { text-decoration: underline; }
  h1, h2, h3 { margin: 0; text-wrap: balance; line-height: 1.15; }
  .mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
  .eyebrow { font-family: var(--mono); font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); }
  :focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; border-radius: 4px; }

  /* Top bar */
  .topbar { position: sticky; top: 0; z-index: 10; background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border); }
  .topbar .in { max-width: 1120px; margin: 0 auto; padding: 10px clamp(16px, 4vw, 40px); display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
  .topbar .brand { font-weight: 600; letter-spacing: -.01em; }
  .topbar .brand span { color: var(--muted); font-weight: 400; }
  .topbar nav { display: flex; gap: 2px; margin-left: auto; flex-wrap: wrap; }
  .topbar nav a, .topbar button { font: inherit; font-size: 13px; color: var(--text-2); background: none; border: 1px solid transparent; border-radius: 6px; padding: 5px 10px; cursor: pointer; }
  .topbar nav a:hover, .topbar button:hover { background: var(--bg-3); text-decoration: none; color: var(--text); }
  .topbar button.on { border-color: var(--border-strong); color: var(--text); }

  /* Header */
  header.hero { padding-block: 44px 28px; display: grid; grid-template-columns: 1.4fr 1fr; gap: 32px; align-items: end; }
  header.hero h1 { font-size: clamp(30px, 4.2vw, 46px); font-weight: 600; letter-spacing: -.025em; }
  header.hero h1 em { font-style: normal; background: linear-gradient(100deg, var(--cyan), var(--purple)); -webkit-background-clip: text; background-clip: text; color: transparent; }
  header.hero p.lede { margin: 14px 0 0; color: var(--text-2); max-width: 56ch; font-size: 16px; }
  .facts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px 20px; border-left: 1px solid var(--border-strong); padding-left: 20px; }
  .facts div { display: grid; gap: 2px; }
  .facts b { font-weight: 500; font-size: 14px; }

  /* Calendar strip */
  section { padding-block: 28px; }
  .sec-head { display: flex; align-items: baseline; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
  .sec-head h2 { font-size: 22px; font-weight: 600; letter-spacing: -.015em; }
  .sec-head .sub { color: var(--text-2); font-size: 14px; }
  .strip-wrap { overflow-x: auto; padding-bottom: 6px; }
  .strip { display: grid; grid-template-columns: 52px repeat(var(--weeks), minmax(56px, 1fr)); gap: 4px; min-width: 820px; }
  .strip .lbl { font-family: var(--mono); font-size: 11px; color: var(--muted); display: flex; align-items: center; }
  .strip .wk { font-family: var(--mono); font-size: 11px; color: var(--muted); text-align: center; padding-bottom: 2px; white-space: nowrap; }
  .cell { height: 40px; border-radius: 6px; background: var(--bg-3); border: 1px solid var(--border); display: grid; place-items: center; font-family: var(--mono); font-size: 12px; color: var(--text-2); position: relative; }
  .cell.s { color: #fff; border-color: transparent; font-weight: 700; cursor: pointer; }
  .cell.s:hover { filter: brightness(1.1); }
  .cell.past.s { opacity: .55; }
  .cell.holiday { background: repeating-linear-gradient(135deg, var(--bg-3) 0 4px, transparent 4px 8px); color: var(--muted); font-size: 9px; text-align: center; line-height: 1.1; padding: 0 2px; overflow: hidden; overflow-wrap: anywhere; }
  .cell.today::after { content: ''; position: absolute; inset: -3px; border: 2px solid var(--magenta); border-radius: 8px; pointer-events: none; }
  .cell.key { box-shadow: inset 0 -3px 0 var(--orange); }
  .ph-foundations { background: var(--cyan); } .ph-build { background: var(--purple); } .ph-scale { background: color-mix(in srgb, var(--purple) 55%, var(--magenta)); } .ph-ship { background: var(--magenta); }
  :root[data-theme="dark"] .ph-foundations, :root:not([data-theme="light"]) .ph-foundations { color: #06212a; }
  .legend { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 12px; font-size: 12px; color: var(--text-2); }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .sw { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
  .sw.today { border: 2px solid var(--magenta); background: none; } .sw.key { background: var(--bg-3); box-shadow: inset 0 -3px 0 var(--orange); } .sw.hol { background: repeating-linear-gradient(135deg, var(--border-strong) 0 2px, transparent 2px 4px); }

  /* Phases + sessions */
  .phase { margin-top: 36px; }
  .phase-head { display: grid; grid-template-columns: auto 1fr; gap: 14px 18px; align-items: baseline; padding-bottom: 12px; border-bottom: 1px solid var(--border); margin-bottom: 14px; }
  .phase-head .bar { width: 10px; height: 10px; border-radius: 3px; align-self: center; }
  .phase-head h2 { font-size: 20px; font-weight: 600; letter-spacing: -.015em; }
  .phase-head .thesis { grid-column: 2; color: var(--text-2); font-size: 14px; max-width: 70ch; margin: 0; }
  .phase-head .range { grid-column: 2; color: var(--muted); font-size: 12px; }

  .session { border: 1px solid var(--border); border-radius: 10px; background: var(--card); margin-bottom: 10px; overflow: clip; transition: border-color .2s; }
  .session:hover { border-color: var(--border-strong); }
  .session.open { border-color: var(--border-strong); box-shadow: var(--shadow); }
  .session > summary { list-style: none; display: grid; grid-template-columns: 44px 1fr auto; gap: 16px; align-items: center; padding: 14px 18px; cursor: pointer; }
  .session > summary::-webkit-details-marker { display: none; }
  .session .num { font-family: var(--mono); font-size: 20px; font-weight: 700; color: var(--text-2); }
  .session .ttl { font-weight: 600; font-size: 16px; letter-spacing: -.01em; }
  .session .sub { color: var(--text-2); font-size: 13.5px; margin-top: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .session.open .sub { -webkit-line-clamp: unset; }
  .meta { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; text-align: right; }
  .dates { font-family: var(--mono); font-size: 12px; color: var(--text-2); white-space: nowrap; }
  .pill { font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
  .pill.taught { background: var(--green-soft); color: var(--green); }
  .pill.now { background: var(--magenta); color: #fff; }
  .pill.ready { background: var(--cyan-soft); color: var(--cyan); }
  .pill.planned { background: var(--orange-soft); color: var(--orange); }
  .chev { color: var(--muted); transition: transform .25s; margin-left: 8px; }
  .session.lite .row { display: grid; grid-template-columns: 44px 1fr auto; gap: 16px; align-items: center; padding: 14px 18px; }
  .session.lite.past { opacity: .72; }
  .session.lite .sub { -webkit-line-clamp: unset; }
  @media (max-width: 760px) { .session.lite .row { grid-template-columns: 34px 1fr; } .session.lite .meta { grid-column: 2; align-items: flex-start; } }
  .session.open .chev { transform: rotate(180deg); }

  .body { padding: 4px 18px 20px 78px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px 32px; border-top: 1px solid var(--border); padding-top: 18px; }
  .body h4 { margin: 0 0 8px; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); font-family: var(--mono); font-weight: 400; }
  .body ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; font-size: 14px; }
  .body li { padding-left: 14px; position: relative; color: var(--text); }
  .body li::before { content: ''; position: absolute; left: 0; top: .62em; width: 5px; height: 5px; border-radius: 50%; background: var(--purple); }
  .body .take li::before { background: var(--cyan); }
  .body .take strong { font-weight: 600; }
  .body .hw li { color: var(--text-2); } .body .hw b { color: var(--text); font-weight: 600; }
  .body .full { grid-column: 1 / -1; }
  .tags { display: flex; gap: 6px; flex-wrap: wrap; } .tag { font-size: 12px; padding: 2px 9px; border-radius: 999px; background: var(--bg-3); color: var(--text-2); border: 1px solid var(--border); }
  .mtgs { display: flex; gap: 8px; flex-wrap: wrap; }
  .mtg { font-family: var(--mono); font-size: 12px; padding: 4px 9px; border-radius: 6px; background: var(--bg-3); border: 1px solid var(--border); }
  .mtg.past { color: var(--muted); text-decoration: line-through; text-decoration-color: var(--border-strong); }
  .note { font-size: 13px; color: var(--orange); background: var(--orange-soft); padding: 8px 12px; border-radius: 6px; }

  /* Deliverables & dates */
  .two { display: grid; grid-template-columns: 1.3fr 1fr; gap: 32px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-family: var(--mono); font-weight: 400; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); padding: 6px 8px; border-bottom: 1px solid var(--border-strong); }
  td { padding: 9px 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
  td.mono { color: var(--text-2); white-space: nowrap; }
  td.pts { text-align: right; font-family: var(--mono); }
  tr.due-past td { color: var(--muted); }
  tr.retired td { color: var(--muted); font-size: 13px; } tr.retired td b { font-weight: 400; text-decoration: line-through; }
  .keydates { display: grid; gap: 10px; }
  .kd { display: grid; grid-template-columns: 64px 1fr; gap: 12px; padding: 10px 12px; border-radius: 8px; background: var(--card); border: 1px solid var(--border); }
  .kd .d { font-family: var(--mono); font-size: 13px; color: var(--orange); font-weight: 700; } .kd b { font-weight: 600; } .kd p { margin: 2px 0 0; color: var(--text-2); font-size: 13px; }
  .grading { display: flex; height: 14px; border-radius: 7px; overflow: hidden; margin: 10px 0 8px; }
  .grading span { display: block; }
  .glegend { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 6px 14px; font-size: 13px; color: var(--text-2); }
  .glegend i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 6px; }
  footer { color: var(--muted); font-size: 12px; margin-top: 40px; border-top: 1px solid var(--border); padding-top: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }

  /* Presenter mode */
  html.present body { font-size: 18px; }
  html.present .session .ttl { font-size: 20px; } html.present .session .sub { font-size: 16px; } html.present .body ul { font-size: 17px; }
  html.present .wrap { max-width: 1320px; }

  @media (max-width: 760px) {
    header.hero { grid-template-columns: 1fr; }
    .facts { border-left: 0; padding-left: 0; border-top: 1px solid var(--border); padding-top: 16px; }
    .session > summary { grid-template-columns: 34px 1fr; }
    .meta { grid-column: 2; flex-direction: row; align-items: center; justify-content: space-between; }
    .body { grid-template-columns: 1fr; padding-left: 18px; }
    .two { grid-template-columns: 1fr; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
  @media print {
    .topbar { display: none; } body { background: #fff; color: #000; } .session { break-inside: avoid; } .body { display: grid !important; }
  }
</style>

<div class="topbar"><div class="in">
  <div class="brand">ISOM 260 <span>· AI for Business · ${cal.semester}</span></div>
  <nav>
    <a href="#calendar">Calendar</a>
    ${PHASES.map(p => `<a href="#${p.key}">${p.name}</a>`).join('')}
    ${LITE ? '' : '<a href="#deliverables">Deliverables</a><button id="btn-expand" type="button" title="Expand or collapse every session (E)">Expand all</button>'}
    <button id="btn-present" type="button" title="Larger type for projection (P)">Presenter</button>
  </nav>
</div></div>

<div class="wrap">
<header class="hero">
  <div>
    <div class="eyebrow">Suffolk University · Sawyer Business School</div>
    <h1 style="margin-top:8px">From <em>first prompt</em> to a shipped agent, in thirteen sessions.</h1>
    <p class="lede">${LITE ? 'Students build a working AI agent over the semester: it calls tools, reads documents, asks a human before it acts, and is tested before it ships. This page is the arc of the course, one session at a time.' : 'Every student leaves with a working AI agent they built — one that reads documents, calls real tools, asks a human before it acts, and comes with tests proving it works. This page is the semester, one session at a time.'}</p>
  </div>
  <div class="facts">
    <div><span class="eyebrow">Meets</span><b>Mon &amp; Wed · ${cal.meetingTime}</b></div>
    <div><span class="eyebrow">Room</span><b>${cal.room}</b></div>
    <div><span class="eyebrow">Sessions</span><b>13 · <span id="meeting-count"></span> meetings</b></div>
    <div><span class="eyebrow">Today</span><b id="today-fact" class="mono"></b></div>
    <div><span class="eyebrow">Instructor</span><b>Prof. Hasan Arslan</b></div>
    ${LITE ? '<div><span class="eyebrow">Format</span><b>Hands-on, laptops open</b></div>' : '<div><span class="eyebrow">Canvas</span><b><a href="' + cal.canvasCourse + '">Course 17673</a></b></div>'}
  </div>
</header>

<section id="calendar">
  <div class="sec-head"><h2>The semester at a glance</h2><div class="sub">One cell per class meeting.${LITE ? '' : ' Click a cell to jump to its session.'}</div></div>
  <div class="strip-wrap"><div class="strip" id="strip"></div></div>
  <div class="legend">
    ${PHASES.map(p => `<span><i class="sw ph-${p.key}"></i>${p.name}</span>`).join('')}
    <span><i class="sw today"></i>Today</span><span><i class="sw key"></i>Key date</span><span><i class="sw hol"></i>No class</span>
  </div>
</section>

<div id="phases"></div>

${LITE ? `<section id="milestones">
  <div class="sec-head"><h2>Milestones</h2></div>
  <div class="keydates" id="keydates" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"></div>
</section>` : `<section id="deliverables">
  <div class="sec-head"><h2>Deliverables &amp; key dates</h2><div class="sub">One homework per week, two projects, no two due in the same week.</div></div>
  <div class="two">
    <div>
      <table>
        <thead><tr><th>Item</th><th>Title</th><th>Due</th><th style="text-align:right">Pts</th></tr></thead>
        <tbody id="deliv"></tbody>
      </table>
      <div class="eyebrow" style="margin-top:22px">Grading</div>
      <div class="grading" id="grading"></div>
      <div class="glegend" id="glegend"></div>
    </div>
    <div>
      <div class="eyebrow" style="margin-bottom:10px">Key dates</div>
      <div class="keydates" id="keydates"></div>
    </div>
  </div>
</section>`}

<footer>
  <span>${LITE ? 'ISOM 260 · AI for Business · ' + cal.semester : "Built from the course repository's session files and calendar.json · generated " + data.generated}</span>
  <span>${LITE ? 'Press <span class="mono">P</span> for presenter mode' : 'Keys: <span class="mono">E</span> expand all · <span class="mono">P</span> presenter · <span class="mono">↑ ↓</span> step sessions'}</span>
</footer>
</div>

<script id="data" type="application/json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>
(function () {
  const D = JSON.parse(document.getElementById('data').textContent);
  const cal = D.cal, S = D.sessions, PH = D.phases;
  const grading = [
    { component: 'Participation & in-class activities', weight: 15, c: 'var(--cyan)' },
    { component: 'Weekly homework', weight: 25, c: 'var(--purple)' },
    { component: 'Midterm project', weight: 20, c: 'color-mix(in srgb, var(--purple) 55%, var(--magenta))' },
    { component: 'Final project & presentation', weight: 30, c: 'var(--magenta)' },
    { component: 'Peer evaluation', weight: 10, c: 'var(--orange)' },
  ];

  // Dates (all in course timezone; compare by calendar day)
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: cal.timezone }); // YYYY-MM-DD
  const parse = s => new Date(s.slice(0, 10) + 'T12:00:00');
  const fmt = (s, opt) => parse(s).toLocaleDateString('en-US', Object.assign({ month: 'short', day: 'numeric' }, opt || {}));
  const dow = s => parse(s).toLocaleDateString('en-US', { weekday: 'short' });
  const fmtDue = s => fmt(s, { weekday: 'short' }) + (s.length > 10 ? ' · ' + parse(s.slice(0, 10) + 'T' + s.slice(11) + ':00').toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '');
  const isPast = s => s.slice(0, 10) < todayStr;
  const isToday = s => s.slice(0, 10) === todayStr;

  const phaseOf = n => PH.find(p => p.sessions.includes(n));
  const status = s => {
    const past = s.meetings.filter(isPast).length, today = s.meetings.some(isToday);
    if (s.meetings.length && past === s.meetings.length) return { k: 'taught', label: 'Taught' };
    if (past > 0 || today) return { k: 'now', label: 'In progress' };
    return s.rebuilt ? { k: 'ready', label: 'Ready' } : { k: 'planned', label: 'Fall rebuild pending' };
  };

  document.getElementById('today-fact').textContent = fmt(todayStr, { weekday: 'short', year: 'numeric' });
  document.getElementById('meeting-count').textContent = S.reduce((a, s) => a + s.meetings.length, 0);

  // ---- Calendar strip: weeks × (Mon, Wed)
  const allDates = S.flatMap(s => s.meetings).concat(cal.holidays.map(h => h.date)).sort();
  const first = parse(allDates[0]); const mondayOf = d => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const start = mondayOf(first); const last = parse(allDates[allDates.length - 1]);
  const weeks = Math.floor((mondayOf(last) - start) / 864e5 / 7) + 1;
  const strip = document.getElementById('strip'); strip.style.setProperty('--weeks', weeks);
  const iso = d => d.toLocaleDateString('en-CA');
  const meetingMap = {}; S.forEach(s => s.meetings.forEach(m => meetingMap[m] = s));
  const holMap = {}; cal.holidays.forEach(h => holMap[h.date] = h.label);
  const keyMap = {}; cal.keyDates.forEach(k => keyMap[k.date] = k.what);
  const row = (label, offset) => {
    const l = document.createElement('div'); l.className = 'lbl'; l.textContent = label; strip.appendChild(l);
    for (let w = 0; w < weeks; w++) {
      const d = new Date(start); d.setDate(d.getDate() + w * 7 + offset); const k = iso(d);
      const c = document.createElement('div'); c.className = 'cell';
      const s = meetingMap[k];
      if (s) { c.classList.add('s', 'ph-' + phaseOf(s.n).key); c.textContent = s.n; c.title = 'Session ' + s.n + ' · ' + s.title + ' · ' + fmt(k, { weekday: 'short' }); c.tabIndex = 0; c.setAttribute('role', 'link');
        const go = () => { const el = document.getElementById('s' + s.n); el.open = true; el.classList.add('open'); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        c.addEventListener('click', go); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); }
      else if (holMap[k]) { c.classList.add('holiday'); c.textContent = holMap[k]; c.title = holMap[k]; }
      else { c.textContent = ''; c.title = fmt(k, { weekday: 'short' }); }
      if (isPast(k)) c.classList.add('past');
      if (isToday(k)) c.classList.add('today');
      if (keyMap[k]) { c.classList.add('key'); c.title += ' · ' + keyMap[k]; }
      strip.appendChild(c);
    }
  };
  const hdr = document.createElement('div'); hdr.className = 'lbl'; strip.appendChild(hdr);
  for (let w = 0; w < weeks; w++) { const d = new Date(start); d.setDate(d.getDate() + w * 7); const h = document.createElement('div'); h.className = 'wk'; h.textContent = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); strip.appendChild(h); }
  row('Mon', 0); row('Wed', 2);

  // ---- Phases + sessions
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const phasesEl = document.getElementById('phases');
  PH.forEach(p => {
    const ss = p.sessions.map(n => S.find(s => s.n === n)).filter(Boolean);
    const ds = ss.flatMap(s => s.meetings).sort();
    const sec = document.createElement('section'); sec.className = 'phase'; sec.id = p.key;
    sec.innerHTML = '<div class="phase-head"><i class="bar ph-' + p.key + '"></i><h2>' + esc(p.name) + ' <span style="color:var(--muted);font-weight:400">· Sessions ' + ss[0].n + (ss.length > 1 ? '–' + ss[ss.length - 1].n : '') + '</span></h2>'
      + '<p class="thesis">' + esc(p.thesis) + '</p><div class="range mono">' + fmt(ds[0], { weekday: 'short' }) + ' → ' + fmt(ds[ds.length - 1], { weekday: 'short' }) + '</div></div>';
    ss.forEach(s => {
      const st = status(s);
      if (D.lite) {
        const row = document.createElement('div'); row.className = 'session lite'; row.id = 's' + s.n;
        row.innerHTML = '<div class="row"><div class="num">' + String(s.n).padStart(2, '0') + '</div><div><div class="ttl">' + esc(s.title) + '</div><div class="sub">' + esc(s.subtitle) + '</div></div>'
          + '<div class="meta"><span class="dates">' + esc(s.meetings.map(m => dow(m).slice(0, 3) + ' ' + fmt(m)).join(' · ')) + '</span></div></div>';
        if (s.meetings.every(isPast)) row.classList.add('past');
        sec.appendChild(row); return;
      }
      const det = document.createElement('details'); det.className = 'session'; det.id = 's' + s.n;
      if (st.k === 'now') { det.open = true; det.classList.add('open'); }
      const datesTxt = s.meetings.map(m => dow(m).slice(0, 3) + ' ' + fmt(m)).join(' · ');
      const li = arr => arr.map(x => '<li>' + x + '</li>').join('');
      det.innerHTML = '<summary><div class="num">' + String(s.n).padStart(2, '0') + '</div><div><div class="ttl">' + esc(s.title) + '</div><div class="sub">' + esc(s.subtitle) + '</div></div>'
        + '<div class="meta"><span class="pill ' + st.k + '">' + st.label + '</span><span class="dates">' + esc(datesTxt) + '<span class="chev">▾</span></span></div></summary>'
        + '<div class="body">'
        + '<div class="full"><div class="mtgs">' + s.meetings.map(m => '<span class="mtg' + (isPast(m) ? ' past' : '') + (isToday(m) ? '' : '') + '">' + dow(m) + ' ' + fmt(m) + (isToday(m) ? ' · today' : '') + '</span>').join('') + '<span class="mtg" style="color:var(--muted)">' + esc(s.duration) + '</span></div></div>'
        + (s.rebuilt ? '' : '<div class="full note">Content is the Spring template; the Fall 2026 rebuild for this session has not been written yet.</div>')
        + '<div><h4>Students will be able to</h4><ul>' + li(s.objectives.map(o => esc(o.title))) + '</ul></div>'
        + '<div><h4>In class</h4><ul>' + li((s.activities.length ? s.activities : s.agenda).map(esc)) + '</ul></div>'
        + (s.takeaways.length ? '<div class="full"><h4>Takeaways</h4><ul class="take">' + li(s.takeaways) + '</ul></div>' : '')
        + (s.homework.length ? '<div class="full"><h4>Homework &amp; logistics</h4><ul class="hw">' + li(s.homework.map(h => '<b>' + esc(h.label.replace(/:+$/, '')) + '</b> — ' + esc(h.text))) + '</ul></div>' : '')
        + '<div class="full tags">' + s.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>'
        + '</div>';
      det.addEventListener('toggle', () => det.classList.toggle('open', det.open));
      sec.appendChild(det);
    });
    phasesEl.appendChild(sec);
  });

  // ---- Deliverables
  if (D.lite) {
    document.getElementById('keydates').innerHTML = cal.deliverables.map(d => '<div class="kd"><div class="d">' + fmt(d.due) + '</div><div><b>' + esc(d.label) + '</b><p>' + esc(d.id === 'midterm' ? 'Assigned ' + fmt(d.assigned) + ' · due ' + fmt(d.due, { weekday: 'short' }) : 'Live demos ' + fmt(cal.keyDates[1] ? cal.keyDates[1].date : d.due) + ' and ' + fmt(d.due, { weekday: 'short' })) + '</p></div></div>').join('');
  } else {
  const dl = document.getElementById('deliv');
  const active = cal.deliverables.filter(d => d.status !== 'retired').sort((a, b) => (a.due || '').localeCompare(b.due || ''));
  const retired = cal.deliverables.filter(d => d.status === 'retired');
  const tr = d => { const past = d.due && isPast(d.due); return '<tr class="' + (past ? 'due-past' : '') + '"><td><b>' + esc(d.label) + '</b></td><td>' + (d.canvas ? '<a href="' + esc(d.canvas) + '">' + esc(d.title) + '</a>' : esc(d.title)) + '<span style="color:var(--muted);font-size:12px"> · S' + d.session + '</span></td><td class="mono">' + (d.due ? esc(fmtDue(d.due)) : '') + '</td><td class="pts">' + (d.points || '') + '</td></tr>'; };
  dl.innerHTML = active.map(tr).join('') + retired.map(d => '<tr class="retired"><td><b>' + esc(d.label) + '</b></td><td colspan="3">' + esc(d.title) + ' — ' + esc(d.note) + '</td></tr>').join('');
  const g = document.getElementById('grading'), gl = document.getElementById('glegend');
  g.innerHTML = grading.map(x => '<span style="width:' + x.weight + '%;background:' + x.c + '" title="' + esc(x.component) + ' · ' + x.weight + '%"></span>').join('');
  gl.innerHTML = grading.map(x => '<div><i style="background:' + x.c + '"></i>' + esc(x.component) + ' <span class="mono">' + x.weight + '%</span></div>').join('');
  document.getElementById('keydates').innerHTML = cal.keyDates.map(k => '<div class="kd"><div class="d">' + fmt(k.date) + '</div><div><b>' + esc(k.what) + '</b><p>' + esc(k.note) + '</p></div></div>').join('');
  }

  // ---- Controls
  const all = () => Array.from(document.querySelectorAll('details.session'));
  const btnE = document.getElementById('btn-expand');
  const setAll = open => { all().forEach(d => { d.open = open; d.classList.toggle('open', open); }); btnE.textContent = open ? 'Collapse all' : 'Expand all'; btnE.classList.toggle('on', open); };
  if (btnE) btnE.addEventListener('click', () => setAll(!all().every(d => d.open)));
  const btnP = document.getElementById('btn-present');
  const setPresent = on => { document.documentElement.classList.toggle('present', on); btnP.classList.toggle('on', on); try { localStorage.setItem('isom260-present', on ? '1' : '0'); } catch (e) {} };
  btnP.addEventListener('click', () => setPresent(!document.documentElement.classList.contains('present')));
  try { if (localStorage.getItem('isom260-present') === '1') setPresent(true); } catch (e) {}
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea')) return;
    if ((e.key === 'e' || e.key === 'E') && btnE) { e.preventDefault(); btnE.click(); }
    if (e.key === 'p' || e.key === 'P') { e.preventDefault(); btnP.click(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !D.lite) {
      const list = all(); const openIdx = list.findIndex(d => d.open);
      let i = openIdx < 0 ? 0 : openIdx + (e.key === 'ArrowDown' ? 1 : -1); i = Math.max(0, Math.min(list.length - 1, i));
      if (i === openIdx) return; e.preventDefault();
      list.forEach((d, j) => { d.open = j === i; d.classList.toggle('open', j === i); });
      list[i].scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
})();
</script>
`;

const out = resolve(root, LITE ? 'public/course-overview-lite.html' : 'public/course-overview.html');
writeFileSync(out, html);
console.log('wrote', out, (html.length / 1024).toFixed(1) + ' KB');
