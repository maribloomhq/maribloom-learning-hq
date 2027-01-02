# Owner guide: host, connect payments, sell

## 1. Host the service

Rendering uses the processor only; no graphics card is needed. Start with a server that has 4 dedicated cores and 8 GB of memory. On 4 cores, the 27-second sample took 2 minutes 18 seconds.

It needs a server that stays on, with a permanent disk. "Serverless" hosts will not work.

1. Point a domain or subdomain at the server and install Docker.
2. Copy `server/.env.example` to `server/.env` and fill in `PUBLIC_URL`, `SUPPORT_EMAIL` and the Stripe test key.
3. Start it: `DOMAIN=studio.yourdomain.com docker compose up -d --build`
4. Create your owner login: `docker compose exec studio npm run admin -- you@yourdomain.com "Your name"`. The password is shown once.
5. Open `https://studio.yourdomain.com/healthz`. It should say `{"ok":true}`.

The Docker image was built and started in testing, and made a video. `compose.yaml` with its HTTPS proxy has not been tried on a real domain.

For Railway, and for making videos from n8n, follow [AUTOMATION-API.md](AUTOMATION-API.md).

## 2. Payments, in test mode

1. Put your Stripe **test** secret key in `.env`, restart, then run `docker compose exec studio node scripts/setup-stripe.js`. It creates the plans, credit packs and billing portal. It is safe to run twice.
2. In Stripe, add a webhook to `https://studio.yourdomain.com/stripe/webhook` with these events: `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`.
3. Put its signing secret in `STRIPE_WEBHOOK_SECRET` and restart.
4. Buy a plan with card `4242 4242 4242 4242`. The account page should show the plan within seconds.

The server refuses a live key until you set `ALLOW_LIVE_PAYMENTS=true`. Before that, set up tax handling, and have a lawyer review the draft Terms and Privacy pages in `server/src/web/text.js`.

## 3. Build the buyer packages

```
cd packaging
node build.js --url https://studio.yourdomain.com --brand "Your Brand" --developer "Your Company"
node validate.js
```

Give buyers the `dist/buyer-download` folder. `--brand` changes the packages; `BRAND_NAME` in `.env` changes the website. Use the same name in both.

## 4. Sell and support

- **Website sale:** the buyer creates an account and picks a plan. The license is active right away.
- **Sale elsewhere** (marketplace, invoice): in `/admin`, create a key and send it. The buyer enters it on their Account page. A key is shown once and works for one account.
- **Refund or abuse:** suspend or revoke in `/admin`. Revoking does not cancel a Stripe subscription, so cancel it in Stripe too. A full refund in Stripe removes unused credits from that payment.
- **Lost password:** the service does not send email. In `/admin/accounts`, create a reset link and send it yourself after checking who is asking.

## 5. Your costs and prices

Buyers spend 1 credit per new second of video. Scenes that did not change are free. A failed render costs the buyer nothing.

| | Amount |
|---|---|
| Machine time per second of video, 4 cores | about 5 seconds |
| Cost of a 30-second video at $0.20 per server hour | under $0.01 |
| Most one 4-core server can draw in a day | about 4.8 hours of video |
| Premium voices | your ElevenLabs bill; buyers pay 4 extra credits per 100 characters |

The server rental is the same whether or not anyone renders, so that fixed monthly bill is your real cost at first. Plan prices ($15, $35, $85) are starting suggestions, not market research. Change them in `PLANS` in `server/src/config.js`, then run `setup-stripe.js` again.

For a busy service, use more cores and raise `RENDER_PAGES`. This version runs on one server; accounts and projects live in one SQLite database on its disk.

Premium voices also unlock German, Dutch, Polish, Swedish, Turkish, Indonesian and Filipino. Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICES` to offer them.

## 6. Back up

Everything is in the `studio-data` volume: accounts, licenses, projects and videos. Back it up daily with the service stopped, or use your host's disk snapshots. Practice one restore before launch.

## 7. Before you take real money

- [ ] Trademark search on the name
- [ ] Lawyer review of Terms, Privacy and the refund policy
- [ ] One purchase, cancel and refund in test mode on the real domain
- [ ] Connect from a real Claude account and, if you can, a ChatGPT Business workspace
- [ ] Make three videos as a buyer
- [ ] Backup and restore tested
- [ ] Read [ASSET-LICENSES.md](ASSET-LICENSES.md), including the video format note
