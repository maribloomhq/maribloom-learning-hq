"""Simple Binance spot trading bot. Needs only Python 3.9+. Run it, then pick from the menu.

Rule: hold a coin while its last finished daily candle closed above its 50-day average price.
Sell when it closes below, or when price falls STOP_PCT under the buy price.
After a stop loss it waits for a close below the average before buying again.
"""
import csv, getpass, hashlib, hmac, http.client, json, os, socket, sys, time, urllib.error, urllib.parse, urllib.request, uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_DOWN

# ---- Your limits: change these before you start ----
COINS = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]
BUDGET = 60.0      # most USDT the bot may have invested in total, split evenly between coins
MAX_LOSS = 12.0    # if the bot is down this many USDT in total, it sells what it bought and stops
STOP_PCT = 10.0    # stop loss under each buy price
# ----------------------------------------------------
DAYS = 50
FEE, SLIP = 0.001, 0.0005  # used by the history check and practice mode
EVERY = 60                 # seconds between checks
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = "https://data-api.binance.vision"
HOSTS = {"testnet": "https://testnet.binance.vision", "com": "https://api.binance.com", "us": "https://api.binance.us"}


class Rejected(Exception):
    """Binance definitely refused the request."""
    def __init__(self, code, msg): super().__init__(msg); self.code = code

class Unknown(Exception):
    """No clear answer: an order may or may not have gone through."""


def http_json(method, url, headers=None):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method=method, headers=headers or {}), timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try: d = json.loads(e.read())
        except Exception: d = {}
        d = d if isinstance(d, dict) else {}
        code, msg = d.get("code", 0), d.get("msg", f"HTTP {e.code}")
        if e.code == 451: raise Rejected(451, "Binance does not offer this service from your location.")
        if e.code >= 500 or e.code == 408 or code in (-1006, -1007): raise Unknown(f"Binance error {e.code}: {msg}")
        raise Rejected(code or e.code, msg)
    except (OSError, http.client.HTTPException, ValueError) as e:
        raise Unknown(f"No clear answer from Binance ({e})")


def candles(sym, start=None):
    """Finished daily candles, oldest first: (day_ms, open, high, low, close)."""
    out, s = [], start
    while True:
        q = {"symbol": sym, "interval": "1d", "limit": 1000 if start else DAYS + 5}
        if s: q["startTime"] = s
        d = http_json("GET", f"{DATA}/api/v3/klines?{urllib.parse.urlencode(q)}")
        out += [(k[0], *map(float, k[1:5])) for k in d if k[6] < time.time() * 1000]
        if not start or len(d) < 1000: return out
        s = d[-1][0] + 1


def is_up(closes): return closes[-1] > sum(closes[-DAYS:]) / DAYS


# ---------- history check ----------
def backtest(bars, a, b):
    """Trade bars[a:b] all-in with one coin. Decisions use the previous close, orders fill at the open."""
    cash, qty, entry, wait, trades, eq = 1.0, 0.0, 0.0, False, [], []
    def sell(p):
        nonlocal cash, qty
        p *= 1 - SLIP; cash = qty * p * (1 - FEE); trades.append(p * (1 - FEE) / (entry * (1 + FEE)) - 1); qty = 0.0
    cl = [x[4] for x in bars]
    for i in range(max(a, DAYS), b):
        _, o, _, l, c = bars[i]; up = is_up(cl[i - DAYS:i])
        if not up: wait = False
        if qty and not up: sell(o)
        elif not qty and up and not wait:
            entry = o * (1 + SLIP); qty = cash * (1 - FEE) / entry; cash = 0.0
        if qty and l <= entry * (1 - STOP_PCT / 100): sell(min(o, entry * (1 - STOP_PCT / 100))); wait = True
        eq.append(cash + qty * c)
    if qty: sell(cl[b - 1]); eq[-1] = cash
    hold = [x / bars[max(a, DAYS)][1] for x in cl[max(a, DAYS):b]]
    def drop(v):
        top, worst = 1.0, 0.0
        for x in v: top = max(top, x); worst = min(worst, x / top - 1)
        return worst
    return dict(ret=eq[-1] - 1, hold=hold[-1] - 1, drop=drop(eq), hdrop=drop(hold), n=len(trades), wins=sum(t > 0 for t in trades))


