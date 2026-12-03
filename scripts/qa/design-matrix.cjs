#!/usr/bin/env node
/*
  Visual-QA matrix for the design landing heroes (/a/ and /b/, Hebrew RTL).

  Builds (optionally) a clean copy of sites/design, serves it from a tiny Node static server on
  127.0.0.1, then drives Chromium (Playwright, reduced-motion contexts) through:
    - layout suite:   variant × viewport(6) × font(5) × space(3) × card(4)   (palette/btn = variant defaults)
    - contrast suite: variant × viewport(2) × palette(4) × card(4) × btn(3)  (variant A: every slide 0..3)
  Every state is audited for: horizontal overflow, text outside the viewport, key-block overlaps,
  text-on-text overlaps, clipped text / clipped glyphs, wrapped single-line labels; the contrast suite
  additionally measures WCAG contrast of every text node against the real rendered background
  (screenshot with all text made transparent) and input-border contrast.

  Usage:
    node scripts/qa/design-matrix.cjs --out <dir> [--build] [--dist <dir>] [--suite all|layout|contrast]
         [--concurrency 6] [--variants a,b] [--limit N] [--only <id-regex>] [--no-sheets]
    node scripts/qa/design-matrix.cjs --out <dir> --summary-only     (rebuild summary.md from report.json)

  Outputs in <out>: report.json, summary.md, shots/{layout,full,issues}/..., sheets/*.jpg
  (visual-notes.md in <out>, if present, is appended to summary.md).
*/
"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFileSync, spawnSync } = require("child_process");

function requireGlobal(name) {
  try {
    return require(name);
  } catch (e) {
    const root = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
    return require(path.join(root, name));
  }
}
const { chromium } = requireGlobal("playwright");
const sharp = require("sharp");

// ---------------------------------------------------------------- options
const REPO = path.resolve(__dirname, "../..");
const SITE = path.join(REPO, "sites/design");
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf("--" + name);
  if (i === -1) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith("--") ? true : v;
};
const OUT = path.resolve(opt("out", process.env.QA_OUT || "/tmp/design-qa"));
const DIST = path.resolve(opt("dist", path.join(OUT, "dist")));
const SUITE = opt("suite", "all");
const CONC = Number(opt("concurrency", 6));
const VARIANTS = String(opt("variants", "a,b")).split(",");
const LIMIT = Number(opt("limit", 0));
const ONLY = opt("only", "") ? new RegExp(opt("only", "")) : null;
const DO_BUILD = !!opt("build", false);
const DO_SHEETS = !argv.includes("--no-sheets");

const rel = (p) => path.relative(OUT, p);
const mkdirp = (d) => fs.mkdirSync(d, { recursive: true });

// ---------------------------------------------------------------- matrix
const VP_LAYOUT = ["360x740", "390x844", "768x1024", "1280x720", "1440x900", "1920x1080"];
const VP_CONTRAST = ["390x844", "1440x900"];
const FONTS = ["classic", "modern", "luxe", "editorial", "contemporary"];
const SPACES = ["compact", "regular", "airy"];
const CARDS = ["sharp", "soft", "glass", "elevated"];
const PALETTES = ["ivory", "stone", "sand", "night"];
const BTNS = ["solid", "outline", "pill"];
const SLIDES = [0, 1, 2, 3];
const DEFAULTS = {
  a: { palette: "night", font: "classic", space: "regular", card: "glass", btn: "solid" },
  b: { palette: "ivory", font: "modern", space: "regular", card: "sharp", btn: "solid" },
};
// sheets: the most at-risk states
const SHEET_VPS = ["360x740", "768x1024", "1280x720", "1920x1080"];
const SHEET_FONTS = ["luxe", "editorial", "contemporary"];
const SHEET_SPACES = ["compact", "airy"];

const KEYS = {
  a: [".ha-top .logo", ".ha-top-wa", ".ha-top-link", ".ha-eyebrow", "#ha-title", ".ha-sub", ".ha-card", ".ha-trust", ".ha-caption", ".ha-dots", ".ha-pause"],
  b: [".hb-top .logo", ".hb-nav", ".hb-eyebrow", "#hb-title", ".hb-tabs", ".hb-frame", ".hb-form", ".hb-sub", ".hb-trust", ".hb-caption"],
};
// elements whose text is meant to stay on one line
const WRAP_SEL = [
  ".btn", ".wa-btn", ".hb-tab", ".ha-top-link", ".hb-nav > a", ".lf-field > label", ".ha-eyebrow", ".hb-eyebrow",
  ".ha-caption", ".hb-caption", ".hb-count", ".ha-count", ".ha-or", ".hb-alt > span",
].join(",");
const WRAP_SOFT_SEL = ".ha-trust li, .hb-trust li"; // reported as minor
const CLIPY_SEL = ".ha-title .m, .hb-title .m";

const vpObj = (k) => {
  const [w, h] = k.split("x").map(Number);
  return { width: w, height: h };
};

function buildStates() {
  const states = [];
  if (SUITE === "all" || SUITE === "layout")
    for (const v of VARIANTS)
      for (const vp of VP_LAYOUT)
        for (const font of FONTS)
          for (const space of SPACES)
            for (const card of CARDS) {
              const design = { ...DEFAULTS[v], font, space, card };
              states.push({ id: `L-${v}-${vp}-${font}-${space}-${card}`, suite: "layout", variant: v, vp, design, combo: { vp, font, space, card } });
            }
  if (SUITE === "all" || SUITE === "contrast")
    for (const v of VARIANTS)
      for (const vp of VP_CONTRAST)
        for (const palette of PALETTES)
          for (const card of CARDS)
            for (const btn of BTNS) {
              const design = { ...DEFAULTS[v], palette, card, btn };
              states.push({ id: `C-${v}-${vp}-${palette}-${card}-${btn}`, suite: "contrast", variant: v, vp, design, combo: { vp, palette, card, btn } });
            }
  const sel = ONLY ? states.filter((s) => ONLY.test(s.id)) : states;
  return LIMIT ? sel.slice(0, LIMIT) : sel;
}

