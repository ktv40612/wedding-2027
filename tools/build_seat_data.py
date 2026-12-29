#!/usr/bin/env python3
"""把排桌名單轉成 seat-data.js（座位查詢用）。

用法：python3 tools/build_seat_data.py plan.json > seat-data.js
plan.json 是婚禮工作日曆「場地與座位」排桌存檔（tables: {桌號: [姓名…]}），不要放進這個 repo。

輸出檔不含任何姓名：每個姓名先正規化，再算 SHA-256（加固定前綴），只留前 12 碼對應到桌號。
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
    if "夫婦" in base:
        out.add(base.split("夫婦")[0])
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


def main():
    plan = json.load(open(sys.argv[1], encoding="utf8"))
    table_of = {}
    for tid, names in plan["tables"].items():
        for n in names:
            for k in keys_for(n):
                table_of.setdefault(k, [])
                if tid not in table_of[k]:
                    table_of[k].append(tid)
    order = lambda t: (0, 0) if t == "main" else (1, int(t))
    data = {}
    for k, tids in table_of.items():
        h = hashlib.sha256((SALT + k).encode("utf8")).hexdigest()[:12]
        assert h not in data, "hash collision"
        data[h] = ",".join(sorted(tids, key=order))
    multi = {k: v for k, v in table_of.items() if len(v) > 1}
    print("同名在不同桌：", multi if multi else "無", file=sys.stderr)
    print("姓名 %d 筆 → 查詢鍵 %d 個" % (sum(len(v) for v in plan["tables"].values()), len(data)), file=sys.stderr)
    print("// 由 tools/build_seat_data.py 產生，請勿手改。不含姓名，只有雜湊值對桌號。")
    print("window.SEAT_DATA=" + json.dumps(dict(sorted(data.items())), separators=(",", ":")) + ";")
    # 每桌的座位數（推車上的小孩不算）和男女方，畫位置圖用
    meta = {}
    for tid, names in plan["tables"].items():
        lab = plan.get("labels", {}).get(tid, "")
        side = "f" if lab.startswith("女方") else "m" if re.match(r"男方|徐薇英文", lab) else ""
        meta[tid] = [len([n for n in names if "推車" not in n]), side]
    print("window.SEAT_TABLES=" + json.dumps(meta, separators=(",", ":")) + ";")


if __name__ == "__main__":
    main()