def check():
    print("\nChecking the rule on past prices, after fees...\n")
    print(f"{'Coin':<9}{'Period':<20}{'Bot':>8}{'Just hold':>11}{'Worst drop':>12}{'Hold drop':>11}{'Trades':>8}{'Won':>5}")
    for sym in COINS:
        b = candles(sym, 1609459200000); mid = (len(b) + DAYS) // 2
        for lo, hi in ((DAYS, mid), (mid, len(b))):
            r = backtest(b, lo, hi); d = lambda i: datetime.fromtimestamp(b[i][0] / 1000, timezone.utc).strftime("%b %Y")
            print(f"{sym:<9}{d(lo)+' - '+d(hi-1):<20}{r['ret']:>8.0%}{r['hold']:>11.0%}{r['drop']:>12.0%}{r['hdrop']:>11.0%}{r['n']:>8}{r['wins']:>5}")
    print("\nPast results do not tell you what happens next. Expect many small losses between wins.")


# ---------- exchanges ----------
class Practice:
    """Pretend orders at real prices."""
    real = False
    def __init__(self, state): self.o = state.setdefault("orders", {})
    def price(self, sym): return float(http_json("GET", f"{DATA}/api/v3/ticker/price?symbol={sym}")["price"])
    def floor(self, sym, q): return Decimal(q).quantize(Decimal("0.00001"), ROUND_DOWN)
    def market(self, sym, side, oid, quote=None, qty=None):
        p = self.price(sym) * (1 + SLIP if side == "BUY" else 1 - SLIP)
        q = Decimal(str(quote / p)) if quote else qty
        self.o[oid] = dict(status="FILLED", executedQty=str(self.floor(sym, q)), px=p, side=side)
        return self.o[oid]
    def stop(self, sym, qty, trigger, oid): self.o[oid] = dict(status="NEW", executedQty="0", qty=str(qty), trigger=trigger, side="SELL")
    def order(self, sym, oid):
        o = self.o.get(oid)
        if not o: raise Rejected(-2013, "Order does not exist.")
        if o["status"] == "NEW":
            p = self.price(sym)
            if p <= o["trigger"]: o.update(status="FILLED", executedQty=o["qty"], px=p * (1 - SLIP))
        return o
    def cancel(self, sym, oid): self.o[oid]["status"] = "CANCELED"
    def fill(self, sym, o):
        q = Decimal(o["executedQty"]); v = float(q) * o["px"]
        return q, v * (1 + FEE) if o["side"] == "BUY" else v * (1 - FEE)


