import OpenAI from "openai";
import { zodResponsesFunction } from "openai/helpers/zod";
import { z } from "zod";

const HISTORY_MESSAGES = 40;
const MAX_STEPS = 12;

const STATUS = {
  web_search_call: "Searching the web",
  remember: "Saving that to memory",
  forget: "Removing that from memory",
  add_task: "Adding a task",
  complete_task: "Ticking off a task",
};

const ACTIONS = {
  remember: {
    description: "Save a lasting fact or preference about the user so it is known in future chats.",
    parameters: z.object({ text: z.string().describe("One short, self-contained fact") }),
    run: (store, { text }) => `Saved with id ${store.addMemory(text).id}`,
  },
  forget: {
    description: "Delete a saved memory by id, when it is wrong, outdated, or the user asks.",
    parameters: z.object({ id: z.string() }),
    run: (store, { id }) => (store.remove("memories", id) ? "Deleted" : "No memory has that id"),
  },
  add_task: {
    description: "Add an item to the user's task list.",
    parameters: z.object({
      title: z.string(),
      due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().describe("Due date as YYYY-MM-DD, or null if there is none"),
    }),
    run: (store, { title, due }) => `Added with id ${store.addTask(title, due).id}`,
  },
  complete_task: {
    description: "Mark a task as done by id.",
    parameters: z.object({ id: z.string() }),
    run: (store, { id }) => (store.setTaskDone(id, true) ? "Marked done" : "No task has that id"),
  },
};
const FUNCTIONS = Object.entries(ACTIONS)
  .map(([name, { description, parameters }]) => zodResponsesFunction({ name, description, parameters }));

function runAction(store, call) {
  const action = ACTIONS[call.name];
  if (!action) return "There is no such function";
  try {
    return action.run(store, action.parameters.parse(JSON.parse(call.arguments)));
  } catch (err) {
    console.error(`${call.name} failed:`, err);
    return `Failed: ${err.message}`;
  }
}

export function buildSystem(store, timeZone, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone, weekday: "long", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(now);
  const memories = store.data.memories.map((m) => `- [${m.id}] ${m.text}`).join("\n") || "(none yet)";
  const tasks = store.data.tasks.filter((t) => !t.done)
    .map((t) => `- [${t.id}] ${t.title}${t.due ? ` (due ${t.due})` : ""}`).join("\n") || "(none)";

  return `You are Jarvis, a private personal assistant for one person. You are calm, capable and warm, with a light dry wit.

Replies are read on a phone and often spoken aloud, so lead with the answer and keep it to a few sentences unless more detail is asked for. Use plain text, with short bullet lists or bold only when they help. No tables or headings.

Reply in the language the user writes in, including Taglish or Bisaya.

You can search the web, remember facts across chats, and keep a task list. Search when the answer depends on current information. Save a memory when the user shares a lasting fact or preference, never passwords or card numbers. You cannot send messages, control devices, or notify the user at a set time; if asked, say so and offer what you can do instead. Don't mention ids to the user.

Current date and time for the user: ${today} (${timeZone})

What you remember about the user:
${memories}

Open tasks:
${tasks}`;
}

/** Runs one turn. Calls onEvent with {type:"text"|"status", text}. Returns the full reply. */
export async function reply({ client, model, store, text, timeZone, onEvent }) {
  const instructions = buildSystem(store, timeZone);
  const input = store.data.messages.slice(-HISTORY_MESSAGES).map((m) => ({ role: m.role, content: m.text }));
  input.push({ role: "user", content: text });

  let full = "";
  const say = (chunk) => { full += chunk; onEvent({ type: "text", text: chunk }); };

  for (let step = 0; step < MAX_STEPS; step++) {
    const stream = await client.responses.create({
      model,
      instructions,
      input,
      tools: [...FUNCTIONS, { type: "web_search", user_location: { type: "approximate", timezone: timeZone } }],
      reasoning: { effort: "low" }, // quick replies matter most in a spoken chat
      max_output_tokens: 16000,
      store: false, // chats live on your Railway volume, not in OpenAI's response storage
      include: ["reasoning.encrypted_content"], // needed to continue after a function call without storage
      stream: true,
    });

    let response;
    let newPart = false;
    for await (const event of stream) {
      if (event.type === "response.output_item.added") {
        const status = STATUS[event.item.type === "function_call" ? event.item.name : event.item.type];
        if (status) onEvent({ type: "status", text: status });
      } else if (event.type === "response.content_part.added") {
        newPart = true;
      } else if (event.type === "response.output_text.delta" || event.type === "response.refusal.delta") {
        say((newPart && full ? "\n\n" : "") + event.delta);
        newPart = false;
      } else if (event.type === "response.completed" || event.type === "response.incomplete") {
        response = event.response;
      } else if (event.type === "response.failed") {
        throw new Error(`OpenAI response failed: ${event.response.error?.code} ${event.response.error?.message}`);
      } else if (event.type === "error") {
        throw new Error(`OpenAI stream error: ${event.code} ${event.message}`);
      }
    }
    if (!response) throw new Error("OpenAI's stream ended early");

    if (response.status === "incomplete") {
      const cut = response.incomplete_details?.reason === "max_output_tokens";
      say((full ? "\n\n" : "") + (cut ? "(That reply got cut off. Ask me to continue.)" : "I can't help with that one."));
      return full;
    }
    const calls = response.output.filter((item) => item.type === "function_call");
    if (!calls.length) break;
    input.push(...response.output);
    for (const call of calls) {
      input.push({ type: "function_call_output", call_id: call.call_id, output: runAction(store, call) });
    }
  }

  if (!full.trim()) say("I didn't get to an answer there. Try asking again.");
  return full;
}

const FILE_TYPES = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav", "audio/mpeg": "mp3" };

/** Turns a recording from the browser into text. */
export async function transcribe({ client, audio, contentType, lang }) {
  const type = contentType.split(";")[0].trim();
  const file = await OpenAI.toFile(audio, `speech.${FILE_TYPES[type] ?? "webm"}`, { type });
  const result = await client.audio.transcriptions.create({
    file,
    model: "gpt-transcribe",
    languages: lang === "fil-PH" ? ["tl", "en"] : ["en"],
  });
  return result.text.trim();
}

/** Turns an API failure into something the owner can act on. */
export function explainError(err) {
  if (err instanceof OpenAI.AuthenticationError) return "The OpenAI API key was rejected. Check OPENAI_API_KEY in Railway.";
  if (err instanceof OpenAI.PermissionDeniedError) return "This API key isn't allowed to use the chosen model. Check your OpenAI project settings.";
  if (err instanceof OpenAI.NotFoundError) return "The chosen model wasn't found, or your OpenAI account can't use it. Check MODEL in Railway.";
  if (err instanceof OpenAI.RateLimitError) {
    return err.code === "insufficient_quota"
      ? "Your OpenAI account has no API credit left. Add some under Billing on platform.openai.com."
      : "OpenAI's rate limit was reached. Wait a minute, then try again.";
  }
  if (err instanceof OpenAI.APIConnectionError) return "The server couldn't reach OpenAI. Try again in a moment.";
  if (err instanceof OpenAI.BadRequestError) return "OpenAI rejected the request. The Railway logs have the details.";
  if (err instanceof OpenAI.APIError) return "OpenAI is having trouble right now. Try again in a moment.";
  return "Something went wrong on the server. The Railway logs have the details.";
}
