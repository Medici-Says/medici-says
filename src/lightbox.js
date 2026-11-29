// Перегляд фото на весь екран: клік по фото у статті відкриває його великим.
// Клік або подвійний тап — збільшити/зменшити, коліщатко чи два пальці — плавний зум,
// перетягування — рух по збільшеному фото, ← → — сусідні фото, Esc — закрити.
(() => {
  const imgs = [...document.querySelectorAll(".article .hero img, .article .body img")];
  if (!imgs.length) return;

  const en = document.documentElement.lang === "en";
  const L = en
    ? { close: "Close", prev: "Previous", next: "Next", hint: "Click to zoom" }
    : { close: "Закрити", prev: "Назад", next: "Далі", hint: "Клік — збільшити" };

  const box = document.createElement("div");
  box.className = "lb";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.innerHTML = `
    <div class="lb-bar">
      <span class="lb-count"></span>
      <span class="lb-nav"><button type="button" class="lb-prev">${L.prev}</button><button type="button" class="lb-next">${L.next}</button></span>
      <button type="button" class="lb-close">${L.close}</button>
    </div>
    <div class="lb-stage"><img class="lb-img" alt="" draggable="false"></div>
    <p class="lb-cap"></p>`;
  document.body.append(box);

  const stage = box.querySelector(".lb-stage");
  const big = box.querySelector(".lb-img");
  const cap = box.querySelector(".lb-cap");
  const count = box.querySelector(".lb-count");
  const nav = box.querySelector(".lb-nav");

  let i = 0, s = 1, x = 0, y = 0;
  const MAX = 5;

  const caption = (img) => {
    const fig = img.closest("figure");
    const fc = fig && fig.querySelector("figcaption");
    if (fc) return fc.innerHTML;
    const tiles = img.closest(".tiles");
    let n = tiles && tiles.nextElementSibling;
    while (n && n.classList.contains("tiles")) n = n.nextElementSibling;
    return n && n.classList.contains("tiles-caption") ? n.innerHTML : "";
  };

  const apply = (anim) => {
    big.style.transition = anim ? "transform .25s ease" : "none";
    big.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    box.classList.toggle("zoomed", s > 1.01);
  };

  // Не даємо відтягнути фото за краї екрана
  const clamp = () => {
    const w = big.offsetWidth * s, h = big.offsetHeight * s;
    const mx = Math.max(0, (w - stage.clientWidth) / 2);
    const my = Math.max(0, (h - stage.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
  };

  // Зум навколо точки (cx, cy) у координатах екрана
  const zoomAt = (ns, cx, cy, anim) => {
    ns = Math.min(MAX, Math.max(1, ns));
    const r = stage.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    x = px - (px - x) * (ns / s);
    y = py - (py - y) * (ns / s);
    s = ns;
    if (s === 1) x = y = 0;
    clamp();
    apply(anim);
  };

  const show = (n) => {
    i = (n + imgs.length) % imgs.length;
    const img = imgs[i];
    s = 1; x = y = 0; apply(false);
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || "";
    cap.innerHTML = caption(img);
    count.textContent = imgs.length > 1 ? `${i + 1} / ${imgs.length}` : "";
  };

  let lastFocus;
  const open = (n) => {
    lastFocus = document.activeElement;
    nav.hidden = imgs.length < 2;
    show(n);
    box.hidden = false;
    document.documentElement.classList.add("lb-open");
    box.querySelector(".lb-close").focus({ preventScroll: true });
  };
  const close = () => {
    box.hidden = true;
    document.documentElement.classList.remove("lb-open");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  };

  imgs.forEach((img, n) => {
    img.classList.add("lb-zoomable");
    img.title = L.hint;
    img.addEventListener("click", () => open(n));
  });

  box.querySelector(".lb-close").addEventListener("click", close);
  box.querySelector(".lb-prev").addEventListener("click", () => show(i - 1));
  box.querySelector(".lb-next").addEventListener("click", () => show(i + 1));

  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft" && imgs.length > 1) show(i - 1);
    else if (e.key === "ArrowRight" && imgs.length > 1) show(i + 1);
    else if (e.key === "+" || e.key === "=") zoomAt(s * 1.5, innerWidth / 2, innerHeight / 2, true);
    else if (e.key === "-") zoomAt(s / 1.5, innerWidth / 2, innerHeight / 2, true);
  });

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomAt(s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY, false);
  }, { passive: false });

  // Миша й дотики: перетягування, щипок двома пальцями, клік/тап — зум
  const pts = new Map();
  let start = null, moved = false, lastTap = 0;

  // start — стан на початку жесту: px/py — точка пальця чи курсора (для двох — середина),
  // d — відстань між пальцями, s/x/y — масштаб і зсув фото
  const snapshot = () => {
    const p = [...pts.values()];
    const two = p.length > 1;
    return {
      n: p.length,
      px: two ? (p[0].x + p[1].x) / 2 : p[0].x,
      py: two ? (p[0].y + p[1].y) / 2 : p[0].y,
      d: two ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0,
      s, x, y,
    };
  };

  stage.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) moved = false;
    start = snapshot();
  });

  stage.addEventListener("pointermove", (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const now = snapshot();
    if (now.n !== start.n) { start = now; return; }
    if (now.n > 1 || Math.hypot(now.px - start.px, now.py - start.py) > 4) moved = true;
    if (!moved) return;
    if (now.n > 1 && start.d) {
      // щипок: точка між пальцями лишається під пальцями
      const ns = Math.min(MAX, Math.max(1, start.s * now.d / start.d));
      const r = stage.getBoundingClientRect();
      const ox = start.px - (r.left + r.width / 2), oy = start.py - (r.top + r.height / 2);
      x = ox - (ox - start.x) * (ns / start.s) + (now.px - start.px);
      y = oy - (oy - start.y) * (ns / start.s) + (now.py - start.py);
      s = ns;
    } else if (s > 1) {
      x = start.x + (now.px - start.px);
      y = start.y + (now.py - start.py);
    }
    clamp();
    apply(false);
  });

  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { start = snapshot(); return; }
    if (s < 1.02) { s = 1; x = y = 0; apply(true); }
    if (moved) return;
    // Тап по порожньому місці поза фото — закрити
    const b = big.getBoundingClientRect();
    const onImg = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    if (!onImg) { if (s === 1) close(); return; }
    const t = Date.now();
    if (e.pointerType === "touch" && t - lastTap > 350) { lastTap = t; return; }
    lastTap = 0;
    zoomAt(s > 1 ? 1 : 2.5, e.clientX, e.clientY, true);
  };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", (e) => { pts.delete(e.pointerId); });

  addEventListener("resize", () => { if (!box.hidden) { clamp(); apply(false); } });
})();
