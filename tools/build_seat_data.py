#!/usr/bin/env python3
"""把排桌名單轉成 seat-data.js（座位查詢用）。

用法：python3 tools/build_seat_data.py plan.json > seat-data.js
plan.json 是婚禮工作日曆「場地與座位」排桌存檔（tables: {桌號: [姓名…]}），不要放進這個 repo。

輸出檔不含任何姓名：每個姓名先正規化，再算 SHA-256（加固定前綴），只留前 12 碼對應到座位通知圖（assets/seat/桌號.jpg；9、17、25、27 桌共用 g.jpg）。
正規化規則要跟 seat.js 的 norm() 一致。
"""
import hashlib, json, re, sys, unicodedata

SALT = "tachenghailey-2027-seat:"
NOT_ALIAS = re.compile(r"女友|男友|素|椅|推車|小孩|老婆|看護")


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return re.sub(r"[\s·・．.\-_,，、'’]+", "", s)


def keys_for(name):
    out = set()
    alias = re.findall(r"（(.*?)）", name)
    base = re.sub(r"（.*?）", "", name).strip()
    base = re.sub(r"[①②③④⑤]+$", "", base).strip()
    base = re.sub(r"\s*\d+$", "", base).strip()          # 「光榮分校 1」→「光榮分校」
    out.add(base)
    for w in ("夫婦", "全家"):          # 「徐○○全家」「○○夫婦」也能用本人姓名查
        if w in base:
            out.add(base.split(w)[0])
    if base.endswith("分校"):
        out.add(base[:-2])
    toks = base.split()
    if len(toks) > 1:
        out.update(toks)
        out.add("".join(reversed(toks)))
    for a in alias:
        if re.fullmatch(r"[一-鿿]{2,4}", a) and not NOT_ALIAS.search(a):
            out.add(a)
    return {k for k in (norm(x) for x in out) if len(k) >= 2}


GROUP = {"9", "17", "25", "27"}   # 徐薇英文分校桌：查到時四桌一起顯示，不指明哪一桌


def given_name(name):
    """三個字的中文姓名 → 後兩個字（只輸入名也查得到）。"""
    base = re.sub(r"（.*?）", "", name).strip()
    return norm(base[1:]) if re.fullmatch(r"[一-鿿]{3}", base) and not NOT_ALIAS.search(base) else None


def main():
    plan = json.load(open(sys.argv[1], encoding="utf8"))
    card = lambda tid: "g" if tid in GROUP else tid
    full, given = {}, {}
    for tid, names in plan["tables"].items():
        for n in names:
            for k in keys_for(n):
                full.setdefault(k, set()).add(card(tid))
            g = given_name(n)
            if g:
                given.setdefault(g, set()).add(card(tid))
    for k, v in given.items():          # 全名優先；只有名的鍵不蓋掉別人的全名
        full.setdefault(k, v)
    data = {}
    for k, cards in full.items():
        h = hashlib.sha256((SALT + k).encode("utf8")).hexdigest()[:12]
        assert h not in data, "hash collision"
        data[h] = next(iter(cards)) if len(cards) == 1 else "?"      # "?"＝不只一位，請對方輸入全名
    print("對到不只一桌、需要輸入全名的鍵：", [k for k, v in full.items() if len(v) != 1] or "無", file=sys.stderr)
    print("姓名 %d 筆 → 查詢鍵 %d 個" % (sum(len(v) for v in plan["tables"].values()), len(data)), file=sys.stderr)
    print("// 由 tools/build_seat_data.py 產生，請勿手改。不含姓名，只有雜湊值對座位通知圖。")
    print("window.SEAT_DATA=" + json.dumps(dict(sorted(data.items())), separators=(",", ":")) + ";")


if __name__ == "__main__":
    main()
