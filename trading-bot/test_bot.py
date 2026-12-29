"""Runs the bot against a fake Binance server. python3 -m unittest"""
import hashlib, hmac, json, os, tempfile, threading, time, unittest
from decimal import Decimal as D
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock
from urllib.parse import parse_qs, urlsplit
import bot


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def out(self, d, code=200):
        b = json.dumps(d).encode(); self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self): self.go()
    do_POST = do_DELETE = do_GET
    def go(self):
        S = self.server; u = urlsplit(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}; path = u.path.split("/")[-1]
        if path == "time": return self.out({"serverTime": int(time.time() * 1000)})
        if path == "price": return self.out({"price": str(S.price)})
        if path == "klines":
            now = int(time.time() * 1000); n = 55
            return self.out([[now - (n - i) * 864e5, "1", "1", "1", str(100 if i < n - 1 else (110 if S.up else 90)), "1", now - (n - i) * 864e5 + 1] for i in range(n)])
        if path == "exchangeInfo":
            return self.out({"symbols": [{"status": "TRADING", "baseAsset": "SOL", "quoteAsset": "USDT", "orderTypes": ["MARKET", "STOP_LOSS"], "filters": [
                {"filterType": "LOT_SIZE", "stepSize": "0.00100000"}, {"filterType": "PRICE_FILTER", "tickSize": "0.01000000"}, {"filterType": "NOTIONAL", "minNotional": "5"}]}]})
        body, sig = u.query.rsplit("&signature=", 1)
        if self.headers["X-MBX-APIKEY"] != "k" or hmac.new(b"s", body.encode(), hashlib.sha256).hexdigest() != sig: return self.out({"code": -1022, "msg": "bad signature"}, 400)
        if path == "apiRestrictions": return self.out({"enableWithdrawals": S.withdraw, "enableSpotAndMarginTrading": True})
        if path == "account": return self.out({"balances": [{"asset": "USDT", "free": str(S.usdt)}]})
        if path == "myTrades":
            o = next(o for o in S.orders.values() if o["orderId"] == int(q["orderId"]))
            buy = o["side"] == "BUY"; return self.out([{"qty": o["executedQty"], "quoteQty": o["cummulativeQuoteQty"], "commission": str(D(o["executedQty" if buy else "cummulativeQuoteQty"]) / 1000), "commissionAsset": "SOL" if buy else "USDT"}])
        if self.command == "POST":
            if S.reject and q["type"] in S.reject: return self.out({"code": -2010, "msg": "refused"}, 400)
            if S.vanish: S.vanish = False; self.close_connection = True; return
            assert q["newClientOrderId"] not in S.orders
            o = S.orders[q["newClientOrderId"]] = dict(orderId=len(S.orders) + 1, side=q["side"], type=q["type"], status="NEW", executedQty="0", cummulativeQuoteQty="0", want=q.get("quantity"), stopPrice=q.get("stopPrice"))
            if q["type"] == "MARKET": S.do_fill(o, D(q["quantity"]) if "quantity" in q else (D(q["quoteOrderQty"]) / D(str(S.price))).quantize(D("0.001")))
            if S.drop: S.drop = False; self.close_connection = True; return  # accepted, but the answer is lost
            return self.out(o)
        o = S.orders.get(q["origClientOrderId"])
        if self.command == "DELETE":
            if not o or o["status"] != "NEW": return self.out({"code": -2011, "msg": "Unknown order sent."}, 400)
            o["status"] = "CANCELED"; return self.out(o)
        return self.out(o) if o else self.out({"code": -2013, "msg": "Order does not exist."}, 400)


