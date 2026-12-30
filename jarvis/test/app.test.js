import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "../app.js";
import { Store } from "../store.js";

// A stand-in for the Claude API: the real SDK talks to it over HTTP, so request shape and streaming are exercised.
const requests = [];
let script = [];
const sse = (blocks, stop) => {
  const ev = [{ type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }];
  blocks.forEach((b, index) => {
    const isText = b.type === "text";
    ev.push({ type: "content_block_start", index, content_block: isText ? { type: "text", text: "" } : { ...b, input: {} } });
    ev.push({ type: "content_block_delta", index, delta: isText ? { type: "text_delta", text: b.text } : { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    ev.push({ type: "content_block_stop", index });
  });
  ev.push({ type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1 } }, { type: "message_stop" });
  return ev.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
};
const fake = http.createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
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
  const client = new Anthropic({ apiKey: "test", baseURL: await listen(fake), maxRetries: 0 });
  server = http.createServer(createApp({ config: { password: "open sesame", anthropicKey: "test", model: "claude-opus-5-6", persistent: true }, store, client }));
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
    sse([{ type: "tool_use", id: "t1", name: "add_task", input: { title: "Buy rice", due: "2027-01-02" } }], "tool_use"),
    sse([{ type: "text", text: "Added it." }], "end_turn"),
  ];
  const out = await (await call("/api/chat", "POST", { text: "add buy rice", timeZone: "Asia/Manila" })).text();
  assert.match(out, /Adding a task/);
  assert.match(out, /Added it\./);
  assert.match(out, /"done"/);
  const saved = new Store(dir).data;
  assert.equal(saved.tasks[0].title, "Buy rice");
  assert.deepEqual(saved.messages.map((m) => m.text), ["add buy rice", "Added it."]);
});

test("the next turn knows past messages and open tasks", async () => {
  requests.length = 0;
  script = [sse([{ type: "text", text: "Rice." }], "end_turn")];
  await (await call("/api/chat", "POST", { text: "what's on my list?", timeZone: "not/real" })).text();
  assert.equal(requests[0].messages.length, 3);
  assert.match(requests[0].system, /Buy rice \(due 2027-01-02\)/);
});

test("an API failure is explained and not saved, and the next turn still works", async () => {
  const count = store.data.messages.length;
  script = [401];
  assert.match(await (await call("/api/chat", "POST", { text: "hello" })).text(), /API key was rejected/);
  assert.equal(store.data.messages.length, count);
  script = [sse([{ type: "text", text: "Hi." }], "end_turn")];
  assert.match(await (await call("/api/chat", "POST", { text: "hello" })).text(), /"done"/);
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
