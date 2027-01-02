from pathlib import Path

from trading_team.forwardtest import statement_ingest as si

SAMPLE = """Account - CFD - 45746240

Currency,Balance,Equity,P/L,Margin Level,Used Margin,Free Margin
ZAR,3.46,2.31,-1.15,271.21,0.85,1.46

Report: 2026/01/01 - 2026/12/31
Order ID,State,Symbol,Side,Quantity,Open Date & Time,Close Date & Time,Profit Loss,Open Price,Close Price,Chg. %,Commission,Swap,Stop Loss,Take Profit
125707810,CLOSED,SOLUSD,BUY,10,2026-12-29T21:08:12,2026-12-29T22:12:46,0.21,59.22,59.34,0.203,0.0,-0.02,0.0,0.0
125659689,CLOSED,XAUUSD,BUY,1,2026-12-29T09:07:17,2026-12-29T09:10:16,8.02,3616.785,3617.235,0.012,0.0,0.0,0.0,0.0
125601354,CLOSED,XAUUSD,SELL,1,2026-12-28T14:29:05,2026-12-28T14:29:59,25.32,3593.935,3592.515,-0.04,0.0,0.0,0.0,0.0
"""


def _write(tmp_path: Path, text: str = SAMPLE) -> Path:
    p = tmp_path / "stmt.csv"
    p.write_text(text)
    return p


class TestParse:
    def test_basic_aggregates(self, tmp_path):
        s = si.parse(_write(tmp_path))
        assert s["trades"] == 3
        assert s["symbols"]["XAUUSD"] == 2 and s["symbols"]["SOLUSD"] == 1
        assert s["account_masked"] == "CFD-…240"
        assert s["currency"] == "ZAR"
        assert s["commission_total_zar"] == 0.0
        assert s["solusd_present"] is True
        assert s["xauusd_trades"] == 2

    def test_rollover_hold_detected(self, tmp_path):
        s = si.parse(_write(tmp_path))
        assert s["rollover_holds"] == ["125707810"]     # 21:08 -> 22:12 spans 22:00
        assert s["swap_rows"][0]["swap_zar"] == -0.02

    def test_no_stops_counted(self, tmp_path):
        s = si.parse(_write(tmp_path))
        assert s["no_stop_or_tp"] == 3

    def test_spread_column_flagged_missing(self, tmp_path):
        s = si.parse(_write(tmp_path))
        assert "MISSING" in s["spread_column"]

    def test_html_page_rejected(self, tmp_path):
        p = _write(tmp_path, "<html><body>login error</body></html>")
        assert "error" in si.parse(p)

    def test_empty_file_rejected_by_main(self, tmp_path, capsys):
        p = _write(tmp_path, "")
        assert si.main.__name__ == "main"  # parser itself tolerates; main rejects
        import sys
        sys.argv = ["x", str(p)]
        assert si.main() == 2

    def test_report_written(self, tmp_path):
        out = si.write_report(si.parse(_write(tmp_path)), out_dir=tmp_path)
        assert out.exists() and "CALIBRATION ONLY" in out.read_text()


class TestRolloverHelper:
    def test_boundaries(self):
        from datetime import datetime, timezone
        o = datetime(2026, 12, 27, 21, 30, tzinfo=timezone.utc)
        c = datetime(2026, 12, 27, 22, 30, tzinfo=timezone.utc)
        assert si._crosses_rollover(o, c) is True
        c2 = datetime(2026, 12, 27, 21, 59, tzinfo=timezone.utc)
        assert si._crosses_rollover(o, c2) is False
        o3 = datetime(2026, 12, 27, 23, 0, tzinfo=timezone.utc)
        assert si._crosses_rollover(o3, o3.replace(hour=23, minute=59)) is False