class Binance:
    real = True
    def __init__(self, host, key, secret):
        self.host, self.key, self.secret, self.rules = host, key, secret, {}; self.sync()
    def sync(self): self.off = http_json("GET", self.host + "/api/v3/time")["serverTime"] - int(time.time() * 1000)
    def signed(self, method, path, **p):
        for again in (True, False):
            q = urllib.parse.urlencode({**p, "recvWindow": 5000, "timestamp": int(time.time() * 1000) + self.off})
            sig = hmac.new(self.secret.encode(), q.encode(), hashlib.sha256).hexdigest()
            try: return http_json(method, f"{self.host}{path}?{q}&signature={sig}", {"X-MBX-APIKEY": self.key})
            except Rejected as e:
                if e.code == -1021 and again: self.sync(); continue
                raise
    def price(self, sym): return float(http_json("GET", f"{self.host}/api/v3/ticker/price?symbol={sym}")["price"])
    def rule(self, sym):
        if sym not in self.rules:
            s = http_json("GET", f"{self.host}/api/v3/exchangeInfo?symbol={sym}")["symbols"][0]
            f = {x["filterType"]: x for x in s["filters"]}
            if s["status"] != "TRADING" or "STOP_LOSS" not in s["orderTypes"]: raise Rejected(0, f"{sym} cannot be traded safely here.")
            self.rules[sym] = dict(step=Decimal(f["LOT_SIZE"]["stepSize"]), tick=Decimal(f["PRICE_FILTER"]["tickSize"]), base=s["baseAsset"], quote=s["quoteAsset"],
                                   min=float((f.get("NOTIONAL") or f.get("MIN_NOTIONAL") or {}).get("minNotional", 5)))
        return self.rules[sym]
    @staticmethod
    def snap(v, step): return (Decimal(v) // step * step).quantize(step.normalize())
    def floor(self, sym, q): return self.snap(q, self.rule(sym)["step"])
    def market(self, sym, side, oid, quote=None, qty=None):
        size = {"quoteOrderQty": f"{quote:.2f}"} if quote else {"quantity": f"{qty:f}"}
        return self.signed("POST", "/api/v3/order", symbol=sym, side=side, type="MARKET", newClientOrderId=oid, newOrderRespType="RESULT", **size)
    def stop(self, sym, qty, trigger, oid):
        self.signed("POST", "/api/v3/order", symbol=sym, side="SELL", type="STOP_LOSS", quantity=f"{qty:f}",
                    stopPrice=f"{self.snap(str(trigger), self.rule(sym)['tick']):f}", newClientOrderId=oid)
    def order(self, sym, oid): return self.signed("GET", "/api/v3/order", symbol=sym, origClientOrderId=oid)
    def cancel(self, sym, oid): self.signed("DELETE", "/api/v3/order", symbol=sym, origClientOrderId=oid)
    def fill(self, sym, o):
        """Exact amounts after fees: (coins received or sold, USDT paid or received)."""
        r = self.rule(sym); q, v = Decimal(o["executedQty"]), Decimal(o["cummulativeQuoteQty"]); buy = o["side"] == "BUY"
        trades = self.signed("GET", "/api/v3/myTrades", symbol=sym, orderId=o["orderId"])
        if sum(Decimal(t["qty"]) for t in trades) != q: raise Unknown("Binance has not listed the full trade yet")
        for t in trades:
            fee = Decimal(t["commission"])
            if t["commissionAsset"] == r["base"]:
                if buy: q -= fee
            elif t["commissionAsset"] == r["quote"]: v += fee if buy else -fee
            else: v += (1 if buy else -1) * Decimal(t["quoteQty"]) * Decimal(str(FEE))  # fee paid in BNB, estimated
        return q, float(v)
    def check_account(self, live, us):
        if live and not us:
            k = self.signed("GET", "/sapi/v1/account/apiRestrictions")
            if k.get("enableWithdrawals") is not False: raise SystemExit("STOP: this key can withdraw money. Make a new key with withdrawals off.")
            if not k.get("enableSpotAndMarginTrading"): raise SystemExit("This key cannot trade yet. Turn on Spot trading for it.")
        elif live and input("Binance.US can't tell me the key's permissions. Are WITHDRAWALS turned OFF for it? Type yes: ").strip().lower() != "yes":
            raise SystemExit("Turn withdrawals off first.")
        for c in COINS:
            if BUDGET / len(COINS) < self.rule(c)["min"] * 1.5: raise SystemExit(f"BUDGET is too small: {c} needs at least {self.rule(c)['min'] * 1.5:.0f} USDT.")
        bal = {b["asset"]: float(b["free"]) for b in self.signed("GET", "/api/v3/account")["balances"]}
        return bal.get("USDT", 0.0)


# ---------- the bot ----------
class Bot:
    def __init__(self, mode, make):
        self.mode, self.path = mode, os.path.join(HERE, f"state-{mode}.json")
        self.s = {"coins": {}, "realized": 0.0, "halted": False}
        if os.path.exists(self.path):
            with open(self.path) as f: self.s = json.load(f)
        self.x = make(self.s)
        for c in COINS: self.s["coins"].setdefault(c, {"pos": None, "pending": None, "wait": False, "retry": 0})
    def save(self):
        with open(self.path + ".tmp", "w") as f: json.dump(self.s, f, indent=1); f.flush(); os.fsync(f.fileno())
        os.replace(self.path + ".tmp", self.path)
    def say(self, *a): print(datetime.now().strftime("%b %d %H:%M"), *a, flush=True)
    def record(self, sym, what, qty, usdt, pnl=""):
        p = os.path.join(HERE, f"trades-{self.mode}.csv"); new = not os.path.exists(p)
        with open(p, "a", newline="") as f:
            w = csv.writer(f)
            if new: w.writerow(["time", "coin", "action", "quantity", "usdt_after_fees", "profit_loss"])
            w.writerow([datetime.now().isoformat(timespec="seconds"), sym, what, qty, round(usdt, 4), pnl if pnl == "" else round(pnl, 4)])
        self.say(f"{what} {sym}: {usdt:.2f} USDT" + ("" if pnl == "" else f", result {pnl:+.2f}"))

    # The order id is saved BEFORE sending, so a crash or lost answer can never cause a second order.
    def send(self, sym, side, **size):
        c = self.s["coins"][sym]; c["pending"] = dict(id="bot" + uuid.uuid4().hex[:24], side=side, t=time.time()); self.save()
        try: self.x.market(sym, side, c["pending"]["id"], **size)
        except Rejected as e:
            c["pending"] = None; c["retry"] = time.time() + (3600 if side == "BUY" else 60); self.save()
            self.say(f"Binance refused to {side.lower()} {sym}: {e}"); return
        self.settle(sym)
    def settle(self, sym):
        c = self.s["coins"][sym]; p = c["pending"]
        try: o = self.x.order(sym, p["id"])
        except Rejected as e:
            if e.code != -2013: raise
            if time.time() - p["t"] > 120: c["pending"] = None; self.save(); self.say(f"An order for {sym} never reached Binance. Continuing.")
            return
        if o["status"] in ("NEW", "PARTIALLY_FILLED", "PENDING_NEW"): return
        if Decimal(o["executedQty"]) > 0:
            q, v = self.x.fill(sym, o)
            c["pending"] = None
            if p["side"] == "BUY":
                c["pos"] = dict(qty=str(q), cost=v, stop=v / float(q) * (1 - STOP_PCT / 100), stop_id=None); self.save(); self.record(sym, "BUY", q, v)
            else: self.closed(sym, q, v, "SELL")
        else: c["pending"] = None; c["retry"] = time.time() + 60; self.save(); self.say(f"Order for {sym} was not filled.")
    def closed(self, sym, q, v, what):
        c = self.s["coins"][sym]; p = c["pos"]; have = Decimal(p["qty"]); left = have - q
        part = Decimal(1) if self.x.floor(sym, left) <= 0 else q / have
        pnl = v - p["cost"] * float(part); self.s["realized"] += pnl
        if part == 1: c["pos"] = None
        else: p.update(qty=str(left), cost=p["cost"] * (1 - float(part)), stop_id=None)
        self.save(); self.record(sym, what, q, v, pnl)

    def clear_stop(self, sym):
        """Cancel the stop order. True when it is gone and the position is still open."""
        c = self.s["coins"][sym]; p = c["pos"]
        if p["stop_id"]:
            try: self.x.cancel(sym, p["stop_id"])
            except Rejected as e:
                if e.code != -2011: raise
            self.watch_stop(sym)
        return bool(c["pos"]) and not c["pos"]["stop_id"]
    def watch_stop(self, sym):
        c = self.s["coins"][sym]; p = c["pos"]
        try: o = self.x.order(sym, p["stop_id"])
        except Rejected as e:
            if e.code != -2013: raise
            if time.time() - p["stop_t"] > 120: p["stop_id"] = None; self.save()
            return
        if o["status"] in ("NEW", "PARTIALLY_FILLED", "PENDING_NEW", "PENDING_CANCEL"): return
        if Decimal(o["executedQty"]) > 0:
            q, v = self.x.fill(sym, o); c["wait"] = c["wait"] or o["status"] == "FILLED"; self.closed(sym, q, v, "STOP LOSS")
        else: p["stop_id"] = None; self.save()
    def protect(self, sym):
        p = self.s["coins"][sym]["pos"]
        if p["stop_id"]: return
        if self.x.price(sym) <= p["stop"]:
            self.s["coins"][sym]["wait"] = True; self.save(); self.send(sym, "SELL", qty=self.x.floor(sym, p["qty"])); return
        p.update(stop_id="stp" + uuid.uuid4().hex[:24], stop_t=time.time()); self.save()
        try: self.x.stop(sym, self.x.floor(sym, p["qty"]), p["stop"], p["stop_id"]); self.say(f"Stop loss for {sym} set at {p['stop']:.4f}")
        except Rejected as e: p["stop_id"] = None; self.save(); self.say(f"WARNING: no stop loss on Binance for {sym} ({e}). Trying again; watching the price meanwhile.")

    def step(self, sym, close=False):
        c = self.s["coins"][sym]
        if c["pending"]: self.settle(sym)
        if c["pending"]: return
        if c["pos"] and c["pos"]["stop_id"]: self.watch_stop(sym)
        up = False if close else is_up([b[4] for b in candles(sym)])
        if c["pos"]:
            if up: self.protect(sym)
            elif time.time() >= c["retry"] and self.clear_stop(sym): self.send(sym, "SELL", qty=self.x.floor(sym, c["pos"]["qty"]))
        elif not close:
            if not up:
                if c["wait"]: c["wait"] = False; self.save()
            elif not c["wait"] and not self.s["halted"] and time.time() >= c["retry"]:
                size = min(BUDGET, BUDGET + self.s["realized"]) / len(COINS)
                self.send(sym, "BUY", quote=int(size * 100) / 100)
                if c["pos"]: self.protect(sym)
    def total(self):
        t = self.s["realized"]
        for sym, c in self.s["coins"].items():
            if c["pos"]: t += float(c["pos"]["qty"]) * self.x.price(sym) * (1 - FEE) - c["pos"]["cost"]
        return t
    def round(self):
        for sym in list(self.s["coins"]):
            try: self.step(sym, close=self.s["halted"] or sym not in COINS)
            except (Rejected, Unknown) as e: self.say(f"{sym}: {e}. Trying again next minute.")
        try: t = self.total()
        except (Rejected, Unknown): return None
        if t <= -MAX_LOSS and not self.s["halted"]:
            self.s["halted"] = True; self.save(); self.say(f"MAX LOSS reached ({t:.2f} USDT). Selling what the bot bought, then no more buying.")
        self.save(); return t
    def busy(self): return any(c["pos"] or c["pending"] for c in self.s["coins"].values())
    def run(self):
        self.say(f"Bot running in {self.mode.upper()} mode. Press Ctrl+C to pause."); last = 0
        try:
            while True:
                t = self.round()
                if self.s["halted"] and not self.busy(): self.say("The bot has stopped for good after hitting MAX_LOSS."); return
                if t is not None and time.time() - last > 1800:
                    held = ", ".join(s for s, c in self.s["coins"].items() if c["pos"]) or "nothing"
                    self.say(f"Holding {held}. Total result {t:+.2f} USDT"); last = time.time()
                time.sleep(EVERY)
        except KeyboardInterrupt:
            self.say("Paused. " + ("The bot still holds coins." + (" Stop losses already placed on Binance stay active." if self.x.real else "") if self.busy() else ""))
    def close_all(self):
        for _ in range(10):
            for sym in self.s["coins"]:
                try: self.step(sym, close=True)
                except (Rejected, Unknown) as e: self.say(f"{sym}: {e}")
            if not self.busy(): self.say(f"Everything the bot bought is sold. Total result {self.s['realized']:+.2f} USDT"); return
            time.sleep(min(EVERY, 5))
        self.say("Not everything is sold yet. Run this again, or sell in the Binance app.")


def only_one(mode):
    s = socket.socket()
    try: s.bind(("127.0.0.1", {"practice": 47611, "testnet": 47612}.get(mode, 47613)))
    except OSError: raise SystemExit("This bot is already running in another window.")
    return s


def connect(mode):
    print("\nPaste your API key and secret. Nothing shows while you paste. They are not saved.")
    x = Binance(HOSTS["testnet" if mode == "testnet" else mode[5:]], (os.environ.get("BINANCE_KEY") or getpass.getpass("API key: ")).strip(), (os.environ.get("BINANCE_SECRET") or getpass.getpass("Secret: ")).strip())
    return x, x.check_account(mode != "testnet", mode == "live-us")


def start(mode, closing=False):
    lock = only_one(mode)
    if mode == "practice": bot = Bot(mode, Practice)
    else:
        x, usdt = connect(mode); bot = Bot(mode, lambda s: x); print(f"Connected. Free balance: {usdt:.2f} USDT")
        if mode != "testnet" and not closing:
            print(f"\nREAL MONEY. The bot may invest up to {BUDGET:.0f} USDT in {', '.join(COINS)}.\nIt gives up when it is down {MAX_LOSS:.0f} USDT. A fast crash can lose more than that.\nIt may buy within a minute of starting.")
            if input("Type LIVE to start: ").strip() != "LIVE": return
    bot.close_all() if closing else bot.run()
    lock.close()


def site(): return "live-us" if input("Is your account 1) Binance.com or 2) Binance.US? ").strip() == "2" else "live-com"


def main():
    print("""
Trading bot
 1  Check the rule on past prices
 2  Practice: real prices, pretend money
 3  Binance test account: real orders, fake money
 4  LIVE: real money
 5  Sell everything the bot bought""")
    c = input("Choose 1-5: ").strip()
    if c == "1": check()
    elif c == "2": start("practice")
    elif c == "3": start("testnet")
    elif c == "4": start(site())
    elif c == "5":
        w = input("Which one? 1) Practice 2) Test account 3) Live: ").strip()
        if w in ("1", "2", "3"): start({"1": "practice", "2": "testnet"}.get(w) or site(), closing=True)


if __name__ == "__main__":
    try: main()
    except (Rejected, Unknown) as e: print("\nCould not continue:", e)
    except SystemExit as e: print("\n" + str(e.code or ""))
    except (KeyboardInterrupt, EOFError): print()
    if sys.stdin.isatty():
        try: input("\nPress Enter to close.")
        except (KeyboardInterrupt, EOFError): pass
