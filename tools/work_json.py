#!/usr/bin/env python3
"""Project pages as JSON.

  extract  <index.html> <slug> <out.json>   read a page's <template id="work-<slug>"> (plus its grid card
                                              and legal note) into a JSON file
  render   <work.json>                        print the <template> HTML that the JSON describes
  check    <index.html> <slug>                extract, render again, and confirm nothing was lost
  apply    <work.json> [site folder]          put the page into index.html (adds or replaces its <template>)
                                              and its legal lines into js/home.js

The JSON follows works/work.schema.json. Text fields are plain text (no HTML); the renderer escapes them.
Media heights are design pixels at 100% (the page multiplies them by --z, as the hand-written page does).
"""
import html, json, re, sys
from bs4 import BeautifulSoup, NavigableString

E = lambda s: html.escape(s, quote=False)
A = lambda s: html.escape(s, quote=True)
CHEV_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
CHEV_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>'
ZPX = re.compile(r"calc\((\d+(?:\.\d+)?)px \* var\(--z, 1\)\)")

def num(v):
    f = float(v); return int(f) if f.is_integer() else f

def txt(el): return el.get_text() if el else None

# ---------------------------------------------------------------- extract
def styles(el):
    out = {}
    for part in (el.get("style") or "").split(";"):
        if ":" in part:
            k, v = part.split(":", 1); out[k.strip()] = v.strip()
    return out

def gap_of(el):
    m = ZPX.fullmatch(styles(el).get("gap", "")); return num(m.group(1)) if m else None

def media(el):
    st = styles(el); cls = el.get("class", [])
    m = {"type": "video" if el.name == "video" else "image", "src": el["src"]}
    if el.name == "video": m["label"] = el.get("aria-label", "")
    else: m["alt"] = el.get("alt", "")
    if "object-position" in st: m["focus"] = st["object-position"]
    if "height" in st: m["height"] = num(ZPX.fullmatch(st["height"]).group(1))
    if "is-wide" in cls: m["wide"] = True
    if "is-contain" in cls: m["contain"] = True
    return m

def kids(el): return [c for c in el.children if not isinstance(c, NavigableString)]

def heading_of(block):
    h = block.find("div", class_="pj-heading", recursive=False)
    if h: return txt(h.find(class_="pj-label")), txt(h.find(class_="pj-h3"))
    return txt(block.find("span", class_="pj-label", recursive=False)), None

