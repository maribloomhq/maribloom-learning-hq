# Commercials and branded videos

## Ask for, in one message

Product or service name, who it is for, the one thing viewers should do, and any offer, price or proof they may state. Then pictures and logo through `get_upload_link`.

## Shape

| Seconds | Scene | Build it with |
|---|---|---|
| 0-3 | The customer's problem, or the product at its best | a character in a real place, or `picture` |
| 3-7 | The product as the answer | `set: picture`, `layout: product`, short `card.headline` |
| 7-14 | One to three benefits, one scene each | characters using it, or `layout: inset` above them |
| 14-17 | Offer or how it works | `set: title_card` with up to 4 `bullets` |
| last 3 | One call to action | `set: title_card` with logo and `button` |

15 to 20 seconds is enough for most ads. Say the brand name twice: when it arrives and at the end.

## Brand

Set `style.brand`: `name`, `color` (background of cards), `accent` (buttons), `logo` (an uploaded `asset_id`) and `watermark`. Text switches to dark or light by itself so it stays readable on any colour. Ask for the exact brand colours; do not guess a known company's.

## Pictures

- `full` fills the frame and moves slowly. Use a large photo in about the same shape as the video.
- `product` shows the whole picture on the brand colour. A cut-out with a clear background looks best.
- `inset` frames it beside or above a character. Keep the camera on `medium` or wider.
- `camera.move` works on pictures: `push_in`, `pan_left`, `crane_up`. `cuts` can zoom to a detail with `close_up`.

## Honest and allowed

- State only what the user supplied. Leave out "best", "number one" and "guaranteed" unless they can back it up.
- No health, income or safety promises. Say that regulated products need the user's own legal check.
- Do not show competitors by name or logo.
- A character may play a customer, but must not be presented as a real review.

## One ad, several versions

Duplicate the plan in a new project to change shape or language: 9:16 for Reels and TikTok, 1:1 or 4:5 for feeds, 16:9 for YouTube and websites. Preview every scene again, because framing changes. Each version is a new render and has its own cost.