// ---------------------------------------------------------------- build + server
function build() {
  for (let attempt = 1; attempt <= 4; attempt++) {
    console.log(`[build] attempt ${attempt}: astro build --outDir ${DIST}`);
    const r = spawnSync("npx", ["astro", "build", "--outDir", DIST], {
      cwd: SITE,
      env: { ...process.env, SITE_URL: "http://localhost" },
      encoding: "utf8",
    });
    if (r.status === 0) return;
    console.log((r.stdout || "").slice(-1500) + (r.stderr || "").slice(-1500));
    if (attempt < 4) {
      console.log("[build] failed (concurrent edits?) - retrying in 60 s");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60000);
    }
  }
  throw new Error("astro build failed 4 times");
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon",
  ".txt": "text/plain", ".xml": "application/xml",
};
function startServer(root) {
  const server = http.createServer((req, res) => {
    let p;
    try {
      p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    let f = path.join(root, path.normalize(p));
    if (!f.startsWith(root)) return res.writeHead(403).end();
    fs.stat(f, (err, st) => {
      if (!err && st.isDirectory()) f = path.join(f, "index.html");
      fs.readFile(f, (err2, buf) => {
        if (err2) return res.writeHead(404, { "content-type": "text/plain" }).end("not found");
        res.writeHead(200, { "content-type": MIME[path.extname(f).toLowerCase()] || "application/octet-stream", "cache-control": "public, max-age=3600" });
        res.end(buf);
      });
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// ---------------------------------------------------------------- in-page audit (runs in the browser)
function pageAudit(o) {
  const W = innerWidth, SX = scrollX, SY = scrollY;
  const de = document.documentElement;
  const issues = [];
  const r1 = (v) => Math.round(v * 10) / 10;
  const P = (r) => [r1(r.left + SX), r1(r.top + SY), r1(r.right - r.left), r1(r.bottom - r.top)];
  const csMap = new Map();
  const cs = (el) => {
    let c = csMap.get(el);
    if (!c) csMap.set(el, (c = getComputedStyle(el)));
    return c;
  };
  const SIG = /^(ha|hb|lf|btn|wa|logo)(-|$)/;
  function descr(el) {
    const parts = [];
    let e = el;
    for (let i = 0; e && e !== document.body && i < 4; i++, e = e.parentElement) {
      let s = e.tagName.toLowerCase();
      if (e.id) {
        parts.unshift(s + "#" + e.id);
        break;
      }
      const cls = [...e.classList].filter((c) => !c.startsWith("astro-"));
      if (cls.length) s += "." + cls.slice(0, 2).join(".");
      if (e.parentElement) {
        const twins = [...e.parentElement.children].filter((x) => x.tagName === e.tagName && x.className === e.className);
        if (twins.length > 1) s += `:nth-of-type(${[...e.parentElement.children].filter((x) => x.tagName === e.tagName).indexOf(e) + 1})`;
      }
      parts.unshift(s);
      if (cls.some((c) => SIG.test(c))) break;
    }
    return parts.join(" > ");
  }
  const hid = new Map();
  function isHidden(el) {
    if (hid.has(el)) return hid.get(el);
    let h = false;
    if (el.closest("template,script,style,noscript,.skip-link")) h = true;
    else if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) h = true;
    else
      for (let a = el; a && a !== de; a = a.parentElement) {
        const c = cs(a);
        if (c.overflowX !== "visible" || c.overflowY !== "visible" || (c.clip && c.clip !== "auto")) {
          const r = a.getBoundingClientRect();
          if (r.width <= 2 || r.height <= 2) {
            h = true;
            break;
          }
        }
      }
    hid.set(el, h);
    return h;
  }
  // padding-box clip rects of every clipping ancestor
  function clipBoxes(el) {
    const out = [];
    for (let a = el.parentElement ? el : null; a && a !== de; a = a.parentElement) {
      const c = cs(a);
      if (c.overflowX === "visible" && c.overflowY === "visible") continue;
      const r = a.getBoundingClientRect();
      out.push({
        el: a,
        x: c.overflowX !== "visible",
        y: c.overflowY !== "visible",
        l: r.left + parseFloat(c.borderLeftWidth),
        r: r.right - parseFloat(c.borderRightWidth),
        t: r.top + parseFloat(c.borderTopWidth),
        b: r.bottom - parseFloat(c.borderBottomWidth),
      });
    }
    return out;
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = 4;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  function rgba(str) {
    let m = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4]];
    m = str.match(/^color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([\d.e]+))?\s*\)$/);
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]];
    ctx.clearRect(0, 0, 4, 4);
    ctx.fillStyle = "#000";
    ctx.fillStyle = str;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  }
  const snippet = (s) => s.replace(/\s+/g, " ").trim().slice(0, 40);

  // ---- collect visible text nodes, split into lines (per-character ranges), with ink boxes
  const items = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const rg = document.createRange();
  for (let n; (n = tw.nextNode()); ) {
    const txt = n.nodeValue;
    if (!txt.trim()) continue;
    const el = n.parentElement;
    if (!el || isHidden(el)) continue;
    const c = cs(el);
    const lines = [];
    for (let i = 0; i < txt.length; i++) {
      rg.setStart(n, i);
      rg.setEnd(n, i + 1);
      const rs = rg.getClientRects();
      if (!rs.length || (rs[0].width === 0 && rs[0].height === 0)) continue;
      const r = rs[0];
      let L = lines[lines.length - 1];
      const cy = (r.top + r.bottom) / 2;
      if (!L || Math.abs(cy - (L.t + L.b) / 2) > r.height * 0.5) {
        if (/\s/.test(txt[i])) continue;
        L = { l: r.left, r: r.right, t: r.top, b: r.bottom, text: "" };
        lines.push(L);
      }
      L.text += txt[i];
      if (/\s/.test(txt[i])) continue; // do not let trailing spaces widen the box
      L.l = Math.min(L.l, r.left);
      L.r = Math.max(L.r, r.right);
      L.t = Math.min(L.t, r.top);
      L.b = Math.max(L.b, r.bottom);
    }
    if (!lines.length) continue;
    ctx.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    for (const L of lines) {
      // Chrome's text range rects are line-height boxes; the content area (ascent+descent) is centred in them
      // (half-leading), so baseline = top + (h - (A + D)) / 2 + A.
      const m = ctx.measureText(L.text.trim());
      const A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
      const base = L.t + (L.b - L.t - (A + D)) / 2 + A;
      L.it = base - m.actualBoundingBoxAscent; // ink top
      L.ib = base + m.actualBoundingBoxDescent; // ink bottom
    }
    let op = 1;
    for (let a = el; a && a !== de; a = a.parentElement) op *= parseFloat(cs(a).opacity);
    const fs = parseFloat(c.fontSize), fw = parseFloat(c.fontWeight) || 400;
    // Range rects of text are font content areas (ascent+descent). With a tight line-height (display titles use
    // 1.02-1.08) consecutive lines' content areas overlap by design, so the layout-overlap test uses the line box:
    // the content area shrunk to the computed line-height around the same centre (CSS half-leading).
    const lhc = parseFloat(c.lineHeight);
    const boxes = lines.map((L) => {
      const h = L.b - L.t, cy = (L.t + L.b) / 2;
      const lh = Number.isFinite(lhc) && lhc < h ? lhc : h;
      return { l: L.l, r: L.r, t: cy - lh / 2, b: cy + lh / 2 };
    });
    items.push({ el, n, lines, boxes, c, fs, fw, op, key: descr(el), text: snippet(txt), clips: clipBoxes(el) });
  }

  // ---- a) horizontal overflow of the document
  if (de.scrollWidth > W + 1) {
    const culprits = [];
    for (const el of document.querySelectorAll("body *")) {
      if (isHidden(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > W + 1 || r.left < -1) && !clipBoxes(el.parentElement || el).some((b) => b.x)) culprits.push({ key: descr(el), over: r1(Math.max(r.right - W, -r.left)), rect: P(r) });
    }
    culprits.sort((x, y) => y.over - x.over);
    issues.push({ type: "h-overflow", key: culprits[0] ? culprits[0].key : "document", value: de.scrollWidth - W, detail: `scrollWidth ${de.scrollWidth} > innerWidth ${W}`, culprits: culprits.slice(0, 5), rects: culprits.slice(0, 3).map((c) => c.rect) });
  }

  // ---- b) text outside the viewport horizontally
  for (const it of items) {
    let worst = 0, rects = [];
    for (const L of it.lines) {
      const over = Math.max(-L.l, L.r - W);
      if (over > 1) {
        worst = Math.max(worst, over);
        rects.push(P({ left: L.l, right: L.r, top: L.t, bottom: L.b }));
      }
    }
    if (worst) issues.push({ type: "text-offscreen", key: it.key, value: r1(worst), detail: `text extends ${r1(worst)}px outside the viewport: "${it.text}"`, rects });
  }

  // ---- c) key block overlaps
  const blocks = [];
  for (const sel of o.keys) {
    const el = [...document.querySelectorAll(sel)].find((e) => !isHidden(e) && e.getBoundingClientRect().width > 0);
    if (el) blocks.push({ sel, el, r: el.getBoundingClientRect() });
  }
  for (let i = 0; i < blocks.length; i++)
    for (let j = i + 1; j < blocks.length; j++) {
      const A = blocks[i], B = blocks[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const ix = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
      const iy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
      if (ix > 4 && iy > 4)
        issues.push({ type: "block-overlap", key: `${A.sel} ∩ ${B.sel}`, value: r1(ix * iy), detail: `${A.sel} and ${B.sel} overlap by ${r1(ix)}×${r1(iy)}px`, rects: [P(A.r), P(B.r)] });
    }

  // ---- d) text-on-text overlap between non-nested elements:
  //      major = their text (line) rects intersect > 15% of the smaller one;
  //      minor = only their glyph ink boxes collide > 15% (e.g. descenders of one line into the next element)
  const box = (L) => L;
  const ink = (L) => ({ l: L.l, r: L.r, t: L.it, b: L.ib });
  const overlapF = (A, B, f) => {
    let best = 0, ra = null, rb = null;
    const la = f === box ? A.boxes : A.lines, lb = f === box ? B.boxes : B.lines;
    for (const La of la)
      for (const Lb of lb) {
        const a = f(La), b = f(Lb);
        const ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (ix <= 0 || iy <= 0) continue;
        const small = Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t));
        const q = (ix * iy) / small;
        if (q > best) (best = q), (ra = a), (rb = b);
      }
    return { best, ra, rb };
  };
  const seenPair = new Set();
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      const A = items[i], B = items[j];
      if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const pk = A.key + "|" + B.key;
      if (seenPair.has(pk)) continue;
      let o = overlapF(A, B, box), minor = false;
      if (o.best <= 0.15) (o = overlapF(A, B, ink)), (minor = true);
      if (o.best > 0.15) {
        seenPair.add(pk);
        issues.push({ type: "text-overlap", sub: minor ? "ink" : "box", minor, key: `${A.key} ⇄ ${B.key}`, value: Math.round(o.best * 100), detail: `"${A.text}" and "${B.text}" ${minor ? "glyph ink boxes collide" : "text boxes overlap"} (${Math.round(o.best * 100)}% of the smaller line)`, rects: [P({ left: o.ra.l, right: o.ra.r, top: o.ra.t, bottom: o.ra.b }), P({ left: o.rb.l, right: o.rb.r, top: o.rb.t, bottom: o.rb.b })] });
      }
    }

  // ---- e) clipped text: overflow containers, clipped glyphs, unintended wrapping
  for (const el of document.querySelectorAll("body *")) {
    const c = cs(el);
    if (c.overflowX === "visible" && c.overflowY === "visible") continue;
    if (isHidden(el) || !items.some((it) => el.contains(it.el))) continue;
    if (el.scrollWidth > el.clientWidth + 1) issues.push({ type: "clip", sub: "scrollWidth", key: descr(el), value: el.scrollWidth - el.clientWidth, detail: `overflow:${c.overflowX} box clips ${el.scrollWidth - el.clientWidth}px of content horizontally`, rects: [P(el.getBoundingClientRect())] });
    // scrollHeight counts the font's content area, not ink: reported as minor; the pixel test (node side) decides
    if (el.matches(o.clipYSel) && el.scrollHeight > el.clientHeight + 2) issues.push({ type: "clip", sub: "scrollHeight", minor: true, key: descr(el), value: el.scrollHeight - el.clientHeight, detail: `title line box: scrollHeight ${el.scrollHeight} > clientHeight ${el.clientHeight} (+${el.scrollHeight - el.clientHeight}px content-area overflow; ink clipping is decided by the pixel test)`, rects: [P(el.getBoundingClientRect())] });
  }
  for (const it of items) {
    let worst = null;
    for (const L of it.lines)
      for (const b of it.clips) {
        if (b.el.matches(o.clipYSel)) continue; // title lines: pixel test is authoritative
        const over = Math.max(b.x ? b.l - L.l : 0, b.x ? L.r - b.r : 0, b.y ? b.t - L.it : 0, b.y ? L.ib - b.b : 0);
        if (over > 1 && (!worst || over > worst.over)) worst = { over, by: descr(b.el), L };
      }
    if (worst) issues.push({ type: "clip", sub: "glyphs", key: it.key, value: r1(worst.over), detail: `glyphs of "${it.text}" cut by ${r1(worst.over)}px at the edge of ${worst.by}`, rects: [P({ left: worst.L.l, right: worst.L.r, top: worst.L.it, bottom: worst.L.ib })] });
  }
  function wrapCheck(sel, minor) {
    for (const el of document.querySelectorAll(sel)) {
      if (isHidden(el)) continue;
      const ls = items.filter((it) => el.contains(it.el)).flatMap((it) => it.lines);
      if (!ls.length) continue;
      const centers = [];
      for (const L of ls) {
        const cy = (L.t + L.b) / 2;
        if (!centers.some((y) => Math.abs(y - cy) < (L.b - L.t) * 0.5)) centers.push(cy);
      }
      const top = Math.min(...ls.map((L) => L.t)), bot = Math.max(...ls.map((L) => L.b));
      const lhRaw = parseFloat(cs(el).lineHeight);
      const lh = Number.isFinite(lhRaw) ? lhRaw : Math.max(...ls.map((L) => L.b - L.t));
      if (centers.length > 1 && bot - top > 1.6 * lh)
        issues.push({ type: "wrap", minor: !!minor, key: descr(el), value: centers.length, detail: `text wraps to ${centers.length} lines (${r1(bot - top)}px tall, line-height ${r1(lh)}px): "${snippet(el.textContent)}"`, rects: [P(el.getBoundingClientRect())] });
    }
  }
  wrapCheck(o.wrapSel, false);
  wrapCheck(o.wrapSoftSel, true);

  // ---- data for contrast (node side samples the screenshot)
  const contrast = [];
  for (const it of items) {
    if (it.el.closest(".logo")) continue; // logotypes are exempt (WCAG 1.4.3)
    const rects = [];
    for (const L of it.lines) {
      // sample the background where the glyphs actually are: the ink box (bounded by the content area)
      let l = L.l, r = L.r, t = Math.max(L.t, L.it), b = Math.min(L.b, L.ib);
      for (const cb of it.clips) {
        if (cb.x) (l = Math.max(l, cb.l)), (r = Math.min(r, cb.r));
        if (cb.y) (t = Math.max(t, cb.t)), (b = Math.min(b, cb.b));
      }
      if (r - l >= 1 && b - t >= 1) rects.push(P({ left: l, right: r, top: t, bottom: b }));
    }
    if (!rects.length) continue;
    const large = it.fs >= 24 || (it.fs >= 18.66 && it.fw >= 600);
    contrast.push({ key: it.key, text: it.text, color: rgba(it.c.color), op: it.op, fs: it.fs, fw: it.fw, large, rects });
  }
  const inputs = [];
  for (const el of document.querySelectorAll("input")) {
    if (isHidden(el) || !/^(text|tel|email)$/.test(el.type)) continue;
    const c = cs(el);
    inputs.push({ key: descr(el), rect: P(el.getBoundingClientRect()), bw: parseFloat(c.borderTopWidth), radius: parseFloat(c.borderTopLeftRadius) || 0, color: rgba(c.borderTopColor) });
  }

  // ---- meta: are the intended fonts really in use?
  const title = document.querySelector("#ha-title, #hb-title");
  const tc = title && cs(title);
  const fam = tc ? tc.fontFamily.split(",")[0].trim() : "";
  const fontsOk = tc ? document.fonts.check(`${tc.fontWeight} 40px ${fam}`, "עברית") : null;
  const attrs = {};
  for (const k of ["palette", "font", "space", "card", "btn"]) attrs[k] = de.getAttribute("data-" + k);
  return {
    issues: issues.map((x) => ({ ...x, severity: x.minor ? "minor" : "major" })),
    contrast,
    inputs,
    meta: { scrollWidth: de.scrollWidth, innerWidth: W, docHeight: de.scrollHeight, titleFont: fam, fontsOk, attrs, nText: items.length },
  };
}

