# Cubefable: installation guide

Cubefable adds a story-video studio to **your own** ChatGPT or Claude account. Your AI writes and plans. The Cubefable service draws the video.

You need:

1. A Cubefable account: https://studio.example.com/signup
2. Your license key, if you were given one. Enter it on your Account page. If you paid on the website, your plan is already active.
3. A ChatGPT or Claude account that can add a custom connection (see each section).

The connection address is the same everywhere:

```
https://studio.example.com/mcp
```

Never send anyone your ChatGPT or Claude password. Cubefable does not need it.

---

## Claude (web, desktop, mobile)

Works on Free, Pro, Max, Team and Enterprise. Free accounts can add one custom connector.

**Connect**

1. Open <https://claude.ai/customize/connectors>.
2. Choose **Add**, then **Add custom connector**.
3. Paste the address above and continue. If asked how to sign in, choose **OAuth**; the recommended client option is fine.
4. Choose **Add**, then **Connect**. Sign in to Cubefable and press **Connect**.

On Team or Enterprise, an owner first adds it under Organization settings, Connectors. Members then press **Connect**.

**Add the skills**

1. In Settings, under Capabilities, turn on code execution and file creation.
2. Open <https://claude.ai/plugins>, choose **Add**, then **Upload plugin**.
3. Choose `cubefable-claude-plugin.zip`.

If you only see an option to upload a skill, upload the three ZIPs in `claude-single-skills` one at a time.

**Use it:** start a new chat, press **+**, open **Connectors**, and switch Cubefable on.

## Claude Code

Unzip `cubefable-claude-plugin.zip` into a folder named `cubefable`, then run:

```
claude --plugin-dir ./cubefable
```

Type `/mcp`, choose the cubefable server and sign in.

## ChatGPT

**Check your plan first.** OpenAI's help page lists custom MCP servers for **Business, Enterprise and Edu** workspaces on ChatGPT web. On Business, an admin or owner adds it. OpenAI does not list Free, Go, Plus or Pro there, so if the option below is missing, your account cannot add it today. Use Claude instead.

1. Open <https://chatgpt.com/plugins> and press the **plus** button.
2. Choose **Add custom MCP server**.
3. Name it Cubefable and paste the address above. Choose **OAuth**.
4. Tick the notice, then choose **Create as a plugin**.
5. Install it and sign in to Cubefable.
6. In a new chat, type **@** and choose Cubefable.

An admin can share it: **Personal**, the three-dot menu, **Publish**, then choose roles.

`cubefable-chatgpt-plugin.zip` is the complete plugin with skills. It is for workspace admins and for the ChatGPT desktop app and Codex, which read plugins from a marketplace folder.

---

## Your first video

Try one of these:

- "Make a 30 second scary story video about a phone that rings underwater."
- "Turn this script into a comedy video with two characters: ..."
- "Open my last video and make scene 3 a close-up at night."

Your AI shows you the credit estimate and asks before it renders.

## What costs what

| Thing | Who you pay |
|---|---|
| Writing, planning, chatting | Your own ChatGPT or Claude plan |
| Saving, editing, previewing | Free |
| Each new second of video | Cubefable credits |
| Scenes you did not change | Free |
| A failed or cancelled render | Free |

## Problems

| You see | Do this |
|---|---|
| The AI says it has no video tools | Switch the connector on in that chat, or start a new chat |
| It keeps asking you to sign in | Disconnect it, then connect again |
| "Not enough credits" | Check your Account page, or ask for a shorter video |
| The download link expired | Ask the AI to open the project; links last 24 hours |
| A render failed | Your credits are already back. Try again |

To remove access, open https://studio.example.com/connections and press **Disconnect**.

Support: https://studio.example.com/support
