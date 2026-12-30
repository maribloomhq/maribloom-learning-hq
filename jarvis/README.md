# Jarvis

A private assistant you open in a browser on any device. It runs on Railway, so your laptop can be off.

It chats by voice or text, searches the web, remembers facts you tell it, and keeps a task list.
It does not send alerts at a set time or control your apps.

## Put it on Railway

1. In Railway: **New Project**, then **Deploy from GitHub repo**, and pick this repo.
2. In the service's **Settings**, set **Root Directory** to `/jarvis` and choose the branch that has this folder.
3. In **Variables**, add:
   - `APP_PASSWORD`: a long password only you know. Anyone who has it can use your OpenAI credit.
   - `OPENAI_API_KEY`: from https://platform.openai.com (this is billed separately from a ChatGPT subscription). Add credit and set a monthly budget there too.
4. Right-click the service, **Attach volume**, and use the mount path `/data`. This keeps your chats and memory between deploys.
5. In **Settings, Networking**, click **Generate Domain**. Open that link on your phone.
6. On the phone, use **Add to Home Screen** in the browser menu.

## Optional variable

| Name | What it does |
|---|---|
| `MODEL` | OpenAI model. Default `gpt-6.2-sol`. `gpt-6-luna` is much cheaper; `gpt-6.3-astra` is the strongest and costs about four times as much. |

Jarvis uses `gpt-transcribe` to understand your voice. It speaks with the device's own voice, which is free.

## Run it on a computer

Needs Node 22 or later.

```sh
npm install
cp .env.example .env   # fill in the two required values
npm run dev            # http://localhost:3000
npm test
```

Data is one file, `jarvis.json`, on the volume. Run a single replica only.
