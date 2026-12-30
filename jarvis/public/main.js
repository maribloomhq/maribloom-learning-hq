import { render } from "./format.js";
import * as voice from "./voice.js";

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let mode = "ready"; // ready | listening | working | speaking

const MIC_LABEL = { ready: "Talk to Jarvis", listening: "Finish talking", working: "Jarvis is working", speaking: "Stop speaking" };
const MODE_STATUS = { ready: "", listening: "Listening. Tap the ring when you're done.", working: "Thinking", speaking: "Speaking. Tap the ring to stop." };

function setMode(next, note = MODE_STATUS[next], bad = false) {
  mode = next;
  $("mic").dataset.state = next;
  $("mic").setAttribute("aria-label", MIC_LABEL[next]);
  $("mic").disabled = next === "working";
  $("send").disabled = $("new-chat").disabled = next === "working";
  $("status").textContent = note;
  $("status").classList.toggle("bad", bad);
}

async function api(path, method = "GET", body) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": body instanceof Blob ? body.type : "application/json" } : {},
    body: body instanceof Blob ? body : body && JSON.stringify(body),
  });
  if (res.status === 401 && path !== "/api/login") location.reload();
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "The server didn't answer properly. Try again.");
  return res;
}
const problem = (err) => (err instanceof TypeError ? "No connection. Check your internet and try again." : err.message);

/* Conversation */
function addMessage(role, text) {
  $("empty").hidden = true;
  const el = document.createElement("div");
  el.className = `message ${role}`;
  role === "user" ? (el.textContent = text) : render(el, text);
  $("messages").append(el);
  $("log").scrollTop = $("log").scrollHeight;
  return el;
}

function showMessages(messages) {
  $("messages").replaceChildren();
  $("empty").hidden = messages.length > 0;
  for (const m of messages) addMessage(m.role, m.text);
}

