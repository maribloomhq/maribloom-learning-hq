import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createAuth } from "./auth.js";
import { reply, explainError } from "./assistant.js";

const here = path.dirname(fileURLToPath(import.meta.url));

function safeTimeZone(tz) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz || "UTC";
  } catch {
    return "UTC";
  }
}

export function createApp({ config, store, client }) {
  const app = express();
  const auth = createAuth(config.password);
  const hasVoice = Boolean(config.elevenKey && config.elevenVoice);
  const missing = [
    !config.password && "APP_PASSWORD",
    !config.anthropicKey && "ANTHROPIC_API_KEY",
  ].filter(Boolean);
  let busy = false;

  app.set("trust proxy", 1); // Railway terminates HTTPS in front of the app
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "Content-Security-Policy": "default-src 'self'; media-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  app.use(express.json({ limit: "64kb" }));
  app.use(express.static(path.join(here, "public")));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.get("/api/status", (req, res) =>
    res.json({ missing, signedIn: auth.isSignedIn(req), voice: hasVoice, savesData: config.persistent }));
  app.post("/api/login", auth.login);
  app.post("/api/logout", auth.logout);

  app.use("/api", auth.require);

  app.get("/api/state", (_req, res) => res.json({ ...store.data, busy }));

  app.post("/api/chat", async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) return res.status(400).json({ error: "Type or say something first." });
    if (text.length > 20000) return res.status(400).json({ error: "That message is too long. Split it up." });
    if (!client) return res.status(503).json({ error: "ANTHROPIC_API_KEY is not set in Railway." });
    if (busy) return res.status(409).json({ error: "Still working on your last message. Give it a moment." });

    busy = true;
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    // If the phone locks or loses signal, the turn still finishes and is saved.
    const send = (event) => { if (!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`); };
    const heartbeat = setInterval(() => { if (!res.destroyed) res.write(": waiting\n\n"); }, 15000);
    try {
      const answer = await reply({
        client, model: config.model, store, text,
        timeZone: safeTimeZone(req.body.timeZone), onEvent: send,
      });
      store.addExchange(text, answer);
      send({ type: "done" });
    } catch (err) {
      console.error("chat failed:", err);
      send({ type: "error", text: explainError(err) });
    } finally {
      clearInterval(heartbeat);
      busy = false;
      res.end();
    }
  });

  app.delete("/api/messages", (_req, res) => {
    if (busy) return res.status(409).json({ error: "Wait for the reply to finish first." });
    store.clearMessages();
    res.json({ ok: true });
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const task = store.setTaskDone(req.params.id, Boolean(req.body?.done));
    return task ? res.json(task) : res.status(404).json({ error: "That task is gone." });
  });
  app.delete("/api/:kind/:id", (req, res) => {
    const { kind, id } = req.params;
    if (!["tasks", "memories"].includes(kind) || !store.remove(kind, id)) {
      return res.status(404).json({ error: "That item is gone." });
    }
    res.json({ ok: true });
  });

  app.post("/api/speak", async (req, res) => {
    if (!hasVoice) return res.status(404).json({ error: "No ElevenLabs voice is set up." });
    const text = String(req.body?.text ?? "").slice(0, 2500);
    if (!text.trim()) return res.status(400).json({ error: "Nothing to say." });
    try {
      const upstream = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(config.elevenVoice)}?output_format=mp3_44100_64`,
        {
          method: "POST",
          headers: { "xi-api-key": config.elevenKey, "Content-Type": "application/json" },
          body: JSON.stringify({ text, model_id: "eleven_flash_v2_5" }),
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!upstream.ok) throw new Error(`ElevenLabs ${upstream.status}: ${(await upstream.text()).slice(0, 300)}`);
      res.type("audio/mpeg").send(Buffer.from(await upstream.arrayBuffer()));
    } catch (err) {
      console.error("speak failed:", err);
      res.status(502).json({ error: "The ElevenLabs voice failed." }); // the page falls back to the phone's voice
    }
  });

  app.use((err, _req, res, _next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? "Something went wrong on the server." : "That request wasn't valid." });
  });

  return app;
}
