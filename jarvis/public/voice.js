import { speakable } from "./format.js";

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
const player = new Audio();
let recognition = null;
let turn = 0; // bumped by stopSpeaking so a late download never starts playing

/** Phones only allow sound that follows a tap, so this runs inside the tap itself. */
export function unlockAudio() {
  player.src = SILENCE;
  player.play().catch(() => {});
  window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
}

/** Resolves with what was heard ("" if nothing). Rejects with a readable message. */
export function listen(lang, onPartial) {
  return new Promise((resolve, reject) => {
    recognition = new Recognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    let heard = "", problem = "";
    recognition.onresult = (e) => {
      heard = [...e.results].map((r) => r[0].transcript).join(" ").trim();
      onPartial(heard);
    };
    recognition.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        problem = "The microphone is blocked. Allow it for this site in your browser settings, or use the mic on your keyboard.";
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        problem = "Voice input isn't working right now. Use the mic on your keyboard, or type.";
      }
    };
    recognition.onend = () => {
      recognition = null;
      problem ? reject(new Error(problem)) : resolve(heard);
    };
    recognition.start();
  });
}
export const stopListening = () => recognition?.stop();

export function stopSpeaking() {
  turn++;
  player.pause();
  window.speechSynthesis?.cancel();
}

export async function speak(markdown, { lang, cloud, onStart, onEnd }) {
  const text = speakable(markdown);
  if (!text) return;
  stopSpeaking();
  const mine = turn;
  const ended = () => { if (mine === turn) onEnd(); };
  if (cloud) {
    try {
      const res = await fetch("/api/speak", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error("voice unavailable");
      const blob = await res.blob();
      if (mine !== turn) return;
      const url = URL.createObjectURL(blob);
      player.src = url;
      player.onended = () => { URL.revokeObjectURL(url); ended(); };
      await player.play();
      onStart();
      return;
    } catch {
      if (mine !== turn) return; // stopped on purpose; otherwise use the device voice
    }
  }
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const wanted = lang.slice(0, 2) === "fi" ? /^(fil|tl)/i : /^en/i;
  const voice = speechSynthesis.getVoices().find((v) => wanted.test(v.lang));
  if (voice) u.voice = voice;
  u.onstart = () => { if (mine === turn) onStart(); };
  u.onend = u.onerror = ended;
  speechSynthesis.speak(u);
}
