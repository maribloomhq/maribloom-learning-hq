import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const HISTORY_MESSAGES = 40;

const STATUS = {
  web_search: "Searching the web",
  remember: "Saving that to memory",
  forget: "Removing that from memory",
  add_task: "Adding a task",
  complete_task: "Ticking off a task",
};

function buildTools(store) {
  return [
    betaZodTool({
      name: "remember",
      description: "Save a lasting fact or preference about the user so it is known in future chats.",
      inputSchema: z.object({ text: z.string().min(1).max(500).describe("One short, self-contained fact") }),
      run: ({ text }) => `Saved with id ${store.addMemory(text).id}`,
    }),
    betaZodTool({
      name: "forget",
      description: "Delete a saved memory by id, when it is wrong, outdated, or the user asks.",
      inputSchema: z.object({ id: z.string() }),
      run: ({ id }) => (store.remove("memories", id) ? "Deleted" : "No memory has that id"),
    }),
    betaZodTool({
      name: "add_task",
      description: "Add an item to the user's task list.",
      inputSchema: z.object({
        title: z.string().min(1).max(200),
        due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Due date as YYYY-MM-DD, if there is one"),
      }),
      run: ({ title, due }) => `Added with id ${store.addTask(title, due).id}`,
    }),
    betaZodTool({
      name: "complete_task",
      description: "Mark a task as done by id.",
      inputSchema: z.object({ id: z.string() }),
      run: ({ id }) => (store.setTaskDone(id, true) ? "Marked done" : "No task has that id"),
    }),
    { type: "web_search_20260318", name: "web_search", max_uses: 5 },
  ];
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
  // Past turns are stored as text only: replayed thinking blocks would be rejected
  // whenever the system prompt changes, and here it changes with every new memory.
  const history = store.data.messages.slice(-HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.text }));

  const runner = client.beta.messages.toolRunner({
    model,
    max_tokens: 16000,
    max_iterations: 12,
    stream: true,
    thread: false,
    output_config: { effort: "low" }, // quick replies matter most in a spoken chat
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: buildSystem(store, timeZone),
    tools: buildTools(store),
    messages: [...history, { role: "user", content: text }],
  });

  let full = "";
  let last;
  for await (const stream of runner) {
    let startedText = false;
    for await (const event of stream) {
      if (event.type === "content_block_start") {
        const { type, name } = event.content_block;
        if ((type === "tool_use" || type === "server_tool_use") && STATUS[name]) {
          onEvent({ type: "status", text: STATUS[name] });
        }
      } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        const gap = !startedText && full ? "\n\n" : "";
        startedText = true;
        full += gap + event.delta.text;
        onEvent({ type: "text", text: gap + event.delta.text });
      }
    }
    last = await stream.finalMessage();
    if (last.stop_reason === "refusal") break;
  }

  let note = "";
  if (last?.stop_reason === "refusal") note = "I can't help with that one.";
  else if (last?.stop_reason === "max_tokens") note = "(That reply got cut off. Ask me to continue.)";
  else if (!full.trim()) note = "I didn't get to an answer there. Try asking again.";
  if (note) {
    const chunk = (full ? "\n\n" : "") + note;
    full += chunk;
    onEvent({ type: "text", text: chunk });
  }
  return full;
}

/** Turns an API failure into something the owner can act on. */
export function explainError(err) {
  if (err instanceof Anthropic.AuthenticationError) return "The Claude API key was rejected. Check ANTHROPIC_API_KEY in Railway.";
  if (err instanceof Anthropic.PermissionDeniedError) return "This API key isn't allowed to use the chosen model. Check your Claude Console settings.";
  if (err instanceof Anthropic.NotFoundError) return "The chosen model wasn't found. Check MODEL in Railway.";
  if (err instanceof Anthropic.RateLimitError) return "Claude's rate limit was reached. Wait a minute, then try again.";
  if (err instanceof Anthropic.BadRequestError) return "Claude rejected the request. The usual cause is no credit left: check Billing in the Claude Console. The Railway logs have the details.";
  if (err instanceof Anthropic.APIConnectionError) return "The server couldn't reach Claude. Try again in a moment.";
  if (err instanceof Anthropic.APIError) return "Claude is having trouble right now. Try again in a moment.";
  return "Something went wrong on the server. The Railway logs have the details.";
}