def block(el):
    cls = el.get("class", [])
    if "pj-split" in cls:
        st = el.find(class_="pj-stack"); md = [c for c in kids(el) if c is not st][0]
        b = {"type": "split", "label": txt(st.find(class_="pj-label")), "heading": txt(st.find(class_="pj-h3")),
             "body": [txt(p) for p in st.find_all("p", class_="pj-body")], "media": media(md)}
        if "is-rev" in cls: b["reverse"] = True
        return b
    if "pj-retro" in cls:
        cols = []
        for c in kids(el.find(class_="pj-retro-cols")):
            col = {"heading": txt(c.find("h3")), "text": txt(c.find("p"))}
            if c.find("dl"): col["points"] = [{"term": txt(d.find("dt")), "text": txt(d.find("dd"))} for d in kids(c.find("dl"))]
            cols.append(col)
        labels = [txt(s) for s in el.find_all("span", class_="pj-label", recursive=False)]
        return {"type": "retro", "finalsLabel": labels[0], "finals": [{"src": i["src"], "alt": i.get("alt", "")} for i in el.select(".pj-finals img")],
                "label": labels[1], "columns": cols}
    assert "pj-stack-l" in cls, cls
    label, heading = heading_of(el); b = {"label": label}
    if heading is not None: b["heading"] = heading
    g = gap_of(el)
    if g is not None: b["gap"] = g
    body = [c for c in kids(el) if "pj-heading" not in c.get("class", []) and "pj-label" not in c.get("class", [])]
    k = body[0]; kc = k.get("class", [])
    if "--n" in styles(k): b["columns"] = int(styles(k)["--n"])
    if "pj-stats" in kc:
        b["type"] = "stats"; b["items"] = [{"value": txt(d.find("b")), "text": txt(d.find("span"))} for d in kids(k)]
    elif "pj-cards" in kc:
        b["type"] = "cards"; b["items"] = [{"title": txt(d.find("b")), "text": txt(d.find("span"))} for d in kids(k)]
    elif "pj-steps" in kc:
        b["type"] = "steps"; b["items"] = [{"title": txt(d.find("b")), "text": txt(d.find("span"))} for d in kids(k)]
        assert [txt(d.find("i")) for d in kids(k)] == [f"{n:02d}" for n in range(1, len(kids(k)) + 1)]
        if len(body) > 1: b["strip"] = [media(m) for m in kids(body[1])]
    elif "pj-table" in kc:
        rows = [[txt(s) for s in kids(r)] for r in kids(k)]
        b["type"] = "table"; b["header"] = rows[0]; b["rows"] = rows[1:]
    elif "pj-tech" in kc:
        b["type"] = "tech"; b["items"] = []
        for d in kids(k):
            pair = d.find(class_="pj-pair")
            it = {"value": txt(d.find("b")), "title": txt(d.find("strong")), "text": txt(d.find("span", recursive=False)),
                  "media": [media(m) for m in (kids(pair) if pair else d.find_all(["img", "video"], recursive=False))]}
            b["items"].append(it)
    elif "pj-details" in kc:
        b["type"] = "details"; b["items"] = [{"media": media(d.find(["img", "video"])), "title": txt(d.find("b")), "text": txt(d.find("span"))} for d in kids(k)]
    else: raise ValueError(kc)
    return {"type": b.pop("type"), **b}

def extract(index_html, slug):
    soup = BeautifulSoup(open(index_html, encoding="utf8").read(), "html.parser")
    tpl = soup.find("template", id=f"work-{slug}")
    pj = BeautifulSoup(tpl.decode_contents(), "html.parser").find(class_="pj")
    head = pj.find("header", class_="pj-head"); hd = head.find(class_="pj-heading")
    w = {"$schema": "work.schema.json", "version": 1, "slug": slug}
    # grid card: which section shows it, and how its cover reads
    sk = soup.select_one(f'.face--front .cover-sketch[data-slug="{slug}"]')
    panel = sk.find_parent(class_="panel")["class"][1].split("--")[1]
    w["section"] = {"objects": "physical", "interfaces": "digital", "frames": "frames"}[panel]
    art = sk.find_parent("article"); pnl = sk.find_parent(class_="panel"); mk = pnl.find(class_="cover-marker")
    cc = pnl.find(class_="card-client")
    w["card"] = {"slot": soup.select("article.work-card").index(art) + 1,
                 "title": txt(cc.find(class_="cc-title")), "client": txt(cc.find(class_="cc-name")),
                 "highlight": txt(cc.find(class_="cc-hl")), "sketch": sk["src"], "sketchAlt": sk["alt"],
                 "marker": mk["src"] if mk else None}
    if art.get("data-work") == slug: w["card"]["colors"] = [art["data-c1"], art["data-c2"]]
    w["head"] = {"kicker": txt(hd.find(class_="pj-kicker")), "title": txt(hd.find(class_="pj-title")), "lede": txt(hd.find(class_="pj-lede")),
                 "facts": [{"label": txt(k[0]), "value": txt(k[1])} for k in (kids(d) for d in kids(head.find(class_="pj-facts")))],
                 "heroes": [media(m) for m in kids(head.find(class_="pj-heroes"))]}
    g = gap_of(hd)
    if g is not None: w["head"]["gap"] = g
    sw = pj.find("nav", class_="pj-switch")
    if sw: w["switchLabel"] = sw["aria-label"]
    w["parts"] = []
    for sec in pj.find_all("section", class_="pj-part"):
        ph = sec.find(class_="pj-parthead"); pills = ph.find(class_="pj-pills")
        part = {"id": sec["data-part"], "name": txt(ph.find("h2")), "summary": txt(ph.find("p")),
                "role": txt(pills.find(class_="is-role")), "years": txt(pills.find(class_="is-years")),
                "blocks": [block(c) for c in kids(sec) if not set(c.get("class", [])) & {"pj-parthead", "pj-next"}]}
        nx = sec.find(class_="pj-next")
        if nx: part["nextLabel"] = nx.get_text().strip()
        w["parts"].append(part)
    cl = pj.find(class_="pj-close")
    if cl:
        h = cl.find(class_="pj-heading")
        w["close"] = {"label": txt(h.find(class_="pj-label")), "heading": txt(h.find(class_="pj-h3")),
                      "body": [txt(p) for p in cl.find_all("p", class_="pj-body")]}
    js = open(index_html.replace("index.html", "js/home.js"), encoding="utf8").read()
    m = re.search(r'"%s":\s*\[(.*?)\],' % re.escape(slug), js[js.index("const LEGAL"):], re.S)
    if m: w["legal"] = json.loads("[" + m.group(1) + "]")
    return w