// ---------------------------------------------------------------- contrast maths (node side)
const LIN = new Float64Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
});
const linF = (v) => {
  const c = Math.min(255, Math.max(0, v)) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lumF = (r, g, b) => 0.2126 * linF(r) + 0.7152 * linF(g) + 0.0722 * linF(b);
const lumI = (r, g, b) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
const ratio = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

async function decode(png) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, w: info.width, h: info.height, ch: info.channels };
}
const pix = (img, x, y) => {
  const i = (y * img.w + x) * img.ch;
  return [img.px[i], img.px[i + 1], img.px[i + 2]];
};
function medianColor(cols) {
  if (!cols.length) return null;
  return [0, 1, 2].map((k) => {
    const s = cols.map((c) => c[k]).sort((a, b) => a - b);
    return s[s.length >> 1];
  });
}

function contrastIssues(img, data) {
  const issues = [];
  const measured = [];
  for (const t of data.contrast) {
    const a = Math.max(0, Math.min(1, t.color[3] * t.op));
    const vals = [];
    const bgs = [];
    for (const [x, y, w, h] of t.rects) {
      const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
      const x1 = Math.min(img.w, Math.ceil(x + w)), y1 = Math.min(img.h, Math.ceil(y + h));
      if (x1 <= x0 || y1 <= y0) continue;
      const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 160)));
      for (let yy = y0; yy < y1; yy += step)
        for (let xx = x0; xx < x1; xx += step) {
          const bg = pix(img, xx, yy);
          const fr = t.color[0] * a + bg[0] * (1 - a), fg = t.color[1] * a + bg[1] * (1 - a), fb = t.color[2] * a + bg[2] * (1 - a);
          vals.push(ratio(lumF(fr, fg, fb), lumI(bg[0], bg[1], bg[2])));
          bgs.push(bg);
        }
    }
    if (!vals.length) continue;
    const sorted = vals.slice().sort((p, q) => p - q);
    const p10 = sorted[Math.floor(0.1 * (sorted.length - 1))];
    const thr = t.large ? 3 : 4.5;
    const rec = { key: t.key, text: t.text, p10: +p10.toFixed(2), min: +sorted[0].toFixed(2), median: +sorted[sorted.length >> 1].toFixed(2), thr, fs: t.fs, fw: t.fw, fg: hex(t.color) + (a < 1 ? ` α${a.toFixed(2)}` : ""), bg: hex(medianColor(bgs)), n: vals.length };
    measured.push(rec);
    if (p10 < thr)
      issues.push({ type: "contrast", severity: "major", key: t.key, value: rec.p10, detail: `contrast p10 ${rec.p10} (min ${rec.min}, median ${rec.median}) < ${thr} — ${t.fs}px/${t.fw} fg ${rec.fg} on ~${rec.bg}: "${t.text}"`, rects: t.rects, m: rec });
  }
  // input borders: rendered border pixels vs the field inside (and vs the surrounding surface)
  for (const inp of data.inputs) {
    const [x, y, w, h] = inp.rect;
    const m = Math.max(12, inp.radius + 4);
    const xs = [];
    for (let xx = Math.ceil(x + m); xx < Math.floor(x + w - m); xx += 3) xs.push(xx);
    const rowMed = (yy) => (yy < 0 || yy >= img.h ? null : medianColor(xs.filter((xx) => xx >= 0 && xx < img.w).map((xx) => pix(img, xx, yy))));
    const inside = medianColor(
      [Math.round(y + h / 2) - 4, Math.round(y + h / 2), Math.round(y + h / 2) + 4].flatMap((yy) => xs.map((xx) => pix(img, xx, yy))),
    );
    const outside = medianColor([rowMed(Math.floor(y) - 3), rowMed(Math.ceil(y + h) + 2)].filter(Boolean));
    if (!inside || !xs.length) continue;
    const Lin = lumI(...inside);
    const cand = (rows) => rows.map(rowMed).filter(Boolean).sort((p, q) => ratio(lumI(...q), Lin) - ratio(lumI(...p), Lin))[0];
    const top = cand([Math.floor(y), Math.floor(y) + 1]);
    const bot = cand([Math.ceil(y + h) - 1, Math.ceil(y + h) - 2]);
    const sides = [top, bot].filter(Boolean);
    if (!sides.length) continue;
    const vsField = Math.min(...sides.map((c) => ratio(lumI(...c), Lin)));
    const border = sides.sort((p, q) => ratio(lumI(...p), Lin) - ratio(lumI(...q), Lin))[0];
    const vsOut = outside ? ratio(lumI(...border), lumI(...outside)) : null;
    const rec = { key: inp.key, border: hex(border), field: hex(inside), outside: outside && hex(outside), vsField: +vsField.toFixed(2), vsOutside: vsOut && +vsOut.toFixed(2), css: hex(inp.color) + ` α${inp.color[3].toFixed(2)}` };
    measured.push({ input: true, ...rec });
    if (vsField < 3) issues.push({ type: "input-border", severity: "major", key: inp.key, value: rec.vsField, detail: `input border ${rec.border} vs field ${rec.field}: ${rec.vsField} < 3`, rects: [inp.rect], m: rec });
    if (vsOut !== null && vsOut < 3) issues.push({ type: "input-border-surround", severity: "minor", key: inp.key, value: rec.vsOutside, detail: `input border ${rec.border} vs surrounding ${rec.outside}: ${rec.vsOutside} < 3`, rects: [inp.rect], m: rec });
  }
  return { issues, measured };
}

