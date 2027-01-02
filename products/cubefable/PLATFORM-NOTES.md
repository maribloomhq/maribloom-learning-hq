# Platform rules this was built against

Read from the official pages on 2 January 2027. They change often, so check again before launch.

## ChatGPT

- **Format.** `plugin.json` and `mcp.json` in the plugin root, skills in `skills/`. [Source](https://developers.openai.com/plugins/build/plugins)
- **Who can connect.** OpenAI's help page lists custom MCP servers for Business, Enterprise and Edu on the web. It does not list Free, Go, Plus or Pro. [Source](https://help.openai.com/en/articles/12584461)
- **Selling.** A public plugin may not sell subscriptions or credits, or push upgrades. It may sign in to an account the person already pays for. So the tools never mention buying, and all sales happen on your website. [Source](https://developers.openai.com/apps-sdk/app-submission-guidelines)
- **Review.** Public listing needs a verified identity, a domain check, test cases and a demo recording. Approval is OpenAI's decision. [Source](https://developers.openai.com/plugins/deploy/submission)
- **Two ZIP files.** OpenAI requires a sign-in block in the ZIP sent for review. The Codex app (0.180) ignores the whole connection if that block is present. Buyers therefore get a ZIP without it, and `dist/openai-submission` holds the one for review.

Public listing matters most here. It is the likely way to reach ChatGPT users outside Business, Enterprise and Edu.

## Claude

- **Who can connect.** Custom connectors work on Free (one connector), Pro, Max, Team and Enterprise. [Source](https://support.claude.com/en/articles/11175166)
- **Skills.** Uploaded as a plugin or as single skills; code execution must be on. [Source](https://support.claude.com/en/articles/12512180)
- **No directory listing.** Anthropic's directory policy excludes AI image, video and audio generation. Sell this as a custom connector and do not plan on a listing. [Source](https://support.claude.com/en/articles/13145358)
- **Sign-in.** OAuth with PKCE. Tool calls time out at 240 seconds, so rendering runs in the background and the chat checks progress. [Source](https://claude.com/docs/connectors/building)

## Sign-in security in this server

OAuth 2.1 with PKCE, client ID documents and dynamic registration. Access tokens work only for this server, are stored as hashes and expire. Refresh tokens change on every use. Each request is limited to the signed-in buyer's own projects.