# ---------------------------------------------------------------- render
def r_media(m, extra=""):
    cls = "pj-media" + (" is-wide" if m.get("wide") else "") + (" is-contain" if m.get("contain") else "") + extra
    st = []
    if m.get("focus"): st.append(f"object-position: {m['focus']}")
    if m.get("height") is not None: st.append(f"height: calc({m['height']}px * var(--z, 1))")
    style = f' style="{A("; ".join(st))}"' if st else ""
    if m["type"] == "video":
        return (f'<video class="{cls}" src="{A(m["src"])}" aria-label="{A(m.get("label", ""))}" muted loop playsinline controls '
                f'preload="metadata"{style}></video>')
    return f'<img class="{cls}" src="{A(m["src"])}" alt="{A(m.get("alt", ""))}" loading="lazy" decoding="async"{style}>'

def r_heading(label, heading):
    return f'<div class="pj-heading"><span class="pj-label">{E(label)}</span><h3 class="pj-h3">{E(heading)}</h3></div>'

def r_block(b):
    t = b["type"]
    if t == "split":
        body = "".join(f'<p class="pj-body">{E(p)}</p>' for p in b["body"])
        return (f'<div class="pj-split{" is-rev" if b.get("reverse") else ""}">\n        <div class="pj-stack"><span class="pj-label">{E(b["label"])}</span>'
                f'<h3 class="pj-h3">{E(b["heading"])}</h3>{body}</div>\n        {r_media(b["media"])}\n      </div>')
    if t == "retro":
        cols = ""
        for c in b["columns"]:
            dl = ("<dl>" + "".join(f'<div><dt>{E(p["term"])}</dt><dd>{E(p["text"])}</dd></div>' for p in c["points"]) + "</dl>") if c.get("points") else ""
            cols += f'\n          <div><h3>{E(c["heading"])}</h3><p>{E(c["text"])}</p>{dl}</div>'
        fin = "".join(f'<img class="pj-final" src="{A(f["src"])}" alt="{A(f["alt"])}" loading="lazy">' for f in b["finals"])
        return (f'<div class="pj-retro"><span class="pj-label">{E(b["finalsLabel"])}</span><div class="pj-finals" aria-label="{A(b["finalsLabel"])}">{fin}</div>\n'
                f'        <span class="pj-label">{E(b["label"])}</span>\n        <div class="pj-retro-cols">{cols}\n        </div>\n      </div>')
    gap = f' style="gap: calc({b["gap"]}px * var(--z, 1))"' if b.get("gap") is not None else ""
    head = r_heading(b["label"], b["heading"]) if b.get("heading") is not None else f'<span class="pj-label">{E(b["label"])}</span>'
    it = b.get("items", [])
    if t == "stats":
        inner = f'<div class="pj-stats" style="--n: {b.get("columns", len(it))}">' + "".join(f'<div><b>{E(i["value"])}</b><span>{E(i["text"])}</span></div>' for i in it) + "</div>"
    elif t == "cards":
        inner = f'<div class="pj-cards" style="--n: {b.get("columns", len(it))}">' + "".join(f'<div><b>{E(i["title"])}</b><span class="pj-small">{E(i["text"])}</span></div>' for i in it) + "</div>"
    elif t == "steps":
        inner = '<div class="pj-steps">' + "".join(f'<div><i>{n:02d}</i><b>{E(i["title"])}</b><span class="pj-small">{E(i["text"])}</span></div>' for n, i in enumerate(it, 1)) + "</div>"
        if b.get("strip"): inner += '\n        <div class="pj-strip">' + "".join(r_media(m) for m in b["strip"]) + "</div>"
    elif t == "table":
        inner = '<div class="pj-table">' + "".join("<div>" + "".join(f"<span>{E(c)}</span>" for c in row) + "</div>" for row in [b["header"]] + b["rows"]) + "</div>"
    elif t == "tech":
        inner = '<div class="pj-tech">'
        for i in it:
            md = "".join(r_media(m) for m in i["media"])
            if len(i["media"]) > 1: md = f'<div class="pj-pair">{md}</div>'
            inner += f'<div><b>{E(i["value"])}</b><strong>{E(i["title"])}</strong><span>{E(i["text"])}</span>{md}</div>'
        inner += "</div>"
    elif t == "details":
        inner = '<div class="pj-details">' + "".join(f'<div>{r_media(i["media"])}<b>{E(i["title"])}</b><span>{E(i["text"])}</span></div>' for i in it) + "</div>"
    else: raise ValueError(t)
    return f'<div class="pj-stack-l"{gap}>{head}\n        {inner}\n      </div>'

