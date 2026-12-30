import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { server } from "../server.js";
import * as content from "../public/content.js";

let base;
before(() => new Promise((r) => server.listen(0, "127.0.0.1", () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { server.closeAllConnections(); server.close(); });

test("the page is served with strict headers", async () => {
  const res = await fetch(base);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
  assert.match(res.headers.get("permissions-policy"), /microphone=\(\)/);
});
test("only public files can be reached, and nothing can be sent in", async () => {
  for (const p of ["/server.js", "/package.json", "/..%2fpackage.json", "/%2e%2e/server.js"]) assert.equal((await fetch(base + p)).status, 404, p);
  assert.equal((await fetch(base, { method: "POST", body: "x" })).status, 405);
});
test("the app has no text inputs and calls no other site", () => {
  const files = ["index.html", "main.js", "orb.js", "content.js", "style.css"].map((f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8")).join("\n");
  assert.doesNotMatch(files, /https?:\/\/|fetch\(|<textarea|type="text"|WebSocket|getUserMedia/);
});
test("every text has English and Arabic", () => {
  const check = (v) => {
    if (Array.isArray(v) && typeof v[0] === "string") {
      assert.equal(v.length, 2, v[0]);
      assert.match(v[0], /[a-z]/i);
      assert.match(v[1], /[\u0600-\u06ff]/, v[0]);
    } else if (typeof v === "object") Object.entries(v).forEach(([k, x]) => k !== "id" && check(x));
  };
  Object.values(content).forEach(check);
});