// ---------------------------------------------------------------- screenshots
const TYPE_COLOR = { contrast: "#ff7a00", "input-border": "#ff7a00", "input-border-surround": "#ffb000", wrap: "#b000ff", clip: "#ff00a8", "text-overlap": "#ff0000", "block-overlap": "#ff0000", "text-offscreen": "#00a2ff", "h-overflow": "#00a2ff", "dot-blocked": "#ff0000" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function annotate(png, issues, file) {
  const meta = await sharp(png).metadata();
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${meta.width}" height="${meta.height}">`;
  issues.forEach((is, k) => {
    const col = TYPE_COLOR[is.type] || "#ff0000";
    (is.rects || []).slice(0, 4).forEach((r, j) => {
      const [x, y, w, h] = r;
      svg += `<rect x="${x - 2}" y="${y - 2}" width="${w + 4}" height="${h + 4}" fill="none" stroke="${col}" stroke-width="2"/>`;
      if (j === 0) {
        const label = `${k + 1}:${is.type}${is.type === "contrast" || is.type.startsWith("input") ? " " + is.value : ""}`;
        const ly = Math.max(12, y - 4);
        svg += `<rect x="${x - 2}" y="${ly - 11}" width="${label.length * 6.2 + 6}" height="13" fill="${col}"/><text x="${x + 1}" y="${ly}" font-family="DejaVu Sans, sans-serif" font-size="10" fill="#fff">${esc(label)}</text>`;
      }
    });
  });
  svg += "</svg>";
  mkdirp(path.dirname(file));
  await sharp(png).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).jpeg({ quality: 80 }).toFile(file);
}