def render(w):
    h = w["head"]
    hg = f' style="gap: calc({h["gap"]}px * var(--z, 1))"' if h.get("gap") is not None else ""
    facts = "".join(f'<div><span>{E(f["label"])}</span><span>{E(f["value"])}</span></div>' for f in h["facts"])
    out = [f'<template id="work-{A(w["slug"])}">', '<div class="pj">', '    <header class="pj-card pj-head">',
           f'      <div class="pj-heading"{hg}><span class="pj-kicker">{E(h["kicker"])}</span><h1 class="pj-title">{E(h["title"])}</h1>',
           f'        <p class="pj-lede">{E(h["lede"])}</p></div>',
           f'      <div class="pj-facts">{facts}</div>',
           f'      <div class="pj-heroes">{"".join(r_media(m) for m in h["heroes"])}</div>', '    </header>']
    parts = w["parts"]; multi = len(parts) > 1
    if multi:
        btns = "".join(f'<button type="button" data-show="{A(p["id"])}" aria-pressed="{"true" if k == 0 else "false"}">{E(p["name"])}</button>' for k, p in enumerate(parts))
        out.append(f'    <nav class="pj-switch" aria-label="{A(w.get("switchLabel", "Choose a part"))}"><div class="pj-switch-track"><span class="pj-switch-thumb" aria-hidden="true"></span>{btns}</div></nav>')
    for k, p in enumerate(parts):
        out.append(f'    <section class="pj-card pj-part" data-part="{A(p["id"])}" aria-label="{A(p["name"])}"{" hidden" if k else ""}>')
        pills = ""
        if p.get("role"): pills += f'<span class="pj-pill is-role">{E(p["role"])}</span>'
        if p.get("years"): pills += f'<span class="pj-pill is-years">{E(p["years"])}</span>'
        out += ['      <div class="pj-parthead">', f'        <div><h2 class="pj-h2">{E(p["name"])}</h2><p>{E(p["summary"])}</p></div>',
                f'        <div class="pj-pills">{pills}</div>', '      </div>']
        out += ["      " + r_block(b) for b in p["blocks"]]
        if multi:
            last = k == len(parts) - 1; to = parts[0] if last else parts[k + 1]
            label = p.get("nextLabel") or (f"Back to {to['name']}" if last else f"Continue to {to['name']}")
            inner = f"{CHEV_L} {E(label)}" if last else f"{E(label)} {CHEV_R}"
            out.append(f'      <div class="pj-next"><button class="pj-btn" type="button" data-go="{A(to["id"])}">{inner}</button></div>')
        out.append("    </section>")
    if w.get("close"):
        c = w["close"]; body = "".join(f'<p class="pj-body">{E(p)}</p>' for p in c["body"])
        out += ['    <div class="pj-card pj-close">', f'      {r_heading(c["label"], c["heading"])}', f"      <div>{body}</div>", "    </div>"]
    out += ["  </div>", "  </template>"]
    return "\n".join(out)