async function ask(text, spoken = false) {
  text = text.trim();
  if (!text || mode === "working") return;
  voice.stopSpeaking();
  $("text").value = "";
  fitText();
  const mine = addMessage("user", text);
  setMode("working");

  let el, answer = "", finished = false, accepted = false;
  try {
    const res = await api("/api/chat", "POST", {
      text, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    accepted = true;
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const parts = buffer.split("\n\n");
      buffer = parts.pop();
      for (const part of parts) {
        if (!part.startsWith("data: ")) continue;
        const event = JSON.parse(part.slice(6));
        if (event.type === "status") $("status").textContent = event.text;
        else if (event.type === "done") finished = true;
        else if (event.type === "error") { finished = true; throw new Error(event.text); }
        else if (event.type === "text") {
          answer += event.text;
          const log = $("log");
          const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
          el ??= addMessage("jarvis", "");
          render(el, answer);
          if (atEnd) log.scrollTop = log.scrollHeight;
        }
      }
    }
    if (!finished) throw new TypeError("connection dropped");
  } catch (err) {
    if (accepted && !finished) return recover();
    el?.remove();
    mine.remove();
    $("empty").hidden = $("messages").childElementCount > 0;
    if (!$("text").value) $("text").value = text; // give the words back so nothing is lost
    fitText();
    return setMode("ready", problem(err), true);
  }

  setMode("ready");
  refreshPanel().catch(() => {});
  if (spoken && $("speak").checked) {
    voice.speak(answer, {
      lang: $("lang").value,
      onStart: () => mode === "ready" && setMode("speaking"),
      onEnd: () => mode === "speaking" && setMode("ready"),
    });
  }
}

/** The phone locked or lost signal mid-reply. The server finishes anyway, so go and get the result. */
async function recover() {
  setMode("working", "Connection dropped. Getting the reply.");
  for (let i = 0; i < 60; i++) {
    try {
      const state = await (await api("/api/state")).json();
      if (!state.busy) {
        showMessages(state.messages);
        showPanel(state);
        return setMode("ready");
      }
    } catch { /* still offline, keep trying */ }
    await wait(3000);
  }
  setMode("ready", "Couldn't reach Jarvis. Reload the page when you're back online.", true);
}

/* Tasks and memory */
function row(kind, item) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.textContent = item.title ?? item.text;
  if (kind === "tasks") {
    const label = document.createElement("label");
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: item.done });
    box.onchange = () => change(() => api(`/api/tasks/${item.id}`, "PATCH", { done: box.checked }));
    text.classList.toggle("done", item.done);
    if (item.due) {
      const due = document.createElement("small");
      due.textContent = "Due " + new Date(`${item.due}T00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
      text.append(due);
    }
    label.append(box, text);
    li.append(label);
  } else li.append(text);
  const del = Object.assign(document.createElement("button"), { type: "button", textContent: "Delete" });
  del.setAttribute("aria-label", `Delete ${item.title ?? item.text}`);
  del.onclick = () => change(() => api(`/api/${kind}/${item.id}`, "DELETE"));
  li.append(del);
  return li;
}

function showPanel(state) {
  const none = { tasks: "No tasks. Say \u201cadd a task\u201d and it shows up here.", memories: "Nothing yet. Say \u201cremember that\u2026\u201d to save something." };
  for (const kind of ["tasks", "memories"]) {
    const items = kind === "tasks" ? [...state.tasks].sort((a, b) => a.done - b.done) : state.memories;
    const empty = Object.assign(document.createElement("li"), { className: "none", textContent: none[kind] });
    $(kind).replaceChildren(...(items.length ? items.map((i) => row(kind, i)) : [empty]));
  }
}
async function refreshPanel() { showPanel(await (await api("/api/state")).json()); }
async function change(action) {
  try { await action(); } catch (err) { alert(problem(err)); }
  refreshPanel().catch(() => {});
}
function togglePanel(open) {
  $("panel").classList.toggle("open", open);
  (open ? $("close-panel") : $("open-panel")).focus();
}

/* Controls */
function fitText() {
  $("text").style.height = "auto";
  $("text").style.height = `${$("text").scrollHeight + 2}px`;
}
$("text").oninput = fitText;
$("text").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("composer").requestSubmit(); }
};
$("composer").onsubmit = (e) => {
  e.preventDefault();
  if (mode === "listening") return voice.stopListening();
  if (mode === "speaking") { voice.stopSpeaking(); setMode("ready"); }
  ask($("text").value);
};
$("mic").onclick = async () => {
  if (mode === "listening") return voice.stopListening();
  if (mode === "speaking") { voice.stopSpeaking(); return setMode("ready"); }
  if (!voice.canListen) {
    $("text").focus();
    return setMode("ready", "This browser can't record. Open Jarvis in Chrome or Safari, or type instead.");
  }
  voice.stopSpeaking();
  voice.unlockSpeech();
  setMode("working", "Turning on the microphone");
  try {
    const audio = await voice.listen(() => setMode("listening"));
    setMode("working", "Writing down what you said");
    const { text } = await (await api(`/api/transcribe?lang=${$("lang").value}`, "POST", audio)).json();
    setMode("ready", text ? "" : "Didn't hear anything. Tap the ring to try again.");
    if (text) ask(text, true);
  } catch (err) {
    setMode("ready", problem(err), true);
  }
};
$("new-chat").onclick = async () => {
  if (!$("messages").childElementCount || !confirm("Clear this chat? Your tasks and memories stay.")) return;
  try {
    await api("/api/messages", "DELETE");
    voice.stopSpeaking();
    showMessages([]);
    setMode("ready");
  } catch (err) { setMode("ready", problem(err), true); }
};
$("open-panel").onclick = () => togglePanel(true);
$("close-panel").onclick = () => togglePanel(false);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("panel").classList.contains("open")) togglePanel(false); });
$("logout").onclick = () => change(async () => { await api("/api/logout", "POST"); location.reload(); });
$("login").onsubmit = async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  try {
    await api("/api/login", "POST", { password: $("password").value });
    location.reload();
  } catch (err) { $("login-error").textContent = problem(err); }
};

$("speak").checked = localStorage.speak !== "off";
$("speak").onchange = () => { localStorage.speak = $("speak").checked ? "on" : "off"; };
$("lang").value = localStorage.lang ?? (/^(fil|tl)/i.test(navigator.language) ? "fil-PH" : "en-US");
$("lang").onchange = () => { localStorage.lang = $("lang").value; };

const hour = new Date().getHours();
$("greeting").textContent = hour < 5 ? "Still up?" : hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";
for (const s of ["What's on my list today?", "Remember that I prefer short answers", "What's in the news in the Philippines?"]) {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: s });
  b.onclick = () => ask(s);
  $("starters").append(b);
}

async function start() {
  const status = await (await api("/api/status")).json();
  if (status.missing.length || !status.signedIn) {
    $("gate").hidden = false;
    $("setup").hidden = !status.missing.length;
    $("login").hidden = status.missing.length > 0;
    $("missing").replaceChildren(...status.missing.map((name) => Object.assign(document.createElement("li"), { textContent: name })));
    return;
  }
  $("save-warning").hidden = status.savesData;
  $("app").hidden = false;
  const state = await (await api("/api/state")).json();
  showMessages(state.messages);
  showPanel(state);
  state.busy ? recover() : setMode("ready");
}
start().catch(() => {
  $("gate").hidden = false;
  $("gate").append(Object.assign(document.createElement("p"), { className: "error", textContent: "Can't reach Jarvis. Check your internet, then reload." }));
});