// ---------------------------------------------------------------- state runner
let baseURL = "";
const shotDir = path.join(OUT, "shots");
const atRisk = (s) => s.suite === "layout" && SHEET_VPS.includes(s.vp) && SHEET_FONTS.includes(s.design.font) && SHEET_SPACES.includes(s.design.space);

async function settle(page, design) {
  await page.evaluate((d) => {
    const h = document.documentElement;
    for (const k in d) h.setAttribute("data-" + k, d[k]);
    void document.body.offsetHeight; // style + layout so the new fonts start loading
  }, design);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => ((i.onload = i.onerror = r), setTimeout(r, 4000)))),
    );
  });
  await page.waitForTimeout(400);
}

const auditArgs = (v) => ({ keys: KEYS[v], wrapSel: WRAP_SEL, wrapSoftSel: WRAP_SOFT_SEL, clipYSel: CLIPY_SEL });

// Title glyph clipping, decided by pixels: shoot the title, release the `.m` overflow clip, shoot again, diff.
// Every changed pixel is glyph ink that the line mask hides from visitors.
async function titleClipCheck(page) {
  const info = await page.evaluate((sel) => {
    const h = document.querySelector("#ha-title, #hb-title");
    if (!h) return null;
    const r = h.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(h).fontSize);
    const ms = [...h.querySelectorAll(":scope > .m")].map((m, i) => {
      const q = m.getBoundingClientRect();
      return { i, key: `h1#${h.id} > span.m:nth-of-type(${i + 1})`, text: m.textContent.trim(), t: q.top + scrollY, b: q.bottom + scrollY, l: q.left + scrollX, r: q.right + scrollX };
    });
    const pad = Math.round(fs * 0.6);
    const x = Math.max(0, Math.floor(r.left + scrollX - 12)), y = Math.max(0, Math.floor(r.top + scrollY - pad));
    const w = Math.min(document.documentElement.scrollWidth - x, Math.ceil(r.width + 24)), hh = Math.ceil(r.height + 2 * pad);
    return { clip: { x, y, width: w, height: hh }, ms };
  }, CLIPY_SEL);
  if (!info || info.clip.width < 2 || info.clip.height < 2) return [];
  // text-shadows are clipped by the mask too; switch them off so only glyph ink is compared
  const st0 = await page.addStyleTag({ content: `#ha-title,#ha-title *,#hb-title,#hb-title *{text-shadow:none!important}` });
  const a = await page.screenshot({ clip: info.clip, type: "png" });
  const st = await page.addStyleTag({ content: `${CLIPY_SEL}{overflow:visible!important}` });
  const b = await page.screenshot({ clip: info.clip, type: "png" });
  await st.evaluate((n) => n.remove());
  await st0.evaluate((n) => n.remove());
  const [A, B] = await Promise.all([decode(a), decode(b)]);
  if (A.w !== B.w || A.h !== B.h) return [];
  const per = info.ms.map(() => ({ n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 }));
  for (let y = 0; y < A.h; y++)
    for (let x = 0; x < A.w; x++) {
      const i = (y * A.w + x) * A.ch;
      if (Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2])) < 48) continue;
      const py = y + info.clip.y, px = x + info.clip.x;
      // the clipped glyph belongs to the nearest line mask that does NOT contain this pixel
      let best = -1, bd = 1e9;
      info.ms.forEach((m, k) => {
        if (py >= m.t && py < m.b) return;
        const d = py < m.t ? m.t - py : py - m.b;
        if (d < bd) (bd = d), (best = k);
      });
      if (best < 0) continue;
      const p = per[best];
      p.n++;
      p.x0 = Math.min(p.x0, px), p.y0 = Math.min(p.y0, py), p.x1 = Math.max(p.x1, px), p.y1 = Math.max(p.y1, py);
    }
  const out = [];
  per.forEach((p, k) => {
    if (p.n < 6) return;
    const m = info.ms[k];
    const side = p.y1 >= m.b ? "bottom" : "top";
    out.push({ type: "clip", sub: "glyphs", severity: "major", key: m.key, value: p.n, detail: `title line "${m.text}": ${p.n} px of glyph ink hidden by the line mask (${side} edge, ${Math.round(side === "bottom" ? p.y1 + 1 - m.b : m.t - p.y0)}px deep)`, rects: [[p.x0, p.y0, p.x1 - p.x0 + 1, p.y1 - p.y0 + 1]] });
  });
  return out;
}

