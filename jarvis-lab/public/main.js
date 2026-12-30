import { UI, LINES, CALLS, SMALL, PROJECTS, MIX, NEXUS } from "./content.js";
import { orb } from "./orb.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/* Saved only in this browser. The app still works when storage is blocked. */
function load() {
  try { return JSON.parse(localStorage.getItem("jarvis-lab")) ?? {}; } catch { return {}; }
}
const saved = { lang: "en", sound: true, next: 0, missions: [], steps: {}, greeted: "", ...load() };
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
  beep();
  ringTimer = setInterval(beep, 1400);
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
  screen(t(UI.ringing), t(UI.machine), [[t(UI.answer), () => {
    stopRing();
    $("phone").className = "";
    onAnswer();
  }, true]], t(UI.notNow));
}
function startCall() {
  const call = CALLS[saved.next % CALLS.length];
  openPhone(() => {
    screen(t(call.ask), "", call.options.map(([label, answer]) => [t(label), () => {
      screen(t(answer), t(call.mission), [[t(UI.accept), () => {
        saved.next = (saved.next + 1) % CALLS.length;
        takeMission(call.id);
      }, true]], t(UI.hangUp));
      speak(`${t(answer)} ${t(call.mission)}`);
    }]), t(UI.hangUp));
    speak(t(call.ask));
  });
}

/* The morning call: greeting, next project step, then one small challenge. */
const today = () => new Date().toLocaleDateString("en-CA");
const isMorning = () => { const h = new Date().getHours(); return h >= 4 && h < 12 && saved.greeted !== today(); };
function morningCall() {
  openPhone(() => {
    saved.greeted = today();
    save();
    drawHero();
    const project = PROJECTS.find((p) => p.steps.some((_, i) => !saved.steps[`${p.id}-${i}`]));
    const step = project?.steps.find((_, i) => !saved.steps[`${project.id}-${i}`]);
    const plan = `${t(LINES.morning)} ` + (project ? `${t(project.name)}. ${t(UI.nextStep)} ${t(step)}` : t(UI.allDone));
    const small = SMALL[new Date().getDay()];
    screen(t(UI.morningTitle), plan, [[t(UI.challenge), () => {
      screen(t(small.mission), "", [[t(UI.accept), () => takeMission(small.id), true]], t(UI.hangUp));
      speak(t(small.mission));
    }, true]], t(UI.hangUp));
    speak(`${t(UI.morningTitle)} ${plan}`);
  });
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
document.addEventListener("visibilitychange", drawHero); // an app left open overnight still says good morning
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
  $("nexus").replaceChildren(...NEXUS.map(([q, a]) => el("details", {}, el("summary", { textContent: t(q) }), el("p", { textContent: t(a) }))));
  $("parents").replaceChildren(...UI.parents.map((p) => el("li", { textContent: t(p) })));
  $("cleared").textContent = "";
  drawHero();
  drawProjects();
  drawMissions();
  drawMix();
}
$("lang").onclick = () => { saved.lang = saved.lang === "ar" ? "en" : "ar"; save(); draw(); };
$("sound").onclick = () => { saved.sound = !saved.sound; save(); draw(); };
$("clear").onclick = () => { saved.missions = []; saved.steps = {}; saved.next = 0; save(); drawMissions(); drawProjects(); $("cleared").textContent = t(UI.cleared); };
/* The glowing ring, on the page and in the call */
const talking = () => (window.speechSynthesis?.speaking ? 0.7 : 0);
orb($("sky"), $("orb"), { active: () => !$("phone").open && $("top").getBoundingClientRect().bottom > 0, energy: () => 0 });
orb($("phone-sky"), $("phone-orb"), { active: () => $("phone").open, energy: () => ($("phone").className === "ringing" ? 1 : talking()) });

window.speechSynthesis?.getVoices(); // asks the browser to load its voices early
draw();
