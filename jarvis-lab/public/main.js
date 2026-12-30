import { UI, CALLS, MIX, NEXUS } from "./content.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/* Saved only in this browser. The app still works when storage is blocked. */
function load() {
  try { return JSON.parse(localStorage.getItem("jarvis-lab")) ?? {}; } catch { return {}; }
}
const saved = { lang: "en", sound: true, next: 0, missions: [], ...load() };
function save() {
  try { localStorage.setItem("jarvis-lab", JSON.stringify(saved)); } catch { /* private mode */ }
}
const t = (pair) => pair[saved.lang === "ar" ? 1 : 0];

/* Sound: the device's own voice, plus a two-note ring made here. */
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  if (!saved.sound) return;
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(saved.lang));
  if (voices.length && !voice) return; // no voice for this language: the words are on screen anyway
  const u = new SpeechSynthesisUtterance(text);
  u.lang = saved.lang === "ar" ? "ar" : "en-US";
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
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
function startCall() {
  const call = CALLS[saved.next % CALLS.length];
  $("phone").className = "ringing";
  $("phone").showModal();
  ring();
  screen(t(UI.ringing), t(UI.machine), [[t(UI.answer), () => {
    stopRing();
    $("phone").className = "";
    screen(t(call.ask), "", call.options.map(([label, answer]) => [t(label), () => {
      screen(t(answer), t(call.mission), [[t(UI.accept), () => {
        saved.missions = [{ id: call.id, done: false }, ...saved.missions.filter((m) => m.id !== call.id)];
        saved.next = (saved.next + 1) % CALLS.length;
        save();
        drawMissions();
        $("phone").close();
        $("missions").scrollIntoView({ block: "center" });
      }, true]], t(UI.hangUp));
      speak(`${t(answer)} ${t(call.mission)}`);
    }]), t(UI.hangUp));
    speak(t(call.ask));
  }, true]], t(UI.notNow));
}
$("call").onclick = startCall;
$("hang-up").onclick = () => $("phone").close();
$("phone").onclose = () => { stopRing(); window.speechSynthesis?.cancel(); };

/* The page */
function drawMissions() {
  const rows = saved.missions.flatMap((m) => {
    const call = CALLS.find((c) => c.id === m.id);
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
  drawMissions();
  drawMix();
}
$("lang").onclick = () => { saved.lang = saved.lang === "ar" ? "en" : "ar"; save(); draw(); };
$("sound").onclick = () => { saved.sound = !saved.sound; save(); draw(); };
$("clear").onclick = () => { saved.missions = []; saved.next = 0; save(); drawMissions(); $("cleared").textContent = t(UI.cleared); };
window.speechSynthesis?.getVoices(); // asks the browser to load its voices early
draw();