async function runState(page, s, errors) {
  const res = { id: s.id, suite: s.suite, variant: s.variant, vp: s.vp, design: s.design, combo: s.combo, runs: [] };
  await page.setViewportSize(vpObj(s.vp));
  errors.length = 0;
  await page.goto(`${baseURL}/${s.variant}/`, { waitUntil: "load", timeout: 30000 });
  await settle(page, s.design);

  if (s.suite === "layout") {
    const data = await page.evaluate(pageAudit, auditArgs(s.variant));
    const tclip = await titleClipCheck(page);
    const png = await page.screenshot({ fullPage: true, type: "png" });
    const issues = data.issues.concat(tclip, errors.map((e) => ({ type: "js-error", severity: "major", key: "console", value: 1, detail: e })));
    const run = { slide: null, meta: data.meta, issues: issues.map(stripIssue) };
    const base = `${s.variant}/${s.vp}/${s.design.font}-${s.design.space}-${s.design.card}.jpg`;
    const review = path.join(shotDir, "layout", base);
    mkdirp(path.dirname(review));
    await sharp(png).resize({ width: 600, withoutEnlargement: true }).jpeg({ quality: 70 }).toFile(review);
    run.reviewShot = rel(review);
    if (atRisk(s)) {
      const full = path.join(shotDir, "full", base);
      mkdirp(path.dirname(full));
      await sharp(png).jpeg({ quality: 82 }).toFile(full);
      run.fullShot = rel(full);
    }
    if (issues.length) {
      const f = path.join(shotDir, "issues", `${s.id}.jpg`);
      await annotate(png, issues, f);
      run.shot = rel(f);
    }
    res.runs.push(run);
    return res;
  }

  // contrast suite
  const slides = s.variant === "a" ? SLIDES : [null];
  if (s.variant === "a") await page.waitForFunction(() => document.querySelectorAll(".ha-media .ha-slide").length >= 4, null, { timeout: 8000 });
  for (const slide of slides) {
    const extra = [];
    if (slide) {
      try {
        await page.click(`.ha-dot[data-i="${slide}"]`, { timeout: 2000 });
      } catch (e) {
        extra.push({ type: "dot-blocked", severity: "major", key: `.ha-dot[data-i="${slide}"]`, value: 1, detail: `slide button not clickable by a pointer: ${String(e.message).split("\n").find((l) => /intercepts|not visible|outside/.test(l)) || String(e.message).split("\n")[0]}` });
        await page.evaluate((i) => document.querySelector(`.ha-dot[data-i="${i}"]`).click(), slide);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      await page.evaluate(async () => {
        const img = document.querySelector(".ha-slide.is-active img");
        if (img && !img.complete) await new Promise((r) => ((img.onload = img.onerror = r), setTimeout(r, 4000)));
      });
      const active = await page.evaluate(() => document.querySelector(".ha-slide.is-active")?.dataset.i);
      if (String(active) !== String(slide)) extra.push({ type: "slide-switch", severity: "major", key: ".ha-dot", value: 1, detail: `clicking dot ${slide} left slide ${active} active` });
    }
    const data = await page.evaluate(pageAudit, auditArgs(s.variant));
    if (!slide) extra.push(...(await titleClipCheck(page))); // title does not change between slides
    const style = await page.addStyleTag({ content: "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important}" });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const tpng = await page.screenshot({ fullPage: true, type: "png" });
    await style.evaluate((n) => n.remove());
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const img = await decode(tpng);
    const c = contrastIssues(img, data);
    const issues = data.issues.concat(extra, c.issues, errors.splice(0).map((e) => ({ type: "js-error", severity: "major", key: "console", value: 1, detail: e })));
    const run = { slide, meta: data.meta, issues: issues.map(stripIssue), measured: c.measured };
    if (issues.length) {
      const png = await page.screenshot({ fullPage: true, type: "png" });
      const f = path.join(shotDir, "issues", `${s.id}${slide === null ? "" : "-s" + slide}.jpg`);
      await annotate(png, issues, f);
      run.shot = rel(f);
    }
    res.runs.push(run);
  }

  // error view: submit the empty form so validation messages show, then audit what is new in that state
  if (s.variant === "a") await page.evaluate(() => document.querySelector('.ha-dot[data-i="0"]').click());
  await page.evaluate(() => document.querySelector("form.lead-form .lf-submit").click());
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const nErr = await page.evaluate(() => [...document.querySelectorAll(".lf-err")].filter((e) => e.textContent.trim()).length);
  const data = await page.evaluate(pageAudit, auditArgs(s.variant));
  const seen = new Set(res.runs.flatMap((r) => r.issues.map((i) => i.type + "|" + i.key)));
  data.issues = data.issues.filter((i) => !seen.has(i.type + "|" + i.key));
  data.contrast = data.contrast.filter((t) => /lf-err|-err\b/.test(t.key));
  const style = await page.addStyleTag({ content: "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important}" });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const tpng = await page.screenshot({ fullPage: true, type: "png" });
  await style.evaluate((n) => n.remove());
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const c = contrastIssues(await decode(tpng), data);
  const extra = nErr ? [] : [{ type: "form-validation", severity: "major", key: "form.lead-form", value: 0, detail: "submitting the empty form showed no validation messages" }];
  const issues = data.issues.concat(extra, c.issues.filter((i) => i.type === "contrast" || !seen.has(i.type + "|" + i.key)));
  errors.length = 0; // the submit may try network calls the static server cannot answer
  const run = { slide: "err", meta: { ...data.meta, errorMessages: nErr }, issues: issues.map(stripIssue), measured: c.measured };
  if (issues.length) {
    const png = await page.screenshot({ fullPage: true, type: "png" });
    const f = path.join(shotDir, "issues", `${s.id}-err.jpg`);
    await annotate(png, issues, f);
    run.shot = rel(f);
  }
  res.runs.push(run);
  return res;
}
function stripIssue(i) {
  const o = { type: i.type, severity: i.severity || "major", key: i.key, value: i.value, detail: i.detail, rects: i.rects };
  if (i.sub) o.sub = i.sub;
  if (i.m) o.m = i.m;
  if (i.culprits) o.culprits = i.culprits;
  return o;
}

// ---------------------------------------------------------------- pattern compression
const DIMS = {
  layout: { vp: VP_LAYOUT, font: FONTS, space: SPACES, card: CARDS },
  contrast: { vp: VP_CONTRAST, palette: PALETTES, card: CARDS, btn: BTNS, view: null },
};
// view = which state of the page was audited (A: slide 0-3 or the form-error state; B: base or error state)
const VIEWS = { a: [...SLIDES.map(String), "err"], b: ["base", "err"] };
const viewOf = (variant, slide) => (slide === null || slide === undefined ? "base" : String(slide));
function compress(combos, dims) {
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  function rec(list, depth) {
    const vals = dims.map((d) => [...new Set(list.map((c) => c[d]))]);
    if (vals.reduce((p, v) => p * v.length, 1) === list.length) return [Object.fromEntries(dims.map((d, i) => [d, vals[i]]))];
    let best = null;
    dims.forEach((d, i) => {
      if (vals[i].length < 2) return;
      const merged = [];
      for (const v of vals[i])
        for (const t of rec(list.filter((c) => c[d] === v), depth + 1)) {
          const m = merged.find((o) => dims.every((dd) => dd === d || sameSet(o[dd], t[dd])));
          if (m) m[d] = [...new Set(m[d].concat(t[d]))];
          else merged.push({ ...t });
        }
      if (!best || merged.length < best.length) best = merged;
    });
    return best;
  }
  return rec(combos, 0);
}
function termText(t, universe) {
  return Object.keys(t)
    .map((d) => {
      const u = universe[d];
      if (t[d].length === u.length) return `any ${d}`;
      const vs = u.filter((x) => t[d].includes(x));
      return `${d}=${vs.join("|")}`;
    })
    .join(" · ");
}

function buildPatterns(results) {
  const groups = new Map();
  for (const r of results)
    for (const run of r.runs)
      for (const is of run.issues) {
        const sig = [r.suite, is.type, is.sub || "", r.variant, is.key].join("¦");
        if (!groups.has(sig)) groups.set(sig, { suite: r.suite, type: is.type, sub: is.sub, severity: is.severity, variant: r.variant, key: is.key, hits: [] });
        const combo = { ...r.combo };
        if (r.suite === "contrast") combo.view = viewOf(r.variant, run.slide);
        groups.get(sig).hits.push({ combo, state: r.id, slide: run.slide, shot: run.shot, value: is.value, detail: is.detail });
      }
  const out = [];
  for (const g of groups.values()) {
    const dimsAll = { ...DIMS[g.suite] };
    if (g.suite === "contrast") dimsAll.view = VIEWS[g.variant];
    const dims = Object.keys(dimsAll);
    const uniq = new Map();
    for (const h of g.hits) uniq.set(dims.map((d) => h.combo[d]).join("|"), h.combo);
    const terms = compress([...uniq.values()], dims);
    const universe = Object.fromEntries(dims.map((d) => [d, dimsAll[d]]));
    const total = dims.reduce((p, d) => p * universe[d].length, 1);
    const lowIsBad = g.type === "contrast" || g.type.startsWith("input-border");
    const worst = g.hits.slice().sort((x, y) => (lowIsBad ? x.value - y.value : y.value - x.value));
    const ex = [];
    for (const h of worst) if (h.shot && !ex.some((e) => e.shot === h.shot) && ex.length < 3) ex.push({ state: h.state + (h.slide === "err" ? " (form errors shown)" : h.slide !== null && h.slide !== undefined ? ` slide ${h.slide}` : ""), value: h.value, detail: h.detail, shot: h.shot });
    out.push({ suite: g.suite, type: g.type, sub: g.sub, severity: g.severity, variant: g.variant, key: g.key, count: uniq.size, of: total, patterns: terms.map((t) => termText(t, universe)), worst: worst[0].value, examples: ex });
  }
  const order = ["h-overflow", "text-offscreen", "block-overlap", "text-overlap", "clip", "wrap", "contrast", "input-border", "input-border-surround", "dot-blocked", "slide-switch", "form-validation", "js-error"];
  out.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || (a.severity === b.severity ? 0 : a.severity === "major" ? -1 : 1) || a.variant.localeCompare(b.variant) || b.count - a.count);
  return out;
}

