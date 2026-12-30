// Turns the light Markdown Jarvis writes into DOM nodes. Text is only ever set as text, never as HTML.
const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]+[^\s<>).,;:!?])/g;

function inline(parent, text) {
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    parent.append(text.slice(at, m.index));
    const url = m[4] ?? m[5];
    const el = document.createElement(m[1] ? "strong" : m[2] ? "code" : "a");
    el.textContent = m[1] ?? m[2] ?? m[3] ?? url;
    if (url) Object.assign(el, { href: url, target: "_blank", rel: "noopener noreferrer" });
    parent.append(el);
    at = m.index + m[0].length;
  }
  parent.append(text.slice(at));
}

export function render(target, markdown) {
  const out = document.createDocumentFragment();
  let list = null, para = null, code = null;
  for (const line of markdown.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      if (code) code = null;
      else {
        code = document.createElement("pre");
        out.append(code);
      }
      list = para = null;
      continue;
    }
    if (code) { code.append(line + "\n"); continue; }
    const item = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/);
    if (item) {
      const tag = item[1] ? "OL" : "UL";
      if (list?.tagName !== tag) {
        list = document.createElement(tag);
        if (item[1]) list.start = Number(item[1]);
        out.append(list);
      }
      const li = document.createElement("li");
      inline(li, item[2]);
      list.append(li);
      para = null;
    } else if (!line.trim()) {
      para = null;
    } else {
      list = null;
      if (para) para.append(document.createElement("br"));
      else out.append(para = document.createElement("p"));
      inline(para, line.replace(/^#{1,6}\s+/, ""));
    }
  }
  target.replaceChildren(out);
}

export const speakable = (s) => s
  .replace(/```[\s\S]*?```/g, " ")
  .replace(/\(\[[^\]]+\]\([^)]+\)\)/g, "") // source links like ([site](url)) are for reading, not hearing
  .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/https?:\/\/\S+/g, "")
  .replace(/[*`#]/g, "")
  .trim();