# ---------------------------------------------------------------- check
def canon(fragment):
    def walk(n):
        if isinstance(n, NavigableString):
            s = re.sub(r"\s+", " ", str(n)).strip(); return [s] if s else []
        attrs = {k: (" ".join(v) if isinstance(v, list) else v) for k, v in n.attrs.items()}
        return [(n.name, tuple(sorted(attrs.items())), tuple(x for c in n.children for x in walk(c)))]
    return walk(BeautifulSoup(fragment, "html.parser").find(class_="pj"))

if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "extract":
        w = extract(sys.argv[2], sys.argv[3])
        open(sys.argv[4], "w", encoding="utf8").write(json.dumps(w, ensure_ascii=False, indent=2) + "\n")
    elif cmd == "render":
        print(render(json.load(open(sys.argv[2], encoding="utf8"))))
    elif cmd == "apply":
        import os
        w = json.load(open(sys.argv[2], encoding="utf8")); site = sys.argv[3] if len(sys.argv) > 3 else "."
        ip = os.path.join(site, "index.html"); page = open(ip, encoding="utf8").read(); tpl = "  " + render(w)
        old = re.search(r'  <template id="work-%s">.*?</template>' % re.escape(w["slug"]), page, re.S)
        if old: page = page[:old.start()] + tpl + page[old.end():]
        else:                                    # new pages go after the last work template
            last = list(re.finditer(r'  <template id="work-[^"]+">.*?</template>', page, re.S))[-1]
            page = page[:last.end()] + "\n" + tpl + page[last.end():]
        open(ip, "w", encoding="utf8").write(page)
        jp = os.path.join(site, "js", "home.js"); js = open(jp, encoding="utf8").read()
        at = js.index("const LEGAL = {"); end = js.index("\n  };", at)
        block = js[at:end]; key = json.dumps(w["slug"])
        entry = f'    {key}: {json.dumps(w.get("legal", []), ensure_ascii=False)},'
        lines = [l for l in block.split("\n")]
        # drop an existing entry (it may run over two lines)
        out, skip = [], False
        for l in lines:
            if l.strip().startswith(key + ":"): skip = not l.rstrip().endswith("],"); continue
            if skip: skip = not l.rstrip().endswith("],"); continue
            out.append(l)
        if w.get("legal"): out.append(entry)
        js = js[:at] + "\n".join(out) + js[end:]
        open(jp, "w", encoding="utf8").write(js)
        print(f'{"replaced" if old else "added"} work-{w["slug"]}; legal {"set" if w.get("legal") else "none"}')
    elif cmd == "check":
        soup = BeautifulSoup(open(sys.argv[2], encoding="utf8").read(), "html.parser")
        orig = soup.find("template", id=f"work-{sys.argv[3]}").decode_contents()
        again = render(extract(sys.argv[2], sys.argv[3]))
        a, b = canon(orig), canon(BeautifulSoup(again, "html.parser").find("template").decode_contents())
        print("identical" if a == b else "DIFFERENT"); sys.exit(a != b)
