import { UI, LINES, SCHOOL_DAYS, EVENING, BEDTIME, ROUTINE, GOALS, PLANS, CALLS, SMALL, PROJECTS, MIX } from "./content.js";
import { orb } from "./orb.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/* Saved only in this browser. The app still works when storage is blocked. */
function load() {
  try { return JSON.parse(localStorage.getItem("jarvis-lab")) ?? {}; } catch { return {}; }
}
const saved = { lang: "en", sound: true, next: 0, missions: [], steps: {}, day: {}, ...load() };
function save() {
  try { localStorage.setItem("jarvis-lab", JSON.stringify(saved)); } catch { /* private mode */ }
}
const t = (pair) => pair[saved.lang === "ar" ? 1 : 0];

/* Sound: the device's own voice, plus a two-note ring made here. */
// A calm British voice in English when the device has one. Only voices stored on the device are used, so nothing goes online.
const BUTLER = /\b(daniel|ryan|george|arthur|oliver|thomas|male)\b/i;
function pickVoice(voices) {
  const fits = voices.filter((v) => v.localService && v.lang.toLowerCase().startsWith(saved.lang));
  const british = fits.filter((v) => /^en[-_]gb/i.test(v.lang));
  return british.find((v) => BUTLER.test(v.name)) ?? british[0] ?? fits.find((v) => BUTLER.test(v.name)) ?? fits[0];
}
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  if (!saved.sound) return;
  const voices = speechSynthesis.getVoices();
  const voice = pickVoice(voices);
  if (voices.length && !voice) return; // no voice for this language: the words are on screen anyway
  const u = new SpeechSynthesisUtterance(text);
  u.lang = saved.lang === "ar" ? "ar" : "en-GB";
  u.pitch = 0.85;
  u.rate = 0.95;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
