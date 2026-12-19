# Iris · AI support agent (Talking Explainer, portrait 9:16, ~75 s)

Script written by Maribeth (Chay), 2026-12-19. Language: English. Brand: MARIBLOOM (not Just Chay).
Presenter: Chay's talking mascot. Closer: "I'm Maribeth, and I build automations… so you can rest."

## Facts block (checked read-only in n8n, 2026-12-19)
- Workflows: "Iris · Support Triage agent (sort, draft, approve)", "Iris · Support Triage · Brain", "Iris · Support Triage · Quality tests (25 cases)".
- Inputs: website webhook + Gmail. Brain sorts category / urgency / sentiment, GPT-4.1 mini, strict JSON + rule checks.
- Replies only from the "Business knowledge" step; test case "Unknown answer (no guessing)".
- Redacts card numbers, password / passcode / PIN / OTP / CVV / CVC, codes - BEFORE the AI call.
- Telegram sendAndWait: "✅ Approve & send" / "✋ Don't send"; nothing is sent without Approve.
- 25 test cases incl. Sarcasm, Bad review threat, Prize/SEO/Phishing spam, Tagalog price question, Arabic booking, Taglish complaint.
- "20 right the first time, now 25 every time": Chay's own claim; no past test runs are kept in n8n to confirm.

## Script (8 frames)

1. Imagine you open your inbox and there are 47 new messages. Somewhere in there is an angry customer… and you can't find it.

2. Every business that talks to customers has this problem. Questions, bookings, complaints and spam, all mixed together. And the urgent one gets buried.

3. So I built Iris, my AI support agent, in n8n. She reads every message first.

4. She sorts it: is it urgent, is the customer upset, is it spam? Then she writes a reply using the business's own information, like prices and opening hours. She never guesses. If she doesn't know, she says the team will confirm.

5. And before the AI even sees the message, she hides private details like card numbers and passwords.

6. Here's my favourite part: Iris never sends anything on her own. She sends the reply to the owner on Telegram, with two buttons: Approve, or Don't send. One tap, and the customer gets their answer.

7. I tested her with 25 tricky messages: sarcasm, angry reviews, scams, even Tagalog and Arabic. The first time she got 20 right. I fixed the weak spots, and now she gets all 25, every time.

8. If your inbox feels like this every morning, Iris can help. You can try the live demo. The link is in the comments. I'm Maribeth, and I build automations… so you can rest.
