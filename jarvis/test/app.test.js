import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import OpenAI from "openai";
import { createApp } from "../app.js";
import { Store } from "../store.js";

// A stand-in for the OpenAI API: the real SDK talks to it over HTTP, so request shape and streaming are exercised.
const requests = [];
let script = [];
const say = (text) => ({ type: "message", id: "msg", role: "assistant", status: "completed", content: [{ type: "output_text", text, annotations: [] }] });
const callTool = (name, args) => ({ type: "function_call", id: "fc", call_id: "call_1", name, arguments: JSON.stringify(args) });
const sse = (output, end = {}) => {
  const ev = output.flatMap((item) => [
    { type: "response.output_item.added", item },
    ...(item.type === "message" ? [{ type: "response.content_part.added" }, { type: "response.output_text.delta", delta: item.content[0].text }] : []),
  ]);
  ev.push({ type: "response.completed", response: { status: "completed", output }, ...end });
  return ev.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
};
const fake = http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  if (req.url === "/audio/transcriptions") {
    requests.push(body);
    return res.writeHead(200, { "content-type": "application/json" }).end('{"text":" kumusta "}');
  }
  requests.push(JSON.parse(body));
  const next = script.shift();
  if (typeof next === "number") return res.writeHead(next, { "content-type": "application/json" }).end('{"type":"error","error":{"type":"x","message":"no"}}');
  res.writeHead(200, { "content-type": "text/event-stream" }).end(next);
});

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-"));
const store = new Store(dir);
let server, base, cookie;
const listen = (s) => new Promise((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${s.address().port}`)));
const call = (p, method = "GET", body, headers = { cookie }) =>
  fetch(base + p, { method, headers: { "content-type": "application/json", ...headers }, body: body && JSON.stringify(body) });

before(async () => {
  const client = new OpenAI({ apiKey: "test", baseURL: await listen(fake), maxRetries: 0 });
  server = http.createServer(createApp({ config: { password: "open sesame", openaiKey: "test", model: "test-model", persistent: true }, store, client }));
  base = await listen(server);
});
after(() => { server.closeAllConnections(); server.close(); fake.closeAllConnections(); fake.close(); });

test("private routes need a sign-in, and forged cookies fail", async () => {
  assert.equal((await call("/api/state", "GET", undefined, {})).status, 401);
  assert.equal((await call("/api/chat", "POST", { text: "hi" }, {})).status, 401);
  assert.equal((await call("/api/state", "GET", undefined, { cookie: `jarvis_session=${Date.now() + 1e9}.abc` })).status, 401);
});

test("the right password signs in", async () => {
  assert.equal((await call("/api/login", "POST", { password: "nope" }, {})).status, 401);
  const res = await call("/api/login", "POST", { password: "open sesame" }, {});
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  cookie = res.headers.get("set-cookie").split(";")[0];
  assert.equal((await call("/api/state")).status, 200);
});

test("a chat turn runs tools, streams, and is saved to disk", async () => {
  script = [
    sse([{ type: "reasoning", id: "rs", summary: [], encrypted_content: "abc" }, callTool("add_task", { title: "Buy rice", due: "2027-01-02" })]),
    sse([say("Added it.")]),
  ];
  const out = await (await call("/api/chat", "POST", { text: "add buy rice", timeZone: "Asia/Manila" })).text();
  assert.match(out, /Adding a task/);
  assert.match(out, /Added it\./);
  assert.match(out, /"done"/);
  // The second request must carry the reasoning, the call and its result, in that order.
  assert.deepEqual(requests[1].input.slice(-3).map((i) => i.type), ["reasoning", "function_call", "function_call_output"]);
  assert.equal(requests[1].input.at(-1).call_id, "call_1");
  const saved = new Store(dir).data;
  assert.equal(saved.tasks[0].title, "Buy rice");
  assert.deepEqual(saved.messages.map((m) => m.text), ["add buy rice", "Added it."]);
});

test("the next turn knows past messages and open tasks", async () => {
  requests.length = 0;
  script = [sse([say("Rice.")])];
  await (await call("/api/chat", "POST", { text: "what's on my list?", timeZone: "not/real" })).text();
  assert.equal(requests[0].input.length, 3);
  assert.match(requests[0].instructions, /Buy rice \(due 2027-01-02\)/);
});

test("an API failure is explained and not saved, and the next turn still works", async () => {
  const count = store.data.messages.length;
  script = [401];
  assert.match(await (await call("/api/chat", "POST", { text: "hello" })).text(), /API key was rejected/);
  assert.equal(store.data.messages.length, count);
  script = [sse([say("Hi.")])];
  assert.match(await (await call("/api/chat", "POST", { text: "hello" })).text(), /"done"/);
});

test("bad function arguments are reported to the model, not saved", async () => {
  requests.length = 0;
  const count = store.data.tasks.length;
  script = [sse([callTool("add_task", { title: "x", due: "tomorrow" })]), sse([say("Which date?")])];
  await (await call("/api/chat", "POST", { text: "add x" })).text();
  assert.equal(store.data.tasks.length, count);
  assert.match(requests[1].input.at(-1).output, /^Failed/);
});

test("a stream that fails midway is an error, not a saved reply", async () => {
  const count = store.data.messages.length;
  script = [sse([say("Half")], { type: "response.failed", response: { error: { code: "server_error", message: "x" } } })];
  assert.match(await (await call("/api/chat", "POST", { text: "hello" })).text(), /"error"/);
  assert.equal(store.data.messages.length, count);
});

test("a recording is transcribed, and an empty one is refused", async () => {
  requests.length = 0;
  const send = (body) => fetch(`${base}/api/transcribe?lang=fil-PH`, { method: "POST", headers: { cookie, "content-type": "audio/mp4" }, body });
  assert.deepEqual(await (await send("sound")).json(), { text: "kumusta" });
  assert.match(requests[0], /gpt-transcribe/);
  assert.match(requests[0], /filename="speech\.m4a"/);
  assert.equal((await send("")).status, 400);
});

test("tasks can be ticked and deleted; unknown kinds are refused", async () => {
  const { id } = store.data.tasks[0];
  assert.equal((await (await call(`/api/tasks/${id}`, "PATCH", { done: true })).json()).done, true);
  assert.equal((await call(`/api/tasks/${id}`, "DELETE")).status, 200);
  assert.equal((await call(`/api/constructor/${id}`, "DELETE")).status, 404);
});

test("repeated wrong passwords are locked out", async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await call("/api/login", "POST", { password: "x" }, {});
  assert.equal(last.status, 429);
});