/* One of Jarvis's special lines: spoken, and shown for a few seconds. */
let lineTimer;
function say(line) {
  $("line").textContent = t(line);
  $("line").classList.add("show");
  clearTimeout(lineTimer);
  lineTimer = setTimeout(() => $("line").classList.remove("show"), 5000);
  speak(t(line));
}
let audio, ringTimer;
function ring() {
  stopRing();
  if (!saved.sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
  const beep = () => [660, 880].forEach((hz, i) => {
    const at = audio.currentTime + i * 0.22, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.12, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    o.connect(g).connect(audio.destination);
    o.start(at);
    o.stop(at + 0.2);
  });
  ringTimer = setInterval(beep, 4000); // Jarvis speaks first, then the ring starts
}
const stopRing = () => clearInterval(ringTimer);

/* The call */
function screen(title, note, choices, endLabel) {
  $("phone-title").textContent = title;
  $("phone-note").textContent = note;
  $("choices").replaceChildren(...choices.map(([label, act, main]) => el("button", { type: "button", textContent: label, onclick: act, className: main ? "go" : "" })));
  $("hang-up").textContent = endLabel;
  $("phone-title").focus();
}
function takeMission(id) {
  saved.missions = [{ id, done: false }, ...saved.missions.filter((m) => m.id !== id)];
  save();
  drawMissions();
  goodbye = LINES.mission;
  $("phone").close();
  $("missions").scrollIntoView({ block: "center" });
}
function openPhone(onAnswer) {
  $("phone").className = "ringing";
  $("phone").showModal();
  ring();
  const h = new Date().getHours();
  const hello = `${t(h < 4 || h >= BEDTIME ? UI.hello : h < 12 ? UI.morningTitle : h < 18 ? UI.goodAfternoon : UI.goodEvening)} ${t(UI.ringing)}`;
  speak(hello);
  screen(hello, t(UI.machine), [[t(UI.answer), () => {
    stopRing();
    $("phone").className = "";
    onAnswer();
  }, true]], t(UI.notNow));
}
function startCall() {
  openPhone(() => {
    const h = new Date().getHours();
    if (h >= BEDTIME || h < 4) bedtimeCall();
    else if (h >= EVENING) eveningCall();
    else if (day().goal && !day().done) followUp();
    else missionCall();
  });
}
function missionCall() {
  const call = CALLS[saved.next % CALLS.length];
  screen(t(call.ask), "", call.options.map(([label, answer]) => [t(label), () => {
    screen(t(answer), t(call.mission), [[t(UI.accept), () => {
      saved.next = (saved.next + 1) % CALLS.length;
      takeMission(call.id);
    }, true]], t(UI.hangUp));
    speak(`${t(answer)} ${t(call.mission)}`);
  }]), t(UI.hangUp));
  speak(t(call.ask));
}

/* The day: a goal and a plan chosen in the morning, followed up on every later call. */
const date = () => new Date().toLocaleDateString("en-CA");
const day = () => (saved.day.date === date() ? saved.day : (saved.day = { date: date(), ticks: {} }));
const isMorning = () => { const h = new Date().getHours(); return h >= 4 && h < 12 && !day().plan; };
const named = (list, id) => list.find((x) => x.id === id);
const finishWith = (line) => () => { goodbye = line; $("phone").close(); };

function morningCall() {
  openPhone(() => {
    const hello = t(LINES.morning);
    const school = SCHOOL_DAYS.includes(new Date().getDay());
    const guess = t(school ? UI.guessSchool : UI.guessHoliday);
    screen(guess, hello, (school ? ["school", "holiday"] : ["holiday", "school"]).map((type, i) => [t(UI[type]), () => askGoal(type), i === 0]), t(UI.hangUp));
    speak(`${hello} ${guess}`);
  });
}
function askGoal(type) {
  day().type = type;
  save();
  drawToday();
  screen(t(UI.askGoal), "", GOALS.map((g) => [t(g.name), () => askPlan(g.id, false)]), t(UI.hangUp));
  speak(t(UI.askGoal));
}
function askPlan(goal, refused) {
  const plans = PLANS.filter((p) => !(refused && p.id === "ipad"));
  const [title, note] = refused ? [t(UI.noIpad), t(UI.noIpadWhy)] : [t(UI.askPlan), ""];
  screen(title, note, plans.map((p) => [t(p.name), () => (p.id === "ipad" ? askPlan(goal, true) : showDay(goal, p.id))]), t(UI.hangUp));
  speak(`${title} ${note}`);
}
function showDay(goal, plan) {
  Object.assign(day(), { goal, plan, done: false });
  save();
  drawHero();
  drawToday();
  const text = `${t(UI.goal)} ${t(named(GOALS, goal).name)}. ${t(UI.plan)} ${t(named(PLANS, plan).name)}.`;
  const small = SMALL[new Date().getDate() % SMALL.length];
  screen(t(UI.yourDay), text, [
    [t(UI.startDay), finishWith(LINES.plan), true],
    [t(UI.challenge), () => {
      screen(t(small.mission), "", [[t(UI.accept), () => takeMission(small.id), true]], t(UI.hangUp));
      speak(t(small.mission));
    }],
  ], t(UI.hangUp));
  speak(`${t(UI.yourDay)} ${text}`);
}
function goalFinished() {
  day().done = true;
  save();
  drawToday();
}
/* How the day went is never saved. */
function eveningCall() {
  const reply = (text) => () => {
    screen(t(text), t(UI.getReady), [[t(UI.goNow), () => $("phone").close(), true]], t(UI.hangUp));
    speak(`${t(text)} ${t(UI.getReady)}`);
  };
  const choices = [[t(UI.great), reply(UI.greatReply)], [t(UI.okay), reply(UI.okayReply)], [t(UI.hard), reply(UI.hardReply)]];
  if (day().goal && !day().done) choices.push([t(UI.goalDone), () => { goalFinished(); finishWith(LINES.goal)(); }]);
  screen(t(UI.evening), "", choices, t(UI.hangUp));
  speak(t(UI.evening));
}
function bedtimeCall() {
  screen(t(UI.bedtime), t(UI.bedtimeNote), [[t(UI.goNow), () => $("phone").close(), true]], t(UI.hangUp));
  speak(`${t(UI.bedtime)} ${t(UI.bedtimeNote)}`);
}
function followUp() {
  const goal = t(named(GOALS, day().goal).name);
  const reply = (text) => () => { screen(t(text), goal, [[t(UI.goNow), () => $("phone").close(), true]], t(UI.hangUp)); speak(t(text)); };
  screen(t(UI.followUp), `${t(UI.goal)} ${goal}`, [
    [t(UI.goalDone), () => { goalFinished(); finishWith(LINES.goal)(); }, true],
    [t(UI.working), reply(UI.keepGoing)],
    [t(UI.notStartedYet), reply(UI.tiny)],
    [t(UI.newMission), missionCall],
  ], t(UI.hangUp));
  speak(`${t(UI.followUp)} ${t(UI.goal)} ${goal}`);
}
$("morning").onclick = morningCall;
$("call").onclick = startCall;
$("hang-up").onclick = () => $("phone").close();
let goodbye = null; // said once the call has closed, because closing stops any speech
$("phone").onclose = () => {
  stopRing();
  window.speechSynthesis?.cancel();
  const line = $("phone").className === "ringing" ? LINES.notNow : goodbye;
  goodbye = null;
  if (line) say(line);
};

/* The page */
function drawHero() {
  const m = isMorning();
  document.body.classList.toggle("morning", m);
  $("title").textContent = t(m ? UI.morningTitle : UI.title);
  $("intro").textContent = t(m ? UI.morningIntro : UI.intro);
}
document.addEventListener("visibilitychange", () => { drawHero(); drawToday(); }); // an app left open overnight starts a new day
function drawToday() {
  const d = day();
  const tick = (label, on, change) => {
    const box = el("input", { type: "checkbox", checked: !!on, onchange: () => change(box.checked) });
    return el("li", {}, el("label", {}, box, el("span", { textContent: label })));
  };
  const row = (label, item) => el("p", {}, el("b", { textContent: `${t(label)} ` }), t(item.name));
  const rows = ROUTINE.filter((r) => !r.only || r.only === d.type).map((r) => tick(t(r.name), d.ticks[r.id], (on) => { day().ticks[r.id] = on; save(); }));
  if (d.goal) rows.push(tick(t(UI.goalDone), d.done, (on) => { if (on) { goalFinished(); say(LINES.goal); } else { day().done = false; save(); } }));
  $("today").replaceChildren(...(d.goal ? [el("p", { textContent: d.type ? t(UI[d.type]) : "" }), row(UI.goal, named(GOALS, d.goal)), row(UI.plan, named(PLANS, d.plan))] : [el("p", { textContent: t(UI.noPlan) })]), el("ul", {}, ...rows));
}
function drawProjects() {
  $("projects").replaceChildren(...PROJECTS.map((p) => {
    const status = el("p", { className: "status" });
    const drawStatus = () => {
      const done = p.steps.filter((_, i) => saved.steps[`${p.id}-${i}`]).length;
      status.textContent = t(done === 0 ? UI.notStarted : done === p.steps.length ? UI.finished : UI.doing);
    };
    const rows = p.steps.map((step, i) => {
      const key = `${p.id}-${i}`;
      const box = el("input", { type: "checkbox", checked: !!saved.steps[key], onchange: () => { saved.steps[key] = box.checked; save(); drawStatus(); if (box.checked) say(p.steps.every((_, j) => saved.steps[`${p.id}-${j}`]) ? LINES.project : LINES.step); } });
      return el("li", {}, el("label", {}, box, el("span", { textContent: t(step) })));
    });
    drawStatus();
    return el("div", {}, el("h3", { textContent: t(p.name) }), status, el("ul", {}, ...rows));
  }));
}
function drawMissions() {
  const rows = saved.missions.flatMap((m) => {
    const call = [...CALLS, ...SMALL].find((c) => c.id === m.id);
    if (!call) return [];
    const box = el("input", { type: "checkbox", checked: m.done, onchange: () => { m.done = box.checked; save(); } });
    return [el("li", {}, el("label", {}, box, el("span", { textContent: t(call.mission) })))];
  });
  $("missions").replaceChildren(...(rows.length ? rows : [el("li", { textContent: t(UI.noMissions) })]));
}
const at = [0, 0, 0];
const mixButtons = [...$("mix").children];
const drawMix = () => mixButtons.forEach((b, i) => { b.textContent = t(MIX[i][at[i]]); });
const turn = (i) => { at[i] = (at[i] + 1 + Math.floor(Math.random() * (MIX[i].length - 1))) % MIX[i].length; };
mixButtons.forEach((b, i) => { b.onclick = () => { turn(i); drawMix(); }; });
$("mix-all").onclick = () => { at.forEach((_, i) => turn(i)); drawMix(); };

function draw() {
  document.documentElement.lang = saved.lang;
  document.documentElement.dir = saved.lang === "ar" ? "rtl" : "ltr";
  for (const n of document.querySelectorAll("[data-t]")) n.textContent = t(UI[n.dataset.t]);
  $("lang").textContent = saved.lang === "ar" ? "English" : "العربية";
  $("lang").lang = saved.lang === "ar" ? "en" : "ar";
  $("sound").textContent = t(saved.sound ? UI.soundOn : UI.soundOff);
  $("parents").replaceChildren(...UI.parents.map((p) => el("li", { textContent: t(p) })));
  $("cleared").textContent = "";
  drawHero();
  drawToday();
  drawProjects();
  drawMissions();
  drawMix();
}
$("lang").onclick = () => { saved.lang = saved.lang === "ar" ? "en" : "ar"; save(); draw(); };
$("sound").onclick = () => { saved.sound = !saved.sound; save(); draw(); };
$("clear").onclick = () => { saved.missions = []; saved.steps = {}; saved.day = {}; saved.next = 0; save(); drawHero(); drawToday(); drawMissions(); drawProjects(); $("cleared").textContent = t(UI.cleared); };
/* The glowing ring, on the page and in the call */
const talking = () => (window.speechSynthesis?.speaking ? 0.7 : 0);
orb($("sky"), $("orb"), { active: () => !$("phone").open && $("top").getBoundingClientRect().bottom > 0, energy: () => 0 });
orb($("phone-sky"), $("phone-orb"), { active: () => $("phone").open, energy: () => ($("phone").className === "ringing" ? 1 : talking()) });

window.speechSynthesis?.getVoices(); // asks the browser to load its voices early
draw();