// ---------------------------------------------------------------- contact sheets
function buildSheets(results) {
  const dir = path.join(OUT, "sheets");
  mkdirp(dir);
  const sheets = [];
  const byId = new Map(results.map((r) => [r.id, r]));
  for (const v of VARIANTS)
    for (const vp of SHEET_VPS) {
      const tiles = [];
      for (const font of SHEET_FONTS)
        for (const space of SHEET_SPACES) {
          // most at-risk card for this combo = the one with the most major layout issues (ties: variant default)
          let pick = null;
          for (const card of [DEFAULTS[v].card, ...CARDS.filter((c) => c !== DEFAULTS[v].card)]) {
            const r = byId.get(`L-${v}-${vp}-${font}-${space}-${card}`);
            if (!r || !r.runs[0] || !r.runs[0].fullShot) continue;
            const n = r.runs[0].issues.filter((i) => i.severity === "major").length;
            if (!pick || n > pick.n) pick = { r, n, card };
          }
          if (pick) tiles.push({ file: path.join(OUT, pick.r.runs[0].fullShot), label: `${v.toUpperCase()} ${vp} ${font}/${space}/${pick.card}${pick.n ? `  [${pick.n} issue${pick.n > 1 ? "s" : ""}]` : ""}` });
        }
      if (!tiles.length) continue;
      const w = vpObj(vp).width;
      const tileW = w <= 400 ? w : w <= 800 ? 520 : 760;
      const cols = w <= 800 ? 6 : 3;
      const file = path.join(dir, `${v}-${vp}.jpg`);
      const args = ["-font", "DejaVu-Sans", "-pointsize", "15", "-background", "#d9d9d9", "-fill", "#111"];
      for (const t of tiles) args.push("-label", t.label, t.file);
      args.push("-tile", `${cols}x`, "-geometry", `${tileW}x+10+10`, "-quality", "80", file);
      try {
        execFileSync("montage", args, { stdio: "pipe" });
        sheets.push({ variant: v, vp, file: rel(file), tiles: tiles.map((t) => ({ label: t.label, src: rel(t.file) })) });
      } catch (e) {
        console.log("[sheets] montage failed:", String(e.stderr || e.message).slice(0, 400));
      }
    }
  return sheets;
}

