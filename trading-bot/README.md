# Trading bot for Binance

Works with Binance.com and Binance.US, spot only, no borrowing. It runs on your own computer.

**The rule:** hold BTC, ETH or SOL while its last daily close is above its 50-day average. Sell when it closes below, or at a 10% stop loss. It checks every minute, but often goes days or weeks without a trade.

## Start
1. Install Python from python.org. On Windows, tick "Add Python to PATH".
2. Put `bot.py` in its own folder and double-click it. If that does nothing, open a terminal in that folder and type `python bot.py` (Mac: `python3 bot.py`).
3. Go through the menu in order:
   - **1** Check the rule on past prices.
   - **2** Practice with pretend money. No account needed. Leave it running for a few weeks.
   - **3** Binance test account, with free keys from https://testnet.binance.vision
   - **4** Live, with real money.

## Your key for live mode
Create an API key in your Binance account under API Management.
- Turn ON: reading and spot trading.
- Leave OFF: **withdrawals**. The bot refuses a Binance.com key that can withdraw.
- Limit the key to your own IP address if you can.
- Never send the key or secret to anyone, or paste it in a chat.

## Limits
`BUDGET`, `MAX_LOSS`, `STOP_PCT` and `COINS` are at the top of `bot.py`. Open it in a text editor to change them, and only while the bot holds nothing.

## Good to know
- The computer must stay on and awake. If it goes off, stop losses already placed on Binance stay active, but nothing else happens.
- The bot sells only what it bought. Don't sell those coins by hand while it runs; use menu option 5.
- Keep the `state-...json` files. They are how the bot remembers what it holds.
- A fast crash can lose more than your stop loss or MAX_LOSS.
- Every trade goes in `trades-....csv`. You may owe tax on them.
