import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const EMPTY = { messages: [], memories: [], tasks: [] };
const newId = () => randomUUID().slice(0, 8);

/** One person's data in one JSON file. Writes go to a temp file first so a crash can't leave half a file. */
export class Store {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, "jarvis.json");
    // A damaged file must stop the app, not be silently replaced by an empty one.
    this.data = fs.existsSync(this.file)
      ? { ...EMPTY, ...JSON.parse(fs.readFileSync(this.file, "utf8")) }
      : structuredClone(EMPTY);
  }

  save() {
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.file);
  }

  addExchange(user, assistant) {
    this.data.messages.push({ role: "user", text: user }, { role: "assistant", text: assistant });
    this.data.messages = this.data.messages.slice(-400);
    this.save();
  }

  clearMessages() {
    this.data.messages = [];
    this.save();
  }

  addMemory(text) {
    const memory = { id: newId(), text };
    this.data.memories.push(memory);
    this.save();
    return memory;
  }

  addTask(title, due = null) {
    const task = { id: newId(), title, due, done: false };
    this.data.tasks.push(task);
    this.save();
    return task;
  }

  setTaskDone(id, done) {
    const task = this.data.tasks.find((t) => t.id === id);
    if (!task) return null;
    task.done = done;
    this.save();
    return task;
  }

  /** kind is "memories" or "tasks". Returns false when nothing had that id. */
  remove(kind, id) {
    const before = this.data[kind].length;
    this.data[kind] = this.data[kind].filter((x) => x.id !== id);
    if (this.data[kind].length === before) return false;
    this.save();
    return true;
  }
}
