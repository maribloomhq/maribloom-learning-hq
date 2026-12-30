import { speakable } from "./format.js";

export const canListen = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
const MAX_MS = 2 * 60 * 1000;
let recorder = null;

/** Phones only allow speech that follows a tap, so this runs inside the tap itself. */
export function unlockSpeech() {
  window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
}

/** Records until stopListening() or two minutes. Resolves with the audio. */
export async function listen(onStart) {
  let mic;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    throw new Error(err.name === "NotFoundError"
      ? "No microphone found. Type instead."
      : "The microphone is blocked. Allow it for this site in your browser settings, or type instead.");
  }
  return new Promise((resolve, reject) => {
    const type = ["audio/webm", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    const chunks = [];
    recorder = new MediaRecorder(mic, type ? { mimeType: type } : {});
    const mine = recorder;
    const timer = setTimeout(stopListening, MAX_MS);
    const finish = () => {
      clearTimeout(timer);
      mic.getTracks().forEach((t) => t.stop());
      recorder = null;
    };
    mine.ondataavailable = (e) => chunks.push(e.data);
    mine.onstop = () => { finish(); resolve(new Blob(chunks, { type: mine.mimeType || type || "audio/webm" })); };
    mine.onerror = () => { finish(); reject(new Error("Recording stopped working. Try again, or type instead.")); };
    mine.start();
    onStart();
  });
}
export const stopListening = () => { if (recorder?.state === "recording") recorder.stop(); };

export const stopSpeaking = () => window.speechSynthesis?.cancel();

export function speak(markdown, { lang, onStart, onEnd }) {
  const text = speakable(markdown);
  if (!text || !window.speechSynthesis) return;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const wanted = lang === "fil-PH" ? /^(fil|tl)/i : /^en/i;
  const voice = speechSynthesis.getVoices().find((v) => wanted.test(v.lang));
  if (voice) u.voice = voice;
  u.onstart = onStart;
  u.onend = u.onerror = onEnd;
  speechSynthesis.speak(u);
}
