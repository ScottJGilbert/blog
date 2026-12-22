/* Runs inside each email frame. Talks to page.html with postMessage only, so it works when the frame has its own origin. */
{
  const tell = (msg) => parent.postMessage({ review: true, ...msg }, "*");
  const skip = (el) => !el || el === document.documentElement || el === document.body || el.closest("[data-review]");
  const css = document.createElement("style");
  css.dataset.review = "";
  css.textContent = `html{overflow-y:hidden}
    html[data-invert]{filter:invert(1) hue-rotate(180deg);background:#fff}html[data-invert] img{filter:invert(1) hue-rotate(180deg)}
    html[data-comment],html[data-comment] *{cursor:crosshair!important}
    .rv-box{position:absolute;pointer-events:none;outline:2px solid #d6246e;outline-offset:1px;background:rgba(214,36,110,.08);z-index:9998}
    .rv-pin{position:absolute;z-index:9999;width:26px;height:26px;padding:0;border:2px solid #fff;border-radius:50%;background:#d6246e;color:#fff;font:700 13px/22px system-ui,sans-serif;text-align:center;cursor:pointer!important;box-shadow:0 1px 4px rgba(0,0,0,.4)}`;
  document.head.append(css);
  const layer = document.createElement("div");
  layer.dataset.review = "";
  document.body.append(layer);
  const box = document.createElement("div");
  box.className = "rv-box";
  box.hidden = true;
  layer.append(box);

  let commenting = true;
  let pins = [];
  let chosen = null;

  /** Shortest path that finds the element again after a rebuild with the same content. */
  function selectorOf(el) {
    const parts = [];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const same = [...e.parentElement.children].filter((x) => x.tagName === e.tagName);
      parts.unshift(e.tagName.toLowerCase() + (same.length > 1 ? `:nth-of-type(${same.indexOf(e) + 1})` : ""));
    }
    return "body > " + parts.join(" > ");
  }
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  function textNear(el) {
    if (el.tagName === "IMG") return `image: ${el.alt || el.getAttribute("src")}`;
    const own = clean(el.innerText);
    if (own) return own.slice(0, 120);
    const img = el.querySelector("img");
    return img ? `image: ${img.alt}` : "";
  }
  function sectionOf(el) {
    let last = "";
    for (const h of document.querySelectorAll("h1,h2,h3")) {
      if (h === el || h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) break;
      last = clean(h.innerText);
    }
    return last.slice(0, 80);
  }
  const find = (sel) => { try { return document.querySelector(sel); } catch { return null; } };
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
  };
  function outline(el) {
    box.hidden = !el;
    if (!el) return;
    const r = rectOf(el);
    Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  }
  function drawPins() {
    layer.querySelectorAll(".rv-pin").forEach((p) => p.remove());
    const seen = {};
    for (const p of pins) {
      const el = find(p.selector);
      if (!el) continue;
      const r = rectOf(el);
      const n = (seen[p.selector] = (seen[p.selector] || 0) + 1) - 1;
      const b = document.createElement("button");
      b.className = "rv-pin";
      b.textContent = p.n;
      b.setAttribute("aria-label", `Comment ${p.n}`);
      b.style.left = `${Math.max(2, Math.min(r.x + r.w - 14 - n * 22, document.documentElement.clientWidth - 28))}px`;
      b.style.top = `${Math.max(2, r.y - 12)}px`;
      b.onclick = (e) => { e.stopPropagation(); tell({ type: "open", id: p.id }); };
      layer.append(b);
    }
  }
  function measure() {
    tell({ type: "size", height: Math.ceil(document.body.getBoundingClientRect().height), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth });
    drawPins();
    if (chosen) outline(chosen);
  }

  addEventListener("mouseover", (e) => { if (commenting && !chosen) outline(skip(e.target) ? null : e.target); });
  document.addEventListener("mouseleave", () => { if (!chosen) outline(null); });
  addEventListener("click", (e) => {
    if (e.target.closest("a")) e.preventDefault();
    if (!commenting || skip(e.target)) return;
    e.preventDefault();
    chosen = e.target;
    outline(chosen);
    tell({ type: "pick", selector: selectorOf(chosen), tag: chosen.tagName.toLowerCase(), text: textNear(chosen), section: sectionOf(chosen), rect: rectOf(chosen) });
  }, true);
  addEventListener("keydown", (e) => { if (e.key === "Escape") tell({ type: "cancel" }); });

  addEventListener("message", (e) => {
    if (e.source !== parent || !e.data?.review) return;
    const m = e.data;
    if (m.type === "state") {
      commenting = m.commenting;
      document.documentElement.toggleAttribute("data-comment", commenting);
      document.documentElement.toggleAttribute("data-invert", m.look === "inverted");
      // the email's own dark styles, if it has any, whatever the reviewer's device is set to
      for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) {
        if (!rule.media) continue;
        rule.reviewMedia ??= rule.media.mediaText;
        if (/prefers-color-scheme:\s*dark/.test(rule.reviewMedia)) rule.media.mediaText = m.look === "dark" ? rule.reviewMedia.replace(/\(\s*prefers-color-scheme:\s*dark\s*\)/, "(min-width:0px)") : "not all";
      }
      document.querySelectorAll("img").forEach((img) => {
        img.dataset.src ??= img.getAttribute("src");
        const want = m.images ? img.dataset.src : "about:blank";
        if (img.getAttribute("src") !== want) img.setAttribute("src", want);
      });
      pins = m.pins;
      if (!commenting) chosen = null;
      if (!chosen) outline(null);
      measure();
    } else if (m.type === "clear") {
      chosen = null;
      outline(null);
    } else if (m.type === "show") {
      const el = find(m.selector);
      if (el) { outline(el); tell({ type: "at", rect: rectOf(el) }); setTimeout(() => { if (!chosen) outline(null); }, 1800); }
    }
  });
  new ResizeObserver(measure).observe(document.body);
  addEventListener("load", measure, true);
  tell({ type: "ready" });
}
