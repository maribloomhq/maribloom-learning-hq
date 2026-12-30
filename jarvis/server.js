import Anthropic from "@anthropic-ai/sdk";
import { createApp } from "./app.js";
import { Store } from "./store.js";

const env = (name) => process.env[name]?.trim() || "";

const volume = env("RAILWAY_VOLUME_MOUNT_PATH"); // Railway sets this when a volume is attached
const config = {
  password: env("APP_PASSWORD"),
  anthropicKey: env("ANTHROPIC_API_KEY"),
  model: env("MODEL") || "claude-opus-5-6",
  elevenKey: env("ELEVENLABS_API_KEY"),
  elevenVoice: env("ELEVENLABS_VOICE_ID"),
  persistent: Boolean(volume) || !env("RAILWAY_ENVIRONMENT_ID"),
};

const store = new Store(env("DATA_DIR") || volume || "data");
const client = config.anthropicKey ? new Anthropic({ apiKey: config.anthropicKey }) : null;
const port = Number(env("PORT")) || 3000;

const server = createApp({ config, store, client }).listen(port, "0.0.0.0", (err) => {
  if (err) throw err;
  console.log(`Jarvis is listening on port ${port}`);
  if (!config.persistent) console.warn("No Railway volume attached: chats and memory will be lost on each deploy.");
});
process.on("SIGTERM", () => server.close(() => process.exit(0)));