// ---------------------------------------------------------------- summary
function summary(report) {
  const m = report.meta;
  const L = [];
  L.push(`# Design hero visual-QA matrix`, ``);
  L.push(`- Run: ${m.startedAt} · runtime **${m.runtimeSec}s** · ${m.states} states (${m.audits} audits incl. slides) · concurrency ${m.concurrency}`);
  L.push(`- States with major issues: layout ${m.withMajor.layout}/${m.byS.layout}, contrast ${m.withMajor.contrast}/${m.byS.contrast} · errors: ${m.errors}`);
  L.push(`- Fonts verified loaded in ${m.fontsOk}/${m.audits} audits${m.fontsBad.length ? ` (not loaded: ${m.fontsBad.slice(0, 5).join(", ")})` : ""}`);
  L.push(`- Re-run: \`${m.command}\``);
  L.push(`- Paths below are relative to \`${OUT}\`. Issue screenshots are annotated (boxes coloured by issue type, numbered).`, ``);
  L.push(`Pattern terms read as a product of dimensions; \`any X\` = every value of X was affected. Contrast-suite \`view\` = slide 0-3 (A), \`base\` (B), or \`err\` = after submitting the empty form (validation messages visible).`, ``);
  const major = report.patterns.filter((p) => p.severity === "major");
  const minor = report.patterns.filter((p) => p.severity !== "major");
  const types = [...new Set(major.map((p) => p.type))];
  if (!types.length) L.push(`**No major automated issues found.**`, ``);
  for (const t of types) {
    const ps = major.filter((p) => p.type === t);
    L.push(`## ${t} (${ps.reduce((a, p) => a + p.count, 0)} state-hits, ${ps.length} signature${ps.length > 1 ? "s" : ""})`, ``);
    for (const p of ps.slice(0, 40)) {
      L.push(`- **${p.variant.toUpperCase()}** \`${p.key}\`${p.sub ? ` [${p.sub}]` : ""} — ${p.count}/${p.of} ${p.suite} states`);
      for (const pat of p.patterns.slice(0, 6)) L.push(`  - ${pat}`);
      if (p.patterns.length > 6) L.push(`  - … ${p.patterns.length - 6} more pattern terms (see report.json)`);
      for (const e of p.examples.slice(0, 2)) L.push(`  - e.g. ${e.state}: ${e.detail} → \`${e.shot}\``);
    }
    if (ps.length > 40) L.push(`- … ${ps.length - 40} more signatures in report.json`);
    L.push(``);
  }
  if (minor.length) {
    L.push(`## Minor / informational (${minor.reduce((a, p) => a + p.count, 0)} state-hits)`, ``);
    for (const p of minor) {
      const pats = p.patterns.slice(0, 3).join(" ; ") + (p.patterns.length > 3 ? ` ; … +${p.patterns.length - 3}` : "");
      L.push(`- ${p.type}${p.sub ? `/${p.sub}` : ""} · **${p.variant.toUpperCase()}** \`${p.key}\` — ${p.count}/${p.of} ${p.suite}: ${pats}${p.examples[0] ? ` — e.g. ${p.examples[0].detail}` : ""}`);
    }
    L.push(``);
  }
  if (report.contrastLow.length) {
    L.push(`## Lowest measured text contrast (contrast suite, p10 per element, worst state)`, ``);
    L.push(`| variant | element | p10 | thr | fg / bg | worst state |`, `|---|---|---|---|---|---|`);
    for (const c of report.contrastLow) L.push(`| ${c.variant.toUpperCase()} | \`${c.key}\` | ${c.p10} | ${c.thr} | ${c.fg} / ${c.bg} | ${c.state} |`);
    L.push(``);
  }
  if (report.sheets.length) {
    L.push(`## Contact sheets (at-risk states; per tile the card with the most issues for that combo)`, ``);
    for (const s of report.sheets) L.push(`- \`${s.file}\` — ${s.variant.toUpperCase()} ${s.vp}`);
    L.push(``);
  }
  const notes = path.join(OUT, "visual-notes.md");
  if (fs.existsSync(notes)) L.push(fs.readFileSync(notes, "utf8").trim(), ``);
  return L.join("\n");
}

// ---------------------------------------------------------------- main
(async () => {
  if (argv.includes("--summary-only")) {
    // rebuild summary.md from an existing report.json (e.g. after editing visual-notes.md)
    const report = JSON.parse(fs.readFileSync(path.join(OUT, "report.json"), "utf8"));
    fs.writeFileSync(path.join(OUT, "summary.md"), summary(report));
    console.log(`[summary] ${path.join(OUT, "summary.md")}`);
    return;
  }
  const t0 = Date.now();
  mkdirp(OUT);
  // a full run replaces the previous run's screenshots so no stale issue shots linger
  if (!ONLY && !LIMIT && SUITE === "all") for (const d of ["shots", "sheets"]) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
  if (DO_BUILD) build();
  if (!fs.existsSync(path.join(DIST, "a/index.html"))) throw new Error(`no build in ${DIST} (use --build)`);
  const server = await startServer(DIST);
  baseURL = `http://127.0.0.1:${server.address().port}`;
  console.log(`[serve] ${DIST} at ${baseURL}`);

  const states = buildStates();
  console.log(`[matrix] ${states.length} states, concurrency ${CONC}`);
  const browser = await chromium.launch();
  const results = [];
  let next = 0, done = 0;
  const worker = async (w) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "he-IL" });
    let page = await ctx.newPage();
    const errors = [];
    const hook = (p) => {
      p.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      p.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text()));
    };
    hook(page);
    while (next < states.length) {
      const s = states[next++];
      let r;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          r = await runState(page, s, errors);
          break;
        } catch (e) {
          if (attempt === 2) r = { id: s.id, suite: s.suite, variant: s.variant, vp: s.vp, design: s.design, combo: s.combo, runs: [], error: String(e.message).split("\n")[0] };
          else {
            await page.close().catch(() => {});
            page = await ctx.newPage();
            hook(page);
          }
        }
      }
      results.push(r);
      done++;
      if (done % 25 === 0 || done === states.length) {
        const el = (Date.now() - t0) / 1000;
        console.log(`[matrix] ${done}/${states.length}  ${el.toFixed(0)}s elapsed, ~${((el / done) * (states.length - done)).toFixed(0)}s left`);
      }
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: CONC }, (_, i) => worker(i)));
  await browser.close();
  server.close();
  results.sort((a, b) => states.findIndex((s) => s.id === a.id) - states.findIndex((s) => s.id === b.id));

  const patterns = buildPatterns(results);
  const sheets = DO_SHEETS ? buildSheets(results) : [];
  // lowest contrast per (variant, element)
  const low = new Map();
  for (const r of results)
    for (const run of r.runs)
      for (const x of run.measured || [])
        if (!x.input) {
          const k = r.variant + "|" + x.key;
          if (!low.has(k) || x.p10 < low.get(k).p10) low.set(k, { variant: r.variant, key: x.key, p10: x.p10, thr: x.thr, fg: x.fg, bg: x.bg, state: r.id + (run.slide === "err" ? " (form errors)" : run.slide !== null ? ` slide ${run.slide}` : "") });
        }
  const contrastLow = [...low.values()].sort((a, b) => a.p10 / a.thr - b.p10 / b.thr).slice(0, 20);
  const audits = results.reduce((a, r) => a + r.runs.length, 0);
  const allRuns = results.flatMap((r) => r.runs.map((run) => ({ r, run })));
  const meta = {
    startedAt: new Date(t0).toISOString(),
    runtimeSec: Math.round((Date.now() - t0) / 1000),
    concurrency: CONC,
    dist: DIST,
    states: results.length,
    audits,
    byS: { layout: results.filter((r) => r.suite === "layout").length, contrast: results.filter((r) => r.suite === "contrast").length },
    withMajor: {
      layout: results.filter((r) => r.suite === "layout" && r.runs.some((x) => x.issues.some((i) => i.severity === "major"))).length,
      contrast: results.filter((r) => r.suite === "contrast" && r.runs.some((x) => x.issues.some((i) => i.severity === "major"))).length,
    },
    errors: results.filter((r) => r.error).length,
    errorList: results.filter((r) => r.error).map((r) => `${r.id}: ${r.error}`).slice(0, 20),
    fontsOk: allRuns.filter((x) => x.run.meta && x.run.meta.fontsOk).length,
    fontsBad: allRuns.filter((x) => x.run.meta && x.run.meta.fontsOk === false).map((x) => x.r.id),
    command: `node scripts/qa/design-matrix.cjs --build --out ${OUT}`,
  };
  const report = { meta, patterns, contrastLow, sheets, states: results };
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  fs.writeFileSync(path.join(OUT, "summary.md"), summary(report));
  console.log(`[done] ${meta.runtimeSec}s · ${patterns.length} issue signatures · report: ${path.join(OUT, "report.json")} · summary: ${path.join(OUT, "summary.md")}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