class T(unittest.TestCase):
    def setUp(self):
        S = self.S = ThreadingHTTPServer(("127.0.0.1", 0), Fake); S.daemon_threads = True
        S.orders, S.price, S.up, S.usdt, S.withdraw, S.drop, S.vanish, S.reject = {}, 100.0, True, 100, False, False, False, ()
        def do_fill(o, q): o.update(status="FILLED", executedQty=str(q), cummulativeQuoteQty=str(q * D(str(S.price))))
        S.do_fill = do_fill; threading.Thread(target=S.serve_forever, kwargs={"poll_interval": .02}, daemon=True).start()
        self.url = f"http://127.0.0.1:{S.server_port}"; self.dir = tempfile.TemporaryDirectory()
        for k, v in dict(DATA=self.url, HERE=self.dir.name, COINS=["SOLUSDT"], BUDGET=50.0, MAX_LOSS=10.0, EVERY=0).items():
            p = mock.patch.object(bot, k, v); p.start(); self.addCleanup(p.stop)
        p = mock.patch("builtins.print"); p.start(); self.addCleanup(p.stop)
        self.addCleanup(self.dir.cleanup); self.addCleanup(S.server_close); self.addCleanup(S.shutdown)
    def new(self): return bot.Bot("test", lambda s: bot.Binance(self.url, "k", "s"))
    def kinds(self): return [(o["side"], o["type"], o["status"]) for o in self.S.orders.values()]
    def c(self, b): return b.s["coins"]["SOLUSDT"]

    def test_buy_protect_sell(self):
        b = self.new(); b.round(); b.round()
        self.assertEqual(self.kinds(), [("BUY", "MARKET", "FILLED"), ("SELL", "STOP_LOSS", "NEW")])
        st = list(self.S.orders.values())[1]; self.assertEqual(st["want"], "0.499"); self.assertEqual(st["stopPrice"], "90.09")
        self.S.up = False; self.S.price = 120.0; b.round()
        self.assertEqual(self.kinds()[1:], [("SELL", "STOP_LOSS", "CANCELED"), ("SELL", "MARKET", "FILLED")])
        self.assertAlmostEqual(b.s["realized"], 0.499 * 120 * .999 - 50, places=6)
    def test_lost_answer_never_buys_twice(self):
        b = self.new(); self.S.drop = True; b.round(); self.assertIsNotNone(self.c(b)["pending"])
        b = self.new(); b.round(); self.assertEqual([k[0] for k in self.kinds()], ["BUY", "SELL"]); self.assertIsNotNone(self.c(b)["pos"])
    def test_order_that_never_arrived(self):
        b = self.new(); self.S.vanish = True; b.round(); b.round(); self.assertEqual(self.kinds(), [])
        self.c(b)["pending"]["t"] -= 200; b.round(); b.round(); self.assertEqual(self.kinds()[0][0], "BUY"); self.assertEqual(len(self.kinds()), 2)
    def test_stop_fills_then_waits(self):
        b = self.new(); b.round(); self.S.price = 90.0; self.S.do_fill(list(self.S.orders.values())[1], D("0.499")); b = self.new(); b.round(); b.round()
        self.assertIsNone(self.c(b)["pos"]); self.assertEqual(len(self.kinds()), 2); self.assertLess(b.s["realized"], -5)
        self.S.up = False; b.round(); self.S.up = True; b.round(); self.assertEqual(len(self.kinds()), 4)
    def test_stop_filled_while_selling(self):
        b = self.new(); b.round(); st = list(self.S.orders.values())[1]; real = b.x.cancel
        def race(*a): self.S.do_fill(st, D("0.499")); return real(*a)
        b.x.cancel = race; self.S.up = False; b.round(); self.assertEqual(len(self.kinds()), 2); self.assertIsNone(self.c(b)["pos"])
    def test_refused_stop_uses_price_watch(self):
        self.S.reject = ("STOP_LOSS",); b = self.new(); b.round(); self.assertIsNone(self.c(b)["pos"]["stop_id"])
        self.S.price = 85.0; b.round(); self.assertIsNone(self.c(b)["pos"]); self.assertTrue(self.c(b)["wait"])
    def test_max_loss_halts(self):
        b = self.new(); b.round(); self.S.price = 70.0; b.round(); self.assertTrue(b.s["halted"]); b.run()
        self.assertFalse(b.busy()); n = len(self.kinds()); b = self.new(); b.run(); self.assertEqual(len(self.kinds()), n)
    def test_refused_buy_backs_off(self):
        self.S.reject = ("MARKET",); b = self.new(); b.round(); self.S.reject = (); b.round(); self.assertEqual(self.kinds(), [])
    def test_close_all(self):
        b = self.new(); b.round(); b.close_all(); self.assertFalse(b.busy()); self.assertEqual(self.kinds()[-1], ("SELL", "MARKET", "FILLED"))
    def test_withdraw_key_refused(self):
        self.S.withdraw = True
        with self.assertRaises(SystemExit): bot.Binance(self.url, "k", "s").check_account(True, False)
        self.S.withdraw = False; self.assertEqual(bot.Binance(self.url, "k", "s").check_account(True, False), 100)
    def test_practice_mode(self):
        b = bot.Bot("practice", bot.Practice); b.round(); self.assertIsNotNone(self.c(b)["pos"]); self.S.price = 80.0; b = bot.Bot("practice", bot.Practice); b.round()
        self.assertIsNone(self.c(b)["pos"]); self.assertLess(b.s["realized"], -9); self.assertEqual(self.S.orders, {})
    def test_backtest_no_lookahead(self):
        bars = [(i, 100, 100, 100, 100) for i in range(60)] + [(60, 100, 200, 100, 200), (61, 200, 200, 200, 200)]
        r = bot.backtest(bars, 50, 62); self.assertEqual(r["n"], 1); self.assertLess(r["ret"], 0)


if __name__ == "__main__": unittest.main()
