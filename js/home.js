/* Home page behaviour
   1. Dock: when the zipper finishes, the centred DEJAVUSIMON shrinks smoothly into the
      title card's top-left corner, with equal space above and to the left of the letters.
   2. Collapse: scrolling down shrinks the title card; the word shortens right-to-left
      (the D stays put) and turns into the logo mark.
   3. Grid: 12 equal cards (3 × 4); hovering one grows it to 2 × 2 and the others reflow. */
(() => {
  const root = document.documentElement, body = document.body;
  const ZS = () => parseFloat(getComputedStyle(root).getPropertyValue("--z")) || 1;   // 0.9 on desktop: the site is laid out at 90% there (css/desk.css)
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const V2 = root.dataset.variant === "v2";                        // prototype: toggle card on the left
  const V3 = root.dataset.variant === "v3";                        // prototype: V1 layout, toggle card sweeps left
  const BACKFLAP = V2 || V3;                                       // the toggle card becomes the back button
  // V3's sweep overshoots a little and settles (ease-out-back), both ways
  const outBack = (t, k = 1.25) => 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
  let workDir = 1;
  let workE = 0, lastC = 0, heldC = null;   // heldC: the title card's state while a work-to-work turn drives it                                         // work-page morph 0 → 1; last collapse amount
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- title card geometry ----------
  const hero = document.querySelector(".card--hero");
  const block = document.querySelector(".hero-name");
  const clip = block.querySelector(".name-clip");
  const name = block.querySelector(".t-name");
  const mark = block.querySelector(".name-mark");
  const stageName = document.querySelector(".name-stage .t-display");

  const bar = document.querySelector(".topbar-inner"), topbar = document.querySelector(".topbar");
  const intro = document.querySelector(".hero-intro");
  let m = {};   // measurements
  function flapWidth() {
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
    const W = gridW();
    return W >= 720 ? (W - gap * 2) / 3 : (W - gap) * 0.4;   // = one work card on desktop
  }
  function cardHeight() {
    const g = document.querySelector(".work-grid");
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
    const W = gridW(), cols = W >= 720 ? 3 : 2;   // gridW: still right while the grid is hidden
    return Math.round(Math.max(150, ((W - gap * (cols - 1)) / cols) * 0.72));
  }
  // ---- intro behind a plus: closed / open heights, and where the plus/cross sits ----
  const toggle = hero.querySelector(".hero-toggle");
  let open = false, openE = 0;                                     // openE: 0 closed → 1 open (animated)
  // the grid's width, also while it is hidden behind a project page (same box: the board's content)
  const gridW = () => { const g = document.querySelector(".work-grid"); if (!g.hidden) return g.clientWidth;
    const b = document.querySelector(".board"), cs = getComputedStyle(b); return b.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
  const phone = () => gridW() < 720;
  function measure() {
    // the top row is exactly as wide as the grid below, so the flap's edge always lines up
    bar.style.maxWidth = "none";
    bar.style.width = gridW() + "px";
    // on narrow screens the name shrinks until the whole word fits inside the title card
    name.style.fontSize = "";
    {
      const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
      const padX = parseFloat(getComputedStyle(hero).paddingLeft);
      const avail = gridW() - flapWidth() - gap - padX * 2
                    - (phone() ? 34 : 0);                         // phones: room for the cross beside the name
      const ctx = document.createElement("canvas").getContext("2d"), cs = getComputedStyle(name);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const w = ctx.measureText(name.textContent.trim()).width + parseFloat(cs.fontSize) * 1.12;   // + the logo in front
      if (w > avail) name.style.fontSize = parseFloat(cs.fontSize) * avail / w * 0.98 + "px";
    }
    const cs = getComputedStyle(name), size = parseFloat(cs.fontSize);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
    const D = ctx.measureText("D");
    const asc = D.fontBoundingBoxAscent, desc = D.fontBoundingBoxDescent;
    const cap = D.actualBoundingBoxAscent, bearing = -D.actualBoundingBoxLeft;
    // with line-height 1, the gap from the line box top to the top of the capitals:
    const topInset = asc ? (size - (asc + desc)) / 2 + asc - cap : 0.15 * size;
    // pull the letters up and left so their visible edges sit exactly on the card padding
    name.style.marginTop = -topInset + "px";
    name.style.marginLeft = -bearing + "px";
    name.style.marginBottom = -(size - topInset - cap) + "px";      // block height = cap height
    clip.style.width = "";
    // the logo sits in front of the name, as tall as the capitals; the name starts a short gap after it
    const mW = cap * (168.425 / 138.422), mG = cap * .34;
    clip.style.marginLeft = mW + mG + "px";
    const pad = parseFloat(getComputedStyle(hero).paddingTop);
    m = {
      cap, pad,
      fullW: clip.scrollWidth, mW, mG,
      dW: D.actualBoundingBoxRight - bearing + 1,                   // just the D
      h0: 0,
      flapW: flapWidth(),
      sMin: 0.72,
    };
    m.hMin = Math.round(pad * 2 + cap * m.sMin);
    // intro: under the name, as wide as one work card (desktop) or the whole card (phones)
    const gW = gridW();
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
    const heroW = gW - m.flapW - gap, inner = heroW - pad * 2;
    const ph = phone();
    const introTop = pad + cap + (ph ? 14 : 20);
    hero.style.setProperty("--intro-top", introTop + "px");
    hero.style.setProperty("--intro-w", (ph ? inner : Math.min(inner - 200, (gW - gap * 2) / 3 - pad)) + "px");
    // the project page hides the intro (display:none); iOS fires resize as its toolbar slides on
    // scroll, so measure it shown, or the card's resting height would shrink to fit nothing
    let introH = intro.offsetHeight;
    if (!introH) {
      const st = intro.style.cssText;
      intro.style.display = "block"; intro.style.visibility = "hidden";
      introH = intro.offsetHeight; intro.style.cssText = st;
    }
    if (ph) {
      // the closed card keeps the height it had with the full-size bio (the open one fits the smaller text)
      const fs0 = intro.style.fontSize, disp = intro.style.display, vis = intro.style.visibility;
      intro.style.fontSize = "var(--size-small)"; intro.style.display = "block"; intro.style.visibility = "hidden";
      const introFull = intro.offsetHeight;
      intro.style.fontSize = fs0; intro.style.display = disp; intro.style.visibility = vis;
      const before = Math.max(cardHeight() * 0.7, pad * 2 + cap + 16 + introFull);   // the old phone card
      m.hBase = Math.round(Math.max(before * 0.5, pad * 2 + cap + 12 + 28));
      m.hOpen = Math.round(introTop + introH + 12 + 20 + pad + 4);    // equal gaps name–intro–icons
    } else {
      m.hBase = Math.round(cardHeight() * 0.7);
      m.hOpen = Math.round(Math.max(m.hBase, introTop + introH + pad + 4));
    }
    m.h0 = lerp(m.hBase, m.hOpen, ease(openE));
    m.inner = inner; m.ph = ph; m.gap = gap; m.barW = gW;
    if (typeof MODES !== "undefined") {
      const probe = document.createElement("span");
      probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:700 100px/1 var(--font-display);letter-spacing:.01em;display:flex;gap:.3em";
      let perEm = 0;
      for (const mo of MODES) {
        probe.innerHTML = `<span style="width:.8em;flex:none"></span><span>${mo.word}</span>`;
        bar.appendChild(probe); perEm = Math.max(perEm, probe.scrollWidth / 100);
        bar.style.setProperty("--lw-" + mo.key, (probe.lastChild.getBoundingClientRect().width / 100).toFixed(3) + "em"); probe.remove();
      }
      probe.innerHTML = `<span style="width:.8em;flex:none"></span><span>Back to work</span>`;
      bar.appendChild(probe); const backEm = probe.scrollWidth / 100;
      bar.style.setProperty("--lw-back", (probe.lastChild.getBoundingClientRect().width / 100).toFixed(3) + "em");
      m.fsMax = Math.max(16, Math.min(56, (m.flapW - 2 * Math.max(10, pad * .6)) / perEm));
      m.backEm = backEm; m.backLw = probe.lastChild.getBoundingClientRect().width / 100; probe.remove();
      m.flapAvail = m.flapW - 2 * Math.max(10, pad * .6);               // for "Back to work" (see apply)
      bar.style.setProperty("--flap-fs-max", m.fsMax.toFixed(2) + "px");
    }
    m.togS = clamp((cap * m.sMin) / 22, 0.45, 1);                  // back arrow ≈ logo height when collapsed
    placeToggle();
    // the mark: same height as the capitals, its left edge on the D's left edge
    mark.style.height = cap + "px";
    mark.style.width = cap * (168.425 / 138.422) + "px";
    root.style.setProperty("--hero-h0", m.h0 + "px");
    collapse();
  }
  // desktop: as the plus slides right and turns into the cross, the bio and then each contact item
  // appears the moment the plus's centre passes over it (timed off the plus's own easing curve)
  const TOG_EASE = bezier(.65, 0, .35, 1), TOG_MS = 600;
  function staggerReveal() {
    const items = [intro, ...hero.querySelectorAll(".hero-social a")];
    if (m.ph || reduce) { items.forEach(el => el.style.removeProperty("--rv-d")); return; }
    const hr = hero.getBoundingClientRect(), x0 = hr.left + m.pad + 18, D = m.inner - 36;
    let last = -1;
    items.forEach(el => {
      const r = el.getBoundingClientRect(), cx = el === intro ? r.left + Math.min(r.width, 140) / 2 : r.left + r.width / 2;
      const p = clamp((cx - x0) / D);
      let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (TOG_EASE(mid) < p) lo = mid; else hi = mid; }
      const t = Math.max(Math.round(lo * TOG_MS), last + 70);     // strictly one after another
      last = t; el.style.setProperty("--rv-d", t + "ms");
    });
  }
  function placeToggle() {
    const s = m.ph ? 28 : 36;
    if (open) staggerReveal();
    if (m.ph) {
      hero.style.setProperty("--tog-x", (open ? m.inner - s + 4 : 0) + "px");
      hero.style.setProperty("--tog-top", open ? `calc(100% - ${m.pad + 14 + s / 2}px)` : `calc(50% - ${s / 2}px)`);
    } else {
      hero.style.setProperty("--tog-x", (open ? m.inner - s : 0) + "px");
      hero.style.removeProperty("--tog-top");
    }
  }
  let openAnim = 0;
  // the title card's open amount set directly (0 closed, 1 open): used while arriving at the grid
  function openTo(e) {
    if (e === openE) return;
    openAnim++; openE = e;
    const v = e > 0.5;
    if (v !== open) {
      open = v; hero.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open); toggle.setAttribute("aria-label", open ? "Close" : "About Simon");
      placeToggle();
    }
    m.h0 = lerp(m.hBase, m.hOpen, ease(openE));
    root.style.setProperty("--hero-h0", m.h0 + "px");
    apply(lastC);
  }
  function setOpen(v, stay = false) {                                 // stay: don't move the scroll
    userOpened = true;
    if (v === open) return;
    open = v;
    hero.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? "Close" : "About Simon");
    placeToggle();
    if (!stay && Math.abs(scrollY - ledeH()) > 1) scrollTo({ top: ledeH(), behavior: reduce ? "auto" : "smooth" });
    const from = openE, to = open ? 1 : 0, t0 = performance.now(), dur = reduce ? 1 : 600, id = ++openAnim;
    const step = now => {
      if (id !== openAnim) return;
      const t = clamp((now - t0) / dur);
      openE = from + (to - from) * t;
      m.h0 = lerp(m.hBase, m.hOpen, ease(openE));
      root.style.setProperty("--hero-h0", m.h0 + "px");
      collapse();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  toggle.addEventListener("click", () => { if (lede && !body.classList.contains("lede-off")) return; if (workOpen) { if (!BACKFLAP) goBack(); } else setOpen(!open); });
  // desktop: the email icon copies the address and says so; phones keep the mail app link
  const mail = hero.querySelector('.hero-social a[href^="mailto:"]');
  // résumé: the file downloads at once; meanwhile Simon's arrow drops into the card on a gradient
  // tail, settles for a beat, then escapes out of the bottom edge, its tail stretching and fading.
  // Its shaft sits exactly over the vertical stroke of the button's download icon.
  const DL_ARROW = '<svg class="dl-fx-head" viewBox="0 0 44 54" aria-hidden="true"><g transform="matrix(1,0,0,1,5.820618,14.659486)"><g transform="matrix(0.734602,0,0,0.734602,-0.716459,6.611416)"><g transform="matrix(1,0,0,1.513224,2,-18.528972)"><rect x="19" y="0" width="4" height="40"/></g><g transform="matrix(0.707107,0.707107,-0.707107,0.707107,23,1.786797)"><rect x="0" y="26" width="30" height="4"/><rect x="26" y="0" width="4" height="30"/></g></g></g></svg>';
  hero.querySelector(".hero-resume")?.addEventListener("click", e => {
    if (reduce) return;
    const btn = e.currentTarget, card = hero.getBoundingClientRect(), ic = btn.querySelector("svg").getBoundingClientRect();
    const H = card.height, x = ic.left + ic.width * 12 / 24 - card.left;        // the icon's arm is at x = 12 of 24
    const k = phone() ? 1 : 1.25, W = 44 * k, shaftW = 2.938 * k, tailH = Math.round(H * .34);
    const fx = document.createElement("span"); fx.className = "dl-fx"; fx.setAttribute("aria-hidden", "true");
    fx.innerHTML = `<span class="dl-fx-wash" style="left:${x}px"></span><span class="dl-fx-arrow" style="left:${x - W / 2}px;width:${W}px;color:${getComputedStyle(btn).color}"><span class="dl-fx-tail" style="height:${tailH}px;width:${shaftW}px;margin-bottom:${-7.65 * k}px"></span>${DL_ARROW}</span>`;
    hero.insertBefore(fx, hero.querySelector(".hero-bg")?.nextSibling || hero.firstChild);   // behind the words and icons
    fx.querySelector(".dl-fx-head").style.cssText = `width:${W}px;height:${54 * k}px`;
    const arrow = fx.querySelector(".dl-fx-arrow"), tail = fx.querySelector(".dl-fx-tail"), wash = fx.querySelector(".dl-fx-wash");
    const full = tailH + 46 * k, mid = H * .5 - full * .75, T = 1100;
    arrow.animate([
      { transform: `translateY(${-full}px)`, opacity: 0, offset: 0 },
      { transform: `translateY(${mid}px)`, opacity: 1, offset: .38, easing: "cubic-bezier(.2,.7,.3,1)" },
      { transform: `translateY(${mid + 6}px)`, opacity: 1, offset: .55, easing: "cubic-bezier(.6,0,.9,.4)" },
      { transform: `translateY(${H + 10}px)`, opacity: .9, offset: 1 }],
      { duration: T, easing: "cubic-bezier(.25,.6,.35,1)" });
    tail.animate([
      { transform: "scaleY(.35)", opacity: 0 }, { transform: "scaleY(1)", opacity: 1, offset: .38 },
      { transform: "scaleY(1)", opacity: 1, offset: .55 }, { transform: "scaleY(1.9)", opacity: 0 }], { duration: T });
    wash.animate([{ opacity: 0 }, { opacity: 1, offset: .4 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: T })
      .finished.then(() => fx.remove());
  });
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><span></span>';
    toastEl.querySelector("span").textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add("show"));
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }
  mail.addEventListener("click", async e => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const addr = mail.getAttribute("href").replace("mailto:", "");
    e.preventDefault();
    try { await navigator.clipboard.writeText(addr); }
    catch (err) {                                                   // older browsers: copy through a hidden field
      const t = document.createElement("textarea"); t.value = addr; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      const ok = document.execCommand("copy"); t.remove();
      if (!ok) { location.href = "mailto:" + addr; return; }
    }
    toast(`Email copied: ${addr}`);
  });
  addEventListener("keydown", e => { if (e.key === "Escape" && open) setOpen(false); });

  // ---------- 2. collapse on scroll ----------
  // The title card shrinks exactly as fast as the page scrolls, so the cards below always
  // ride up with it. When scrolling stops partway, the page itself glides on: past 50% to the
  // slim logo bar, under 50% back to the full card. Nothing rests half-collapsed.
  function apply(c) {
    lastC = c;
    bar.style.setProperty("--hero-h", lerp(m.h0, m.hMin, c) + "px");
    topbar.style.setProperty("--bar-h", lerp(m.h0, m.hMin, c) + "px");   // its sticky parent cancels this height in the flow
    bar.style.setProperty("--c", c.toFixed(3));                    // first: the sizes read below depend on it
    // toggle-card text: 17% of the card's height, between 16px and the size that still fits
    // phones: the section card splits icon / word across its halves only while the title card is open
    bar.style.setProperty("--st", (m.ph ? ease(openE) * (1 - c) : 0).toFixed(4));
    bar.style.setProperty("--fh", lerp(m.h0, m.hMin, c).toFixed(2) + "px");
    const ffs = Math.max(16 * ZS(), Math.min(.17 * lerp(m.h0, m.hMin, c), m.fsMax || 56 * ZS(), 56 * ZS()));
    bar.style.setProperty("--flap-fs", ffs.toFixed(2) + "px");
    // "Back to work" (404): as large as the other sides, and always one line, so on a narrow card it
    // eases down just enough to fit (in the phone split, the words have the card's width to themselves)
    if (m.backEm) { const st = m.ph ? ease(openE) * (1 - c) : 0, need = lerp(m.backEm, m.backLw, st);
      bar.style.setProperty("--bw-fs", Math.min(ffs, m.flapAvail / need).toFixed(2) + "px"); }
    const fw = lerp(m.flapW, m.flapW / 2, ease(c));
    const E = ease(workE);
    if (E <= 0 && workE <= 0) {
      bar.style.setProperty("--flap-w", fw + "px");
      bar.style.removeProperty("--bar-gap");
      flap.style.width = flap.style.justifySelf = flap.style.opacity = flap.style.marginLeft = "";
      hero.style.width = hero.style.justifySelf = hero.style.opacity = hero.style.transform = "";
    } else if (V3) {
      // V3, in two beats: (1) the toggle card's left edge sweeps to the left border, its right
      // edge held on the right border, shoving the title card out to the left; (2) the right edge
      // lets go and springs left (a quick overshoot and settle) until the card is the left quarter of
      // the bar. Collapsed by scrolling, it is the left eighth.
      const full = m.barW, L0 = full - fw, split = .45;
      const ta = clamp(workE / split), tb = clamp((workE - split) / (1 - split));
      // the card hugs "‹ Physical": the word's own width plus the card margin on each side
      const Hc = lerp(m.h0, m.hMin, c), fs = Math.max(16, Math.min(.17 * Hc, m.fsMax || 56, 56));   // = the CSS size
      const wordW = backPerEm ? (.8 * fs + 10 * c) + .3 * fs * (1 - c) + Math.min(backPerEm * fs, 8 * fs * (1 - c)) : Hc - m.pad * 2;
      const Rt = wordW + m.pad * 2;
      const L = lerp(L0, 0, ease(ta));
      // the right edge eases in, dips a few pixels past its mark and settles; never narrower than
      // the label it holds, so the words are never clipped mid-bounce
      const easeOut = t => 1 - (1 - t) ** 3;
      const dip = workDir > 0 ? Math.sin(Math.PI * clamp((tb - .5) / .5)) * m.pad * .6 : 0;
      const R = tb <= 0 ? full : lerp(full, Rt, workDir > 0 ? easeOut(tb) : ease(tb)) - dip;
      const gp = Math.min(m.gap, L), track = full - L;
      bar.style.setProperty("--flap-w", track + "px");
      bar.style.setProperty("--bar-gap", gp + "px");
      flap.style.width = (R - L) + "px"; flap.style.marginLeft = ""; flap.style.justifySelf = "start";
      // too narrow for "‹ Physical": only the "‹" stays (the word folds away, as in the collapsed bar)
      if (backLayer && !V3) {
        const wd = backLayer.querySelector(".flap-word"), fs = parseFloat(getComputedStyle(wd).fontSize);
        const need = wd.querySelector(".ic").offsetWidth + wd.querySelector(".flap-label").scrollWidth + fs * .3 + (V3 ? 12 : m.pad * 2);
        flap.classList.toggle("is-narrow", R - L < need);
      }
      const heroNat = full - fw - m.gap, heroTrack = Math.max(0, L - gp);
      hero.style.width = heroNat + "px"; hero.style.justifySelf = "start";
      hero.style.transform = `translateX(${heroTrack - heroNat}px)`; hero.style.opacity = clamp(heroTrack / heroNat * 1.6);
    } else if (!V2) {
      // V1: the title card grows and pushes the toggle card off to the right
      bar.style.setProperty("--flap-w", fw * (1 - E) + "px");
      bar.style.setProperty("--bar-gap", m.gap * (1 - E) + "px");
      flap.style.width = fw + "px"; flap.style.justifySelf = "start"; flap.style.opacity = 1 - clamp(E * 1.25);
    } else {
      // V2: the toggle card grows and pushes the title card off to the right
      const full = bar.clientWidth;
      bar.style.setProperty("--flap-w", lerp(fw, full, E) + "px");
      bar.style.setProperty("--bar-gap", m.gap * (1 - E) + "px");
      hero.style.width = (full - fw - m.gap) + "px"; hero.style.justifySelf = "start"; hero.style.opacity = 1 - clamp(E * 1.25);
    }
    // V1 work page: the name fades as the bar shrinks and the back arrow takes the logo's place
    const fade = BACKFLAP ? 0 : E * clamp(c * 2.5);
    block.style.opacity = 1 - fade;
    hero.style.setProperty("--tog-s", lerp(1, m.togS || 0.7, BACKFLAP ? 0 : E * ease(c)));
    bar.style.setProperty("--c", c.toFixed(3));
    // collapsing: the whole name block shrinks while the name folds away to the right of the logo
    // (its box narrows and the letters fade together), until only the logo is left
    const a = ease(clamp(c / 0.75));                 // shorten + shrink
    clip.style.width = lerp(m.fullW, 0, a) + "px";
    clip.style.marginLeft = m.mW + m.mG * (1 - a) + "px";
    block.style.transform = `scale(${lerp(1, m.sMin, a)})`;
    name.style.opacity = 1 - ease(clamp(c / 0.6));
    mark.style.opacity = 1 - (BACKFLAP ? 0 : E);
    body.classList.toggle("is-collapsed", c > 0.3);
  }
  // Opening screen: the page scrolls through it first (the top bar rides up from the bottom),
  // then the bar collapses over the next d pixels, exactly as before. ledeH() is 0 on a project page.
  const lede = document.querySelector(".lede");
  const ledeH = () => (lede && !body.classList.contains("lede-off")) ? lede.offsetHeight : 0;
  // Once the grid has been reached, the opening screen is taken out for good: the page moves up
  // by its height and the scroll by the same amount, so nothing shifts and there is no way back up.
  // Locked when scrolling comes to rest past it, so a phone's momentum scroll isn't cut short.
  let ledeDone = false, ledeTimer, userOpened = false;
  let teaseTimer = 0, rushing = false, poolTimer = 0, errOpen = false;   // the note's teaser, the quick run back to Physical (section 4), the 404 showing (5c)
  function lockLede(home = true) {
    if (ledeDone || !lede) return;
    if (home && mode !== 0) rushHome();
    const L = ledeH(); ledeDone = true;
    body.classList.add("lede-off");
    scrollTo({ top: Math.max(0, scrollY - L), behavior: "instant" });
    stopTease();
    collapse();
    if (!workOpen && !rushing) route.go("/" + MODES[mode].key, false);   // the grid has its own address
  }
  // A finger still on the glass means the visitor is mid-gesture: never snap under it.
  let touching = false, lastY = scrollY, dir = 1;
  addEventListener("touchstart", () => { touching = true; }, { passive: true });
  addEventListener("touchend", () => { touching = false; collapse(); }, { passive: true });
  addEventListener("touchcancel", () => { touching = false; collapse(); }, { passive: true });
  function placeLede() {
    const L = ledeH();
    if (scrollY !== lastY) { dir = scrollY > lastY ? 1 : -1; lastY = scrollY; }
    root.style.setProperty("--lede-o", L ? clamp(1 - scrollY / (L * 0.7)).toFixed(3) : "1");
    // arriving at the grid: the title card opens to the bio in step with the scroll through the
    // last part of the opening screen, so the page keeps moving one way (reverses if scrolled back)
    if (L && !userOpened && m.hOpen) openTo(clamp((scrollY - L * 0.35) / (L * 0.65)));
    if (L && !ledeDone && !reduce) {
      if (scrollY > L * 0.06) { if (mode !== 0 || teaseTimer) rushHome(); }
      else if (scrollY <= 2 && !rushing) startTease();
    }
    clearTimeout(ledeTimer);
    if (!L) return;
    ledeTimer = setTimeout(() => {
      if (touching) return;
      const L2 = ledeH();
      if (scrollY >= L2 - 1) lockLede();
      // stopped part-way through the opening screen: finish the move the way it was going
      else if (scrollY > 2) scrollTo({ top: dir > 0 ? L2 : 0, behavior: reduce ? "auto" : "smooth" });
    }, 120);
  }
  lede?.querySelector(".lede-hint").addEventListener("click", () => scrollTo({ top: ledeH(), behavior: reduce ? "auto" : "smooth" }));
  let snapTimer;
  function collapse() {
    placeLede();
    if (!m.h0) return;
    const d = m.h0 - m.hMin, L = ledeH();
    if (errOpen) { apply(0); return; }                                // the 404 keeps the title and section cards fully open
    if (heldC != null) { apply(heldC); return; }                      // a work-to-work turn is opening the title card itself
    apply(clamp((scrollY - L) / d));
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
      if (touching) return;
      const s = (scrollY - L) / d;
      if (s > 0.002 && s < 0.998)
        scrollTo({ top: L + (s >= 0.5 ? d : 0), behavior: reduce ? "auto" : "smooth" });
    }, 140);
  }
  addEventListener("scroll", collapse, { passive: true });

  // ---------- 1. dock after the zipper ----------
  // About 2 s, one continuous ripple: the big name shrinks into the top-left corner; the title
  // card rises from the backdrop under it, then the toggle card, then the work cards in waves
  // spreading out from the title card toward the bottom of the page.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // Scroll lock: the wheel/swipe that unzips the zipper must not carry on into the page.
  // The page can't scroll while the zipper or the reveal is running, and stays locked after
  // that until the wheel has been still for a moment (trackpad momentum keeps firing for ~1 s).
  let lastWheel = 0;
  const locked = () => body.classList.contains("intro-active") || body.classList.contains("is-revealing")
                       || performance.now() - lastWheel < 250 && body.dataset.wheelLock === "1";
  const blockScroll = e => {
    if (body.dataset.wheelLock !== "1" && !body.classList.contains("intro-active") && !body.classList.contains("is-revealing")) return;
    if (e.type === "wheel") lastWheel = performance.now();
    if (locked()) { e.preventDefault(); if (scrollY) scrollTo(0, 0); }
    else delete body.dataset.wheelLock;                               // input has gone quiet: unlock for good
  };
  if (document.querySelector(".intro")) body.dataset.wheelLock = "1";
  addEventListener("wheel", blockScroll, { passive: false });
  addEventListener("touchmove", blockScroll, { passive: false });
  addEventListener("keydown", e => { if (["ArrowDown","ArrowUp","PageDown","PageUp"," ","End","Home"].includes(e.key)) blockScroll(e); });
  addEventListener("scroll", () => { if (body.dataset.wheelLock === "1" && scrollY) scrollTo(0, 0); });
  function unlockWhenStill() {                                      // after the reveal: wait out any momentum
    const t = setInterval(() => {
      if (performance.now() - lastWheel >= 250) { delete body.dataset.wheelLock; clearInterval(t); }
    }, 60);
  }
  const POP = "cubic-bezier(.2, .8, .25, 1)";
  // Each piece is held hidden by body.is-revealing and let in by adding .rv-in at its moment
  // (plain CSS transitions; iOS Safari did not hold animations' first frame during a delay,
  // so the toggle card was showing next to the big name).
  function reveal() {
    if (reduce) return Promise.resolve();
    const els = [];
    const at = (el, delay) => { if (!el) return; els.push(el); setTimeout(() => el.classList.add("rv-in"), delay); };
    at(hero.querySelector(".hero-bg"), 750);
    at(flap, 850);
    at(toggle, 1000);
    // work cards: one wave per diagonal, measured from the title card in the top-left
    const maxD = Math.max(...pos.map(q => q.r + q.c)) || 1;
    cards.forEach((el, i) => at(el.querySelector(".work-card-inner"), 950 + (pos[i].r + pos[i].c) * (550 / maxD)));
    return new Promise(r => setTimeout(() => { r(); requestAnimationFrame(() => els.forEach(el => el.classList.remove("rv-in"))); }, 2050));
  }

  function dock() {
    scrollTo(0, 0);
    body.classList.add("is-revealing");
    active = -1; layoutGrid(false);
    // One element only: the name that lives in the card. It starts exactly over the big
    // centred name, scaled up, and settles to its own size, so nothing is swapped mid-flight.
    const stage = document.querySelector(".name-stage");
    const first = stageName.getBoundingClientRect();
    body.classList.add("is-home", "is-docked", "is-flying");   // card stops clipping while it moves
    stage.remove();
    collapse();
    const last = name.getBoundingClientRect();
    const shown = reveal();                                          // starts the ripple behind the name
    if (reduce) { body.classList.remove("is-flying", "is-revealing"); unlockWhenStill(); return; }
    const s = first.width / last.width;
    name.animate(
      [{ transform: `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${s})` },
       { transform: "translate(0px, 0px) scale(1)" }],
      { duration: 800, delay: 400, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "backwards" }
    ).finished.then(() => body.classList.remove("is-flying"));
    mark.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }],
                 { duration: 420, delay: 1050, easing: "cubic-bezier(.3, 1.4, .5, 1)", fill: "backwards" });
    shown.then(() => { body.classList.remove("is-revealing"); unlockWhenStill(); queueLit(); });
  }

  // ---------- 3. grid ----------
  // Which card is hovered is worked out from the settled layout (not from what's under the
  // pointer mid-animation), and a card grows from the cell it sits in now, so it never jumps
  // away from the cursor and two cards can't keep trading places.
  const grid = document.querySelector(".work-grid");
  const cards = [...grid.querySelectorAll(".work-card")];
  let active = -1, slots = [], pos = [], cols = 3;
  const gridPool = grid.querySelector(".grid-pool");
  // the photo colour, a little richer (what the old saturate/brightness filter did)
  function vivid(hex) {
    let [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return `hsl(${Math.round(h * 60 + 360) % 360} ${Math.min(100, sat * 175).toFixed(0)}% ${Math.min(92, l * 108).toFixed(0)}%)`;
  }
  const poolBlobs = cards.map(el => {
    if (!el.dataset.c1) return null;
    return [el.dataset.c1, el.dataset.c2].map(c => { const b = document.createElement("i"); b.style.setProperty("--c", vivid(c)); gridPool.appendChild(b); return b; });
  });

  function layoutGrid(animate = true, anchor) {
    const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
    const W = grid.clientWidth;
    const frames = body.classList.contains("is-frames");
    cols = W >= 720 ? 3 : frames ? 2 : 1;
    const cw = (W - gap * (cols - 1)) / cols, ch = frames ? cw * 4 / 3 : cw * 0.72;   // photos are 3:4
    const occ = [];
    const free = (r, c, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (c + j >= cols || (occ[r + i] && occ[r + i][c + j])) return false; return true; };
    const take = (r, c, n) => { for (let i = 0; i < n; i++) { occ[r + i] ||= []; for (let j = 0; j < n; j++) occ[r + i][c + j] = true; } };
    // a side's grid ends with its last row of work: empty cards past it are taken out
    const hasSide = el => { const f = el.querySelector(".face--front");
      return targetPanel === "frames" ? !!f.querySelector(".panel--frames:not(.is-empty) .frame-photo") : !!f.querySelector(`.panel--${targetPanel} .work-cover`); };
    let lastWork = -1; cards.forEach((el, i) => { if (hasSide(el)) lastWork = i; });
    const keep = Math.ceil((lastWork + 1) / cols) * cols;
    const gone = i => i >= keep;
    const next = [];
    if (active >= 0) {
      const at = anchor || pos[active] || { r: Math.floor(active / cols), c: active % cols };
      const r = at.r, c = Math.min(at.c, cols - 2);
      take(r, c, 2); next[active] = { r, c, n: 2 };
    }
    cards.forEach((_, i) => {
      if (i === active || gone(i)) return;
      for (let r = 0; ; r++) {
        let c = 0; while (c < cols && !free(r, c, 1)) c++;
        if (c < cols) { take(r, c, 1); next[i] = { r, c, n: 1 }; break; }
      }
    });
    cards.forEach((_, i) => { if (gone(i)) next[i] = { r: Math.floor(i / cols), c: i % cols, n: 1, gone: true }; });   // where it would sit
    pos = next;
    grid.classList.toggle("no-anim", !animate);
    let rows = 0; slots = [];
    cards.forEach((_, i) => { if (!gone(i)) rows = Math.max(rows, pos[i].r + pos[i].n); });
    // cards this side doesn't use wait (faded out) folded up inside the last row, so the page
    // ends with the side's own work instead of scrolling on past it
    const lastY = Math.max(0, rows - 1) * (ch + gap);
    cards.forEach((el, i) => {
      el.classList.toggle("is-gone", gone(i));
      el.toggleAttribute("inert", gone(i));
      const { r, c, n } = pos[i];
      const x = c * (cw + gap), y = Math.min(r * (ch + gap), gone(i) ? lastY : Infinity), w = n * cw + (n - 1) * gap, h = n * ch + (n - 1) * gap;
      if (!gone(i)) slots.push({ i, x, y, w, h });
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.width = w + "px"; el.style.height = h + "px";
      el.classList.toggle("is-open", i === active);
    });
    const gh = rows * ch + (rows - 1) * gap;
    grid.style.height = gh + "px";
    // ...but always leave just enough scroll for the title and section cards to fold away
    if (m.h0 && !workOpen) {
      const wrap = grid.parentElement, pad = parseFloat(getComputedStyle(wrap).paddingBottom) || 0;
      const docH = grid.getBoundingClientRect().top + scrollY + gh + pad;   // where the page ends with this side
      const short = ledeH() + (m.h0 - m.hMin) + 2 - (docH - innerHeight);
      if (short > 0) grid.style.height = gh + Math.ceil(short) + "px";
    }
    // colour pool: two blobs per photo card, in that photo's own colours, centred on the card
    slots.forEach(({ i, x, y, w, h }) => {
      const el = cards[i]; if (!el.dataset.c1) return;
      const [b1, b2] = poolBlobs[i];
      const bw = w * 2.6, bh = h * 1.6;                            // each blob spills well past its card
      const place = (b, cx, cy) => { b.style.width = bw + "px"; b.style.height = bh + "px";
                                     b.style.transform = `translate(${cx - bw / 2}px, ${cy - bh / 2}px)`; };
      place(b1, x + w * .5, y + h * .15);                         // main tone, upper half
      place(b2, x + w * .5, y + h * .8);                          // second tone, lower half
    });
    if (!animate) requestAnimationFrame(() => grid.classList.remove("no-anim"));
  }
  function setActive(i) {
    if (i === active) return;
    const anchor = i >= 0 ? { r: pos[i].r, c: pos[i].c } : null;   // grow from where it is now
    active = i;
    layoutGrid(true, anchor);
  }
  function cardAt(e) {
    const r = grid.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const hit = slots.find(s => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
    return hit ? hit.i : null;                                       // null = in a gap between cards
  }
  const framesMode = () => body.classList.contains("is-frames");   // photos don't expand on hover
  // Mouse: a card is open only while the pointer is over it. Over a gap, outside the grid,
  // over the title bar, off the window, or after the page scrolls away from under the
  // pointer, everything returns to the small grid. A short grace period lets the pointer
  // cross a gap into the next card without the whole grid closing and reopening.
  let pointer = null, closeTimer;
  const canHover = matchMedia("(hover: hover) and (pointer: fine)");
  function track() {
    if (!pointer || workOpen || framesMode() || !canHover.matches || body.classList.contains("is-revealing") || body.classList.contains("intro-active")) return;
    const overBar = document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest(".topbar");
    let i = overBar ? null : cardAt(pointer);
    if (i !== null && !hasWork(cards[i])) i = null;                  // empty cards never open
    const target = i === null ? -1 : i;
    if (target === active) { clearTimeout(closeTimer); pending = null; return; }
    if (target === pending) return;                                  // already on its way
    clearTimeout(closeTimer); pending = target;
    // Hover intent: a card opens only once the pointer settles on it. Passing over other cards
    // on the way (which would reshuffle the grid and move the card you're heading for) does nothing.
    const wait = target === -1 ? 120 : active === -1 ? 60 : 170;
    closeTimer = setTimeout(() => { pending = null; setActive(target); }, wait);
  }
  let pending = null;
  function hasWork(el) {
    const f = el.querySelector(".face--front");
    return !!f.querySelector(`.panel--${f.dataset.show} .work-cover`);
  }
  document.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    pointer = { clientX: e.clientX, clientY: e.clientY }; track();
  }, { passive: true });
  addEventListener("scroll", () => requestAnimationFrame(track), { passive: true });
  const release = () => { pointer = null; clearTimeout(closeTimer); pending = null; setActive(-1); };
  document.documentElement.addEventListener("pointerleave", release);
  addEventListener("blur", release);
  // touchscreens: cards never expand (no hover there, and tapping should open the project later)

  // decode every cover image up front so the first hover never waits on (or flashes) an image
  grid.querySelectorAll(".work-cover img, .frame-photo").forEach(img => { img.loading = "eager"; img.decode?.().catch(() => {}); });

  // ---------- 3a. Phones: the card in the middle of the screen turns to colour ----------
  // One card at most, the one whose centre is nearest the screen's centre (and within the
  // middle band). A new card only takes over once it is clearly nearer, so two cards near the
  // middle can't keep swapping.
  let lit = null, litQueued = false;
  const narrow = matchMedia("(max-width: 720px)");
  function updateLit() {
    litQueued = false;
    let best = null, bestD = Infinity;
    if (narrow.matches && !framesMode() && body.classList.contains("is-home") && !body.classList.contains("is-revealing")) {
      // the "middle" slides up near the top of the page and down near the bottom, so the first
      // and last works (which can never reach the true centre) still get their turn
      const H = innerHeight, band = H * 0.3, rest = document.documentElement.scrollHeight - (scrollY + H);
      const mid = H * (scrollY < band ? lerp(0.34, 0.5, scrollY / band) : rest < band ? lerp(0.7, 0.5, rest / band) : 0.5);
      for (const el of cards) {
        if (el.classList.contains("is-gone")) continue;
        const f = el.querySelector(".face--front"); if (!f.querySelector(`.panel--${f.dataset.show} .work-cover`)) continue;
        const r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) { bestD = d; best = el; }
      }
      if (bestD > innerHeight * 0.22) best = null;                  // nothing in the middle band
      if (lit && best && best !== lit) {
        const r = lit.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - mid);
        if (d < innerHeight * 0.22 && d - bestD < 48) best = lit;    // hold until clearly beaten
      }
    }
    if (best !== lit) { lit?.classList.remove("is-lit"); best?.classList.add("is-lit"); lit = best; }
  }
  const queueLit = () => { if (!litQueued) { litQueued = true; requestAnimationFrame(updateLit); } };
  addEventListener("scroll", queueLit, { passive: true });
  addEventListener("resize", queueLit);

  // ---------- 3b. Frames: turn a photo over to see where it was taken ----------
  cards.forEach(el => { if (el.dataset.c1) el.style.setProperty("--tint", el.dataset.c1); });
  const persp = "perspective(1100px) ";
  function turnPhoto(panel, show) {
    if (panel.classList.contains("show-map") === show || panel._turning) return;
    panel._turning = true;
    const done = () => { panel.style.transform = ""; panel._turning = false; };
    if (reduce) { panel.classList.toggle("show-map", show); return done(); }
    const dir = show ? 1 : -1;                                       // turns the same way back
    panel.animate([{ transform: persp + "rotateY(0deg)" }, { transform: persp + `rotateY(${90 * dir}deg)` }],
                  { duration: 230, easing: "cubic-bezier(.55, 0, .85, .35)", fill: "forwards" })
      .finished.then(a => {
        panel.classList.toggle("show-map", show);
        a.cancel();
        return panel.animate([{ transform: persp + `rotateY(${-90 * dir}deg)` }, { transform: persp + "rotateY(0deg)" }],
                             { duration: 320, easing: "cubic-bezier(.15, .65, .35, 1)" }).finished;
      }).then(done, done);
  }
  const touchOnly = matchMedia("(hover: none)");
  // a click (or tap) anywhere on a photo turns it to its map and back; the pin/camera too
  grid.addEventListener("click", e => {
    if (!framesMode()) return;
    const panel = e.target.closest(".work-card")?.querySelector(".face--front .panel--frames:not(.is-empty)");
    if (!panel) return;
    if (e.target.closest(".frame-pin")) e.stopPropagation();
    turnPhoto(panel, !panel.classList.contains("show-map"));
  });
  cards.forEach(el => el.addEventListener("mouseleave", e => {      // leaving the card turns it back
    if (e.pointerType && e.pointerType !== "mouse") return;
    el.querySelectorAll(".panel--frames.show-map").forEach(p => turnPhoto(p, false));
  }));
  const resetMaps = () => grid.querySelectorAll(".panel--frames.show-map").forEach(p => p.classList.remove("show-map"));

  // ---------- 4. Objects / Interfaces / Frames toggle ----------
  // A split-flap tile cycles three sides. Each flip drops the tile's top leaf and tips every
  // work card over top-to-bottom; the card's hidden face is loaded with the next side first.
  const ICON = {
    cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.5 7.5 12 12.2l8.5-4.7M12 12.2v9"/></svg>',
    cursor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3.5 19 11l-6.2 1.6L9.6 18.8Z"/><path d="m12.8 12.6 4.6 6.4"/></svg>',
    // the 404's way back: the work grid, drawn like the other three
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/></svg>',
    frame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3.5 8V4.5h3.5M17 4.5h3.5V8M20.5 16v3.5H17M7 19.5H3.5V16"/><circle cx="12" cy="12" r="2.6"/></svg>',
  };
  const MODES = [
    { key: "physical", panel: "objects", word: "Physical", icon: ICON.cube },
    { key: "digital", panel: "interfaces", word: "Digital", icon: ICON.cursor },
    { key: "frames", panel: "frames", word: "Frames", icon: ICON.frame },
  ];
  const BACKWORK = { key: "back", word: "Back to work", icon: ICON.grid };   // the section card on the 404
  const flap = document.querySelector(".flap");
  const face = mo => `<span class="flap-content"><span class="flap-word" style="--lw:var(--lw-${mo.key})">${mo.icon}<span class="flap-label">${mo.word}</span></span></span>`;
  let mode = 0, flipping = false, targetPanel = "objects", backLayer = null;
  function renderFlap(cur, next = cur) {
    // each half wears its own side's colours (fm-physical / fm-digital / fm-frames), so the
    // falling leaf keeps the old side's look while the new one shows behind it
    const k = i => "fm-" + MODES[i].key;
    // on the 404 the card reads "Back to work" (in Physical's colours); turning it shows Physical
    // underneath, the side it goes back to
    const err = errOpen;
    const fc = err ? BACKWORK : MODES[cur], fn = err ? (next === cur ? BACKWORK : MODES[0]) : MODES[next];
    const kc = err ? k(0) : k(cur), kn = err ? k(0) : k(next);
    flap.classList.toggle("is-backwork", err);
    // the 404's card is a stack of all three sides: lifting it fans out Physical (black, on top),
    // Digital (white) and Frames (colour) beneath, so it reads as "back to all the work"
    const back0 = `<span class="flap-half flap-bottom leaf-back ${k(0)}">${face(MODES[0])}</span>`;
    const layers = err ? `<span class="flap-leaf is-layer" style="--k:.26"><span class="flap-half flap-top leaf-front ${k(2)}"></span>${back0}</span>
      <span class="flap-leaf is-layer" style="--k:.62"><span class="flap-half flap-top leaf-front ${k(1)}"></span>${back0}</span>` : "";
    flap.innerHTML = `
      <span class="flap-half flap-top ${kn}">${face(fn)}</span>
      <span class="flap-half flap-bottom ${kc}">${face(fc)}</span>${layers}
      <span class="flap-leaf">
        <span class="flap-half flap-top leaf-front ${kc}">${face(fc)}</span>
        <span class="flap-half flap-bottom leaf-back ${kn}">${face(fn)}</span>
      </span>`;
    if (backLayer) flap.appendChild(backLayer);                     // a work page is open: keep its back button on top
  }
  renderFlap(0);
  function setPageMode(i) {
    root.dataset.mode = MODES[i].key;
    body.classList.toggle("is-digital", i === 1);
    body.classList.toggle("is-frames", i === 2);
    // the colour pool only belongs to Frames; once it has faded out it is taken out of the
    // layout too, so its blobs can't stretch Physical or Digital past their own last row
    const pool = grid.querySelector(".grid-pool");
    clearTimeout(poolTimer);
    if (i === 2) pool.hidden = false; else poolTimer = setTimeout(() => { pool.hidden = true; }, 1050);
  }
  // opts (the rush back to Physical on leaving the note): speed scales every duration;
  // cards:false leaves the cards alone (they already turned to the end side on the first step);
  // layout:false skips the re-layout of a passing side; bounce:false drops the settle wobble
  function flip(opts = {}) {
    if (flipping) return;
    const sp = opts.speed || 1, doCards = opts.cards !== false, doLayout = opts.layout !== false, doBounce = opts.bounce !== false;
    const fa0 = parseFloat(getComputedStyle(flap).getPropertyValue("--fa")) || 0;   // may already be lifted (hint)
    lifted = false;
    flipping = true;
    const next = (mode + 1) % MODES.length;
    renderFlap(mode, next);
    const leaf = flap.querySelector(".flap-leaf");
    // cards: each one tips forward until it is edge-on, its side is swapped while it can't be
    // seen, and it tips back down. Only one face exists, so the old side can never show through.
    // It also lifts toward the viewer (translateZ) and, while turning, loses its corner clip
    // (.is-turning), so the near edge comes out of the screen rather than being cut off.
    const P = "perspective(1400px) ", LIFT = 90, STAGGER = 90;
    targetPanel = opts.cardPanel || MODES[next].panel;
    if (doCards) cardOrder().forEach((el, k) => {
      const inner = el.querySelector(".work-card-inner"), front = el.querySelector(".face--front");
      if (reduce) { front.dataset.show = MODES[next].panel; return; }
      const delay = k * STAGGER * sp;
      setTimeout(() => el.classList.add("is-turning"), delay);
      inner.animate([{ transform: P + "translateZ(0) rotateX(0deg)" }, { transform: P + `translateZ(${LIFT}px) rotateX(-90deg)` }],
                    { duration: 340 * sp, delay, easing: "cubic-bezier(.55, 0, .85, .35)", fill: "both" })
        .finished.then(a => {
          front.dataset.show = targetPanel;                        // the latest choice, even mid-run
          inner.animate([{ transform: P + `translateZ(${LIFT}px) rotateX(90deg)` }, { transform: P + "translateZ(0) rotateX(0deg)" }],
                        { duration: 440 * sp, easing: "cubic-bezier(.15, .65, .35, 1)" })
            .finished.then(() => el.classList.remove("is-turning"));
          a.cancel();
        });
    });
    setPageMode(next);
    resetMaps();
    setTimeout(queueLit, 900);
    if (next === 2) active = -1;                                     // collapse any open card entering Frames
    if (doLayout) {
      // a shorter side (Frames -> Physical): rather than the page snapping up when it gets shorter,
      // hold the old height a moment and glide up to the new side's end as the cards turn
      const h0 = grid.offsetHeight;
      layoutGrid(true);
      const end = document.documentElement.scrollHeight - innerHeight - (h0 - grid.offsetHeight);
      if (grid.offsetHeight < h0 && scrollY > end && !reduce) {
        grid.style.minHeight = h0 + "px";
        scrollTo({ top: Math.max(0, end), behavior: "smooth" });
        setTimeout(() => { grid.style.minHeight = ""; }, 700);
      }
    }
    const label = `Showing ${MODES[next].word.toLowerCase()}. Flip to show ${MODES[(next + 1) % 3].word.toLowerCase()}`;
    const done = () => { mode = next; renderFlap(mode); flipping = false; flap.setAttribute("aria-label", label);
                         if (ledeDone && !workOpen && !rushing) route.go("/" + MODES[mode].key, !route.quiet); route.quiet = false; };
    if (reduce) return done();
    // 3D: --fa is the top half's angle (0 flat, 90 standing out of the page, 180 folded down);
    // its shading and shadows in the CSS follow it. The card drops its corner clip while it moves.
    stopHint();
    flap.classList.add("is-3d");
    flap.animate([{ "--fa": fa0 }, { "--fa": 180 }], { duration: 640 * sp * (1 - fa0 / 300), easing: sp < 1 ? "cubic-bezier(.45, 0, .7, .45)" : "cubic-bezier(.5, 0, .75, .3)" })
      .finished.then(() => doBounce && flap.animate([{ "--fa": 180 }, { "--fa": 166 }, { "--fa": 180 }, { "--fa": 176 }, { "--fa": 180 }],
                                         { duration: 360, easing: "ease-out" }).finished)
      .then(() => { flap.classList.remove("is-3d"); done(); });
  }
  // After a flip, every card rests at a whole number of half-turns. Put each one back to 0deg
  // with the showing side on its front face, so the browser drops the 3D layers; leftover
  // turned layers are what made rows of photos render cut off.
  // cards flip in reading order: top-left first, across then down
  const cardOrder = () => [...cards].sort((a, b) => {
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return Math.round(ra.top - rb.top) || ra.left - rb.left;
  });
  // Teaser: while the opening screen is up, the page flips through its three sides every 3 s,
  // exactly as if the card were tapped (backdrop, title card, ink, cards below). It stops once
  // the grid is reached or the card is used, and the page stays on whatever side is showing.
  // Hint at the grid: the top half lifts into the air (the next side waiting underneath), holds
  // for 3 s, settles flush for 3 s, and repeats, so the card reads as something to flip.
  let hintAnim = null, hintTimer = 0;
  const faNow = () => parseFloat(getComputedStyle(flap).getPropertyValue("--fa")) || 0;
  function lift(to, dur) {
    hintAnim?.cancel();
    const from = faNow();
    if (!from) renderFlap(mode, (mode + 1) % MODES.length);
    flap.classList.add("is-3d");
    hintAnim = flap.animate([{ "--fa": from }, { "--fa": to }], { duration: dur, easing: "cubic-bezier(.3, .7, .4, 1)", fill: "forwards" });
    return hintAnim;
  }
  function drop() {
    const from = faNow(); hintAnim?.cancel();
    hintAnim = flap.animate([{ "--fa": from }, { "--fa": 0 }, { "--fa": 7 }, { "--fa": 0 }, { "--fa": 2 }, { "--fa": 0 }],
                            { duration: 640, easing: "ease-in" });
    hintAnim.finished.then(() => { if (!flipping && !workOpen) { flap.classList.remove("is-3d"); renderFlap(mode); } }).catch(() => {});   // (on the 404 this is Back to work again)
  }
  function stopHint() { hintAnim?.cancel(); hintAnim = null; }
  let lifted = false;
  function hintTick() {
    if (workOpen) return;                                            // the card is the back button: leave it still
    const ok = ledeDone && !flipping && !document.hidden;
    if (lifted || !ok) { if (lifted && !flipping) drop(); lifted = false; }
    else { lift(errOpen ? 52 : 34, 520); lifted = true; }             // the 404's stack lifts higher so its layers show
  }
  hintTimer = setInterval(hintTick, 3000);
  function teaseStep() {
    if (ledeDone || workOpen || flipping || document.hidden) return;
    flip();
  }
  function stopTease() { clearInterval(teaseTimer); teaseTimer = 0; }
  function startTease() { if (lede && !reduce && !ledeDone && !teaseTimer) teaseTimer = setInterval(teaseStep, 3000); }
  // Heading for the grid: the work section always opens on Physical. The teaser stops, and if
  // another side is showing the card runs quickly on through the remaining sides (Digital →
  // Frames → Physical), the way it always turns. The cards turn once, straight to Physical, on
  // the first step; the last step lands with the usual settle.
  function rushHome() {
    stopTease();
    if (rushing) return;
    rushing = true;
    let first = true;
    const step = () => {
      if (workOpen) { rushing = false; return; }
      if (flipping) { setTimeout(step, 40); return; }                // let a teaser turn already under way finish
      if (mode === 0) {
        rushing = false;
        if (ledeDone && !workOpen) route.go("/" + MODES[0].key, false);
        return;
      }
      const last = (mode + 1) % MODES.length === 0;
      flip({ speed: .5, cards: first, cardPanel: MODES[0].panel, layout: last, bounce: last });
      first = false;
      setTimeout(step, 30);
    };
    step();
  }
  startTease();
  flap.addEventListener("click", () => {
    if (!ledeDone) return;                                          // on the note the card only shows, it doesn't switch
    stopTease();
    if (errOpen) { backToWork(); return; }
    if (workOpen) { if (BACKFLAP) goBack(); } else flip();
  });
  flap.removeAttribute("aria-pressed");

  // ---------- 5. Work page (prototype) ----------
  // Click a work: it dips to 95% and springs back, then the view zooms into it: the card grows
  // to fill the page width while the others drift out, and the (for now empty) project page is
  // revealed underneath. V1 turns the title card's plus into a back arrow and pushes the toggle
  // card away; V2 grows the toggle card, pushes the title card away and swaps its icon for "‹".
  let workOpen = false, workBusy = false, workCard = null, savedY = 0, workAnim = 0;
  const page = document.querySelector(".work-page"), sheet = page.querySelector(".work-sheet");
  const sheetTitle = sheet.querySelector(".work-sheet-title");
  const EASE_Z = "cubic-bezier(.7, 0, .2, 1)";
  function tweenWork(to, dur) {
    const from = workE, t0 = performance.now(), id = ++workAnim;
    workDir = to > from ? 1 : -1;
    if (V3) dur *= 1.45;                                             // two beats: sweep, then spring back
    body.classList.add("has-work");
    return new Promise(res => {
      const step = now => {
        if (id !== workAnim) return res();
        const t = clamp((now - t0) / dur); workE = from + (to - from) * t; apply(lastC);
        if (t < 1) requestAnimationFrame(step);
        else { if (to === 0) body.classList.remove("has-work"); res(); }
      };
      requestAnimationFrame(step);
    });
  }
  // V1: the plus's two strokes become a back arrow without moving: the vertical stroke bends
  // into a 90° arrowhead, the horizontal one slides right and grows a little into the shaft
  const tv = toggle.querySelector(".tog-v"), th = toggle.querySelector(".tog-h");
  const PLUS = { v: [[18, 3], [18, 18], [18, 33]], h: [[3, 18], [18, 18], [33, 18]] };
  const ARROW = { v: [[23, 3], [8, 18], [23, 33]], h: [[8, 18], [24, 18], [40, 18]] };   // head as tall as the plus
  let morphId = 0;
  const SLOW = 1.11;                                                 // icon motions, 10% slower
  const KICK = SLOW * 1.2;                                          // the "‹" kicking the icon away: 20% slower again, to be noticed
  function morphToggle(toArrow, dur = 560 * SLOW) {
    const A = toArrow ? PLUS : ARROW, B = toArrow ? ARROW : PLUS, t0 = performance.now(), id = ++morphId;
    const pts = (k, t) => A[k].map((p, i) => [lerp(p[0], B[k][i][0], t), lerp(p[1], B[k][i][1], t)].map(n => n.toFixed(2)).join(",")).join(" ");
    const step = now => {
      if (id !== morphId) return;
      const t = ease(clamp((now - t0) / dur));
      tv.setAttribute("points", pts("v", t)); th.setAttribute("points", pts("h", t));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    toggle.setAttribute("aria-label", toArrow ? "Back to all work" : "About Simon");
  }
  // V2: "‹" slides in from the right of the toggle card and knocks the mode icon rolling away
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4.5 8 12l7.5 7.5"/></svg>';
  let backPerEm = 0;
  function flapToBack() {
    backLayer?.remove(); backLayer = null;                          // work → work: the last page's layer may still be on its way out
    const mo = MODES.find(x => x.panel === targetPanel) || MODES[mode];
    flap.insertAdjacentHTML("beforeend", `<span class="flap-back"><span class="flap-word"><span class="ic"><span class="ic-old">${mo.icon}</span><span class="ic-new">${CHEV}</span></span><span class="flap-label">${mo.word}</span></span></span>`);
    backLayer = flap.lastElementChild; flap.classList.add("is-back");
    { const l = backLayer.querySelector(".flap-label"); backPerEm = l.scrollWidth / parseFloat(getComputedStyle(l).fontSize); }
    flap.setAttribute("aria-label", "Back to all work");
    const ic = backLayer.querySelector(".ic"), oldI = backLayer.querySelector(".ic-old"), newI = backLayer.querySelector(".ic-new");
    const word = backLayer.querySelector(".flap-word");
    const startX = (flap.getBoundingClientRect().width - word.offsetWidth) / 2 - m.pad;   // where the centred word sits now
    if (reduce) { oldI.style.opacity = 0; return; }
    // stays put while "‹" lands and the icon rolls off, then glides to the card's left edge
    if (V2) word.animate([{ transform: `translateX(${startX}px)` }, { transform: "translateX(0)" }],
                 { duration: 520 * KICK, delay: 1150 * KICK, easing: "cubic-bezier(.6, 0, .25, 1)", fill: "backwards" });
    const fr = flap.getBoundingClientRect(), ir = ic.getBoundingClientRect();
    const fromRight = (fr.right - ir.left) + 10, toLeft = (ir.right - fr.left) + 20, size = ir.width;
    newI.animate([{ transform: `translateX(${fromRight}px)` }, { transform: "translateX(0)" }],
                 { duration: 620 * KICK, delay: 260 * KICK, easing: "cubic-bezier(.3, .9, .35, 1.12)", fill: "backwards" });
    // contact a little before the arrow lands: the cube rolls off to the left
    const turns = -(toLeft / (Math.PI * size)) * 360;               // rolls like a wheel of its own size
    oldI.animate([{ transform: "translateX(0) rotate(0deg)", opacity: 1 },
                  { transform: `translateX(${-toLeft}px) rotate(${turns}deg)`, opacity: 1, offset: .85 },
                  { transform: `translateX(${-toLeft - size}px) rotate(${turns * 1.15}deg)`, opacity: 0 }],
                 { duration: 760 * KICK, delay: 560 * KICK, easing: "cubic-bezier(.2, .55, .3, 1)", fill: "both" });
  }
  function flapToMenu() {
    if (!backLayer) return Promise.resolve();
    const layer = backLayer;
    const oldI = backLayer.querySelector(".ic-old"), newI = backLayer.querySelector(".ic-new"), ic = backLayer.querySelector(".ic");
    oldI.getAnimations().forEach(a => a.cancel());
    // the word heads back to the middle of the card it is about to become
    const word = backLayer.querySelector(".flap-word");
    const menuW = lerp(m.flapW, m.flapW / 2, ease(lastC)), endX = (menuW - word.offsetWidth) / 2 - m.pad;
    if (V2) word.animate([{ transform: "translateX(0)" }, { transform: `translateX(${endX}px)` }],
                 { duration: 640, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "forwards" });
    const fr = flap.getBoundingClientRect(), ir = ic.getBoundingClientRect(), size = ir.width;
    const toLeft = (ir.right - fr.left) + 20, turns = (toLeft / (Math.PI * size)) * 360;
    const a1 = newI.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 * KICK, easing: "ease-out", fill: "forwards" });
    const a2 = oldI.animate([{ transform: `translateX(${-toLeft - size}px) rotate(${-turns}deg)`, opacity: 0 },
                             { transform: `translateX(${-toLeft}px) rotate(${-turns * .85}deg)`, opacity: 1, offset: .15 },
                             { transform: "translateX(0) rotate(0deg)", opacity: 1 }],
                            { duration: 700 * KICK, delay: 120 * KICK, easing: "cubic-bezier(.2, .6, .3, 1)", fill: "both" });
    return Promise.all([a1.finished, a2.finished]).then(() => {
      layer.remove();
      if (backLayer !== layer) return;                              // the next work has already put up its own back button
      backLayer = null; flap.classList.remove("is-back");
      flap.setAttribute("aria-label", `Showing ${MODES[mode].word.toLowerCase()}. Flip to show ${MODES[(mode + 1) % 3].word.toLowerCase()}`);
    });
  }
  const rectOf = el => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
  const box = r => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  function zoomLayer(card, r) {
    const f = card.querySelector(".face--front"), panel = f.querySelector(`.panel--${f.dataset.show}`);
    const fig = panel.querySelector(".work-cover"), cs = getComputedStyle(fig);
    const z = document.createElement("div"); z.className = "work-zoom";
    z.style.background = getComputedStyle(panel).backgroundColor;
    const clone = fig.cloneNode(true);
    clone.style.background = cs.backgroundColor; clone.style.mixBlendMode = cs.mixBlendMode;
    clone.style.inset = getComputedStyle(fig).inset || "";
    const lit = card.classList.contains("is-open") || card.classList.contains("is-lit");
    clone.querySelector(".cover-sketch").style.opacity = lit ? 0 : 1;
    clone.querySelector(".cover-marker").style.opacity = lit ? 1 : 0;
    z.appendChild(clone); Object.assign(z.style, box(r)); document.body.appendChild(z);
    window.__smooth?.(z);
    return { z, clone, bg: z.style.background, panel };
  }
  // Covers that draw more than one product hand each one over to its own render at the top of
  // the project page: the pieces of the marker drawing are cut out and fly (and turn a little)
  // to where the renders will sit, then cross-fade into them. Regions are in the cover's
  // 1000 × 1000 drawing; the targets are the page's .pj-heroes images, in order.
  const HERO_PIECES = {
    "halo-ribbon": [ { x: 170, y: 0, w: 610, h: 445, turn: -5 },        // the Halo, top of the drawing -> left render
                     { x: 110, y: 470, w: 790, h: 530, turn: 4 } ],     // the Ribbon, below it -> right render
  };
  function heroHandoff(card, clone, pv, r1, D) {
    const regions = HERO_PIECES[slugOf(card)], heroes = [...pv.querySelectorAll(".pj-heroes img")];
    if (!regions || heroes.length < regions.length) return;
    const lit = parseFloat(clone.querySelector(".cover-marker").style.opacity) > .5;
    const src = clone.querySelector(lit ? ".cover-marker" : ".cover-sketch");
    const ir = src.getBoundingClientRect(), u = Math.min(ir.width, ir.height) / 1000;   // object-fit: contain
    const ox = ir.left + (ir.width - 1000 * u) / 2, oy = ir.top + (ir.height - 1000 * u) / 2;
    const pr = pv.getBoundingClientRect(), pb = getComputedStyle(body).backgroundColor;
    clone.querySelectorAll("img").forEach(i => i.style.visibility = "hidden");     // the pieces carry the drawing now
    // the page's words wait until the drawings have nearly landed, so nothing flies through text;
    // everything below the first block waits with them
    [...pv.querySelectorAll(".pj-head > :not(.pj-heroes)"), ...[...pv.querySelector(".pj")?.children || []].filter(el => !el.matches(".pj-head"))]
      .forEach(el => el.animate([{ opacity: 0 }, { opacity: 0, offset: .74 }, { opacity: 1 }], { duration: D, easing: "ease-out", fill: "backwards" }));
    regions.forEach((g, i) => {
      const hero = heroes[i], hr = hero.getBoundingClientRect();
      const to = { left: r1.left + hr.left - pr.left, top: r1.top + hr.top - pr.top, width: hr.width, height: hr.height };
      const piece = document.createElement("div"), img = document.createElement("img");
      piece.className = "hero-piece"; img.src = src.currentSrc || src.src; img.alt = "";
      Object.assign(piece.style, { position: "fixed", left: 0, top: 0, width: g.w * u + "px", height: g.h * u + "px", overflow: "hidden",
        zIndex: 60, pointerEvents: "none", mixBlendMode: "multiply", transformOrigin: "0 0", willChange: "transform, opacity" });
      Object.assign(img.style, { position: "absolute", left: -g.x * u + "px", top: -g.y * u + "px", width: 1000 * u + "px", height: 1000 * u + "px", maxWidth: "none" });
      piece.appendChild(img); document.body.appendChild(piece);
      // start: exactly where it is drawn on the card; end: fitted inside the render's frame
      const x0 = ox + g.x * u, y0 = oy + g.y * u, k = Math.min(to.width / (g.w * u), to.height / (g.h * u)) * .92;
      const x1 = to.left + (to.width - g.w * u * k) / 2, y1 = to.top + (to.height - g.h * u * k) / 2;
      const mid = (a, b, t) => a + (b - a) * t, cx = g.w * u / 2, cy = g.h * u / 2;
      const tf = (x, y, sc, r) => `translate(${x}px, ${y}px) translate(${cx * sc}px, ${cy * sc}px) rotate(${r}deg) translate(${-cx * sc}px, ${-cy * sc}px) scale(${sc})`;
      piece.animate([
        { transform: tf(x0, y0, 1, 0), opacity: 1 },
        { transform: tf(mid(x0, x1, .55), mid(y0, y1, .5), mid(1, k, .6), g.turn), opacity: 1, offset: .46 },
        { transform: tf(x1, y1, k, 0), opacity: 1, offset: .72 },
        { transform: tf(x1, y1, k, 0), opacity: 0 }],
        { duration: D, easing: "cubic-bezier(.45, 0, .25, 1)", fill: "forwards" }).finished.then(() => piece.remove());   // leaves a touch before the card does
      // the render shows through as the drawing lets go
      hero.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: D, easing: "ease-in-out", fill: "forwards" });
    });
  }
  function openWork(card) {
    if (workOpen || workBusy) return;
    workBusy = true; workOpen = true; workCard = card; savedY = Math.max(0, scrollY - ledeH());
    const side = MODES.find(mo => mo.panel === targetPanel) || MODES[mode];   // mid-flip: the side being flipped to
    route.go(`/${side.key}/${slugOf(card)}`, !route.quiet); route.quiet = false;
    if (open) setOpen(false);
    clearTimeout(closeTimer); pending = null;
    const inner = card.querySelector(".work-card-inner");
    const press = reduce ? null : inner.animate([{ transform: "scale(1)" }, { transform: "scale(.95)" }],
      { duration: 200, easing: "cubic-bezier(.4, 0, .6, 1)", fill: "forwards" });
    (press ? press.finished : Promise.resolve()).then(() => {
      // start the zoom from the pressed-in (95%) card, so it springs straight out to the page
      const rc = rectOf(card), k = press ? .95 : 1;
      const r0 = { left: rc.left + rc.width * (1 - k) / 2, top: rc.top + rc.height * (1 - k) / 2, width: rc.width * k, height: rc.height * k };
      const { z, clone, bg, panel } = zoomLayer(card, r0);
      const ink = getComputedStyle(panel).color;
      card.style.visibility = "hidden";
      // where the project page sits once the page is back at the top
      // (the title card may still be closing from its bio: measure as if it were already shut)
      const L0 = ledeH(), g = grid.getBoundingClientRect(), topAt0 = g.top + scrollY - L0 - Math.max(0, m.h0 - m.hBase);
      const r1 = { left: g.left, top: topAt0, width: g.width, height: Math.max(innerHeight - topAt0 + 40, 200) };
      if (Math.abs(scrollY - L0) > 1) scrollTo({ top: L0, behavior: reduce ? "auto" : "smooth" });
      const D = reduce ? 1 : 720;
      cards.forEach(el => { if (el !== card) el.animate(
        [{ opacity: 1 }, { opacity: 0 }], { duration: D * .6, easing: "ease-in", fill: "forwards" }); });
      grid.animate([{ transform: "scale(1)" }, { transform: "scale(1.04)" }], { duration: D, easing: EASE_Z, fill: "forwards" });
      const zoomA = z.animate([{ ...box(r0), borderRadius: getComputedStyle(card).borderRadius }, { ...box(r1) }], { duration: D, easing: EASE_Z, fill: "forwards" });
      // a project with its own page: that page is already laid out inside the expanding card, held
      // still where it will sit, so the card opens like a window onto it as the sketch fades away
      const tpl = document.getElementById("work-" + slugOf(card));
      if (tpl) {
        mountProject(slugOf(card));                                  // the real page loads behind, ready for the swap
        const pv = document.createElement("div"); pv.className = "work-zoom-page";
        pv.appendChild(tpl.content.cloneNode(true));
        pv.querySelectorAll("video").forEach(v => { v.removeAttribute("src"); v.removeAttribute("autoplay"); });
        pv.querySelectorAll("img").forEach(i => { i.loading = "eager"; });
        pv.querySelector(".pj-switch")?.classList.remove("is-ready");
        pv.style.width = r1.width + "px";
        z.insertBefore(pv, clone);
        pv.animate([{ transform: `translate(${r1.left - r0.left}px, ${r1.top - r0.top}px)` }, { transform: "translate(0, 0)" }],
                   { duration: D, easing: EASE_Z, fill: "forwards" });
        z.animate([{ backgroundColor: bg }, { backgroundColor: getComputedStyle(body).backgroundColor }], { duration: D * .5, easing: "ease-out", fill: "forwards" });
        clone.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.12)", opacity: 0, offset: .4 }, { transform: "scale(1.35)", opacity: 0 }],
                      { duration: D, easing: "ease-out", fill: "forwards" });
        if (!reduce && innerWidth >= 720) heroHandoff(card, clone, pv, r1, D);   // desktop: renders sit side by side
      } else
        clone.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.35)", opacity: 0 }], { duration: D, easing: "cubic-bezier(.5, 0, .9, .5)", fill: "forwards" });
      tweenWork(1, D);
      if (BACKFLAP) {
        if (!flipping) { stopHint(); lifted = false; flap.classList.remove("is-3d"); flap.style.removeProperty("--fa"); renderFlap(mode); }
        flapToBack();
      } else morphToggle(true);
      body.classList.add("is-work");
      zoomA.finished.catch(() => {}).then(() => setTimeout(() => {   // swap once the zoom has landed
        sheet.style.setProperty("--sheet-bg", bg); sheet.style.setProperty("--sheet-ink", ink);
        const alt = card.querySelector(`.face--front .panel--${targetPanel} .cover-sketch`)?.alt || "";
        sheetTitle.textContent = alt.split(",")[0] + " — project page";
        if (!sheet.querySelector(".pj")) mountProject(slugOf(card));
        grid.hidden = true; page.hidden = false; requestAnimationFrame(() => placeCurrent?.());
        if (!ledeDone) { ledeDone = true; stopTease(); body.classList.add("lede-off"); }
        scrollTo({ top: 0, behavior: "instant" }); collapse();          // the page is lined up at the top already
        grid.getAnimations().forEach(a => a.cancel());
        cards.forEach(el => el.getAnimations().forEach(a => { if (a.effect && a.effect.getKeyframes().some(k => "opacity" in k)) a.cancel(); }));
        card.style.visibility = ""; press?.cancel();
        requestAnimationFrame(() => { z.remove(); workBusy = false; });
      }, 20));
    });
  }
  function goBack() {
    if (!workOpen || workBusy) return;
    workBusy = true;
    sheet.classList.remove("is-framed", "is-unframing");
    route.go("/" + MODES[mode].key, !route.quiet); route.quiet = false;
    const card = workCard, sr = sheet.getBoundingClientRect();
    const r1 = { left: sr.left, top: sr.top, width: sr.width, height: Math.min(sr.height, innerHeight - sr.top + 40) };
    // back to the grid, where it was
    page.hidden = true; grid.hidden = false; body.classList.remove("is-work");
    unmountProject();
    active = -1; layoutGrid(false);
    scrollTo({ top: savedY, behavior: "instant" });
    collapse();
    const r0 = rectOf(card);
    const { z, clone } = zoomLayer(card, r1);
    card.style.visibility = "hidden";
    const D = reduce ? 1 : 640;
    cards.forEach(el => { if (el !== card) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D * .8, delay: D * .2, easing: "ease-out", fill: "backwards" }); });
    grid.animate([{ transform: "scale(1.04)" }, { transform: "scale(1)" }], { duration: D, easing: EASE_Z });
    z.animate([{ ...box(r1) }, { ...box(r0), borderRadius: getComputedStyle(card).borderRadius }], { duration: D, easing: EASE_Z, fill: "forwards" });
    clone.animate([{ transform: "scale(1.35)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: D, easing: "cubic-bezier(.1, .5, .5, 1)", fill: "forwards" });
    tweenWork(0, D);
    if (BACKFLAP) flapToMenu(); else morphToggle(false);
    setTimeout(() => {
      card.style.visibility = ""; z.remove();
      workOpen = false; workBusy = false; workCard = null;
    }, D + 20);
  }
  // ---------- 5b. Project pages ----------
  // A project is a <template id="work-<slug>"> in the page; opening its card clones it into the
  // sheet. Cards without one keep the plain placeholder sheet.
  const toTop = document.querySelector(".to-top");
  let placeCurrent = null;                                          // re-seats the open project's switch thumb on resize
  addEventListener("resize", () => placeCurrent?.());
  const blobbed = new Map();                                         // data: video -> blob: URL (Safari won't stream data: video)
  function mountProject(slug) {
    unmountProject();
    const tpl = document.getElementById("work-" + slug);
    if (!tpl) {                                                      // no case study yet: a short placeholder and the footer
      const pj = document.createElement("div"); pj.className = "pj pj-soon-page";
      pj.innerHTML = `<section class="pj-card pj-soon"><h1 class="pj-soon-title"></h1><p>Case study coming soon.</p></section>`;
      pj.querySelector("h1").textContent = workName(slug);
      pj.appendChild(workFoot(slug));
      sheet.classList.add("has-project"); sheet.appendChild(pj);
      pj.querySelectorAll(".pj-card, .pj-nextwork").forEach(el => window.__smooth?.(el));
      requestAnimationFrame(onScrollTop);
      return;
    }
    const frag = tpl.content.cloneNode(true);
    frag.querySelectorAll("video[src^='data:']").forEach(v => {
      const src = v.getAttribute("src");
      if (blobbed.has(src)) { v.src = blobbed.get(src); return; }
      v.removeAttribute("src");
      fetch(src).then(r => r.blob()).then(b => { const u = URL.createObjectURL(b); blobbed.set(src, u); v.src = u;
        const r = v.getBoundingClientRect(); if (!v.closest("[hidden]") && r.bottom > innerHeight * .33 && r.top < innerHeight * .67) v.play?.().catch(() => {}); });
    });
    sheet.classList.add("has-project");
    sheet.appendChild(frag);
    const pj = sheet.querySelector(".pj");
    pj.appendChild(workFoot(slug));
    pj.querySelectorAll(".pj-card, .pj-nextwork").forEach(el => window.__smooth?.(el));
    requestAnimationFrame(onScrollTop);
    watchVideos(pj);   // continuous corners, as everywhere else
    setupFinals(pj);
    // the switch's dark thumb: stretches across to the new side first, then its far edge lets go
    // and it shrinks onto the new button with a small sideways bounce
    const sw = pj.querySelector(".pj-switch"), thumb = sw?.querySelector(".pj-switch-thumb");
    const boxOf = b => ({ left: b.offsetLeft + "px", width: b.offsetWidth + "px" });
    const placeThumb = () => { const on = sw?.querySelector('[aria-pressed="true"]'); if (!thumb || !on) return;
      thumb.getAnimations().forEach(a => a.cancel()); Object.assign(thumb.style, boxOf(on)); sw.classList.add("is-ready"); };
    function slideThumb(from, to) {
      if (!thumb || reduce || from === to) return placeThumb();
      const a = { l: from.offsetLeft, w: from.offsetWidth }, b = { l: to.offsetLeft, w: to.offsetWidth };
      const right = b.l > a.l, L = Math.min(a.l, b.l), span = Math.max(a.l + a.w, b.l + b.w) - L, o = 10;
      const k = (l, w) => ({ left: l + "px", width: w + "px" });
      const frames = right
        ? [k(a.l, a.w), k(L, span), k(b.l + o, b.w - o), k(b.l - o * .4, b.w + o * .4), k(b.l + o * .15, b.w - o * .15), k(b.l, b.w)]
        : [k(a.l, a.w), k(L, span), k(b.l, b.w - o), k(b.l, b.w + o * .4), k(b.l, b.w - o * .15), k(b.l, b.w)];
      thumb.getAnimations().forEach(x => x.cancel());
      thumb.animate(frames.map((f, i) => ({ ...f, offset: [0, .38, .66, .82, .93, 1][i] })),
                    { duration: 720, easing: "cubic-bezier(.45, 0, .2, 1)" });
      Object.assign(thumb.style, boxOf(to));
    }
    requestAnimationFrame(placeThumb); placeCurrent = placeThumb;
    // page turn between the parts: the card hinges on its left edge like a book page.
    // forward (Halo -> Ribbon): the Halo page lifts and turns over to the left, uncovering Ribbon;
    // back (Ribbon -> Halo): the Halo page swings back in from the left and lands over Ribbon.
    let turning = false;
    function turnPage(fromEl, toEl, forward) {
      const D = 1000, slotTop = fromEl.offsetTop;
      pj.style.position = "relative";
      const midY = scrollY + innerHeight / 2 - (pj.getBoundingClientRect().top + scrollY);
      const leaf = (forward ? fromEl : toEl).cloneNode(true);
      leaf.hidden = false; leaf.classList.add("pj-leaf");
      // videos can't be cloned mid-play: freeze their current frame onto the turning page
      const srcEl = forward ? fromEl : toEl, vids = srcEl.querySelectorAll("video");
      leaf.querySelectorAll("video").forEach((v, i) => {
        const o = vids[i], c = document.createElement("canvas"), im = document.createElement("img");
        c.width = o.videoWidth || 16; c.height = o.videoHeight || 9;
        try { c.getContext("2d").drawImage(o, 0, 0, c.width, c.height); im.src = c.toDataURL("image/jpeg", .85); } catch (e) {}
        im.className = v.className; im.style.cssText = v.style.cssText; im.alt = "";
        v.replaceWith(im);
      });
      // only what's on screen turns: clip the page to the viewport (plus a margin)
      const pjTop = pj.getBoundingClientRect().top + scrollY, vTop = scrollY - pjTop - slotTop, vBot = vTop + innerHeight;
      leaf.style.clipPath = `inset(${Math.max(0, vTop - 40)}px -40px calc(100% - ${vBot + 40}px) -40px)`;
      Object.assign(leaf.style, { position: "absolute", left: 0, right: 0, top: slotTop + "px", margin: 0, zIndex: 5,
        transformOrigin: "0 " + (midY - slotTop) + "px", backfaceVisibility: "hidden", pointerEvents: "none" });
      const shade = document.createElement("div"); shade.className = "pj-leaf-shade"; leaf.appendChild(shade);
      // the page underneath during the turn
      const under = forward ? toEl : fromEl;
      fromEl.hidden = !forward ? false : true; toEl.hidden = forward ? false : true;
      if (!forward) { fromEl.hidden = false; }
      pj.appendChild(leaf);
      const ease = "cubic-bezier(.55, .05, .3, 1)";
      const pers = `perspective(2600px) translateZ(0)`;
      const kf = forward
        ? [{ transform: `${pers} rotateY(0deg)` }, { transform: `${pers} rotateY(-100deg) scale(1.01)`, offset: .55 }, { transform: `${pers} rotateY(-180deg)` }]
        : [{ transform: `${pers} rotateY(-180deg)` }, { transform: `${pers} rotateY(-80deg) scale(1.01)`, offset: .45 }, { transform: `${pers} rotateY(0deg)` }];
      const turn = leaf.animate(kf, { duration: D, easing: ease, fill: "forwards" });
      shade.animate(forward ? [{ opacity: 0 }, { opacity: .55, offset: .5 }, { opacity: .55 }] : [{ opacity: .55 }, { opacity: .55, offset: .5 }, { opacity: 0 }],
                    { duration: D, easing: ease, fill: "forwards" });
      const dim = under.animate(forward ? [{ filter: "brightness(.82)" }, { filter: "brightness(1)" }] : [{ filter: "brightness(1)" }, { filter: "brightness(.82)" }],
                    { duration: D, easing: ease });
      return turn.finished.catch(() => {}).then(() => { fromEl.hidden = true; toEl.hidden = false; leaf.remove(); });
    }
    // desktop: an open book with the spine down the middle. Going forward, the right half of the
    // current page lifts and turns over the spine; its back carries the left half of the next page.
    // Going back, the left half turns the other way.
    function frozenClone(el) {
      // copied as markup with every <video> already swapped for a still image, so no second video
      // element is ever made: on iPhones a copied video can take over the real one's picture,
      // leaving the page's own player blank after a turn
      const vids = el.querySelectorAll("video"), t = document.createElement("template");
      t.innerHTML = el.outerHTML.replace(/<video\b[^>]*>[\s\S]*?<\/video>/g, '<img data-vstill alt="">');
      const c = t.content.firstElementChild;
      c.hidden = false;
      c.querySelectorAll("[data-vstill]").forEach((im, i) => {   // a still of the current frame (an image survives being copied again; a canvas doesn't)
        const o = vids[i]; if (!o) return;
        const cv = document.createElement("canvas");
        cv.width = o.videoWidth || 16; cv.height = o.videoHeight || 9;
        try { if (o.readyState >= 2) { cv.getContext("2d").drawImage(o, 0, 0, cv.width, cv.height); im.src = cv.toDataURL("image/jpeg", .85); } } catch (e) {}
        im.className = o.className; im.style.cssText = o.style.cssText; im.removeAttribute("data-vstill");
      });
      return c;
    }
    function turnSpread(fromEl, toEl, forward) {
      const D = 1000, slotTop = fromEl.offsetTop;
      // the seam sits exactly on the card's centre line: measured from its unrounded width
      const W = fromEl.getBoundingClientRect().width, half = W / 2;
      pj.style.position = "relative";
      const pjTop = pj.getBoundingClientRect().top + scrollY;
      const vTop = scrollY - pjTop - slotTop - 60, vBot = vTop + innerHeight + 120;   // the on-screen band, relative to the card
      const H = Math.max(fromEl.offsetHeight, toEl.offsetHeight);
      const fromC = frozenClone(fromEl), toC = frozenClone(toEl);
      const place = (el, left, width) => Object.assign(el.style, { position: "absolute", top: slotTop + "px", left: left + "px", width: width + "px",
                                                              height: H + "px", margin: 0, overflow: "hidden", pointerEvents: "none" });
      const halfOf = (clone, side) => {                     // one half of a page, cut to the on-screen band
        const box = document.createElement("div");
        const c = clone.cloneNode(true); Object.assign(c.style, { position: "absolute", top: 0, left: (side === "right" ? -half : 0) + "px", width: W + "px", margin: 0 });
        box.appendChild(c);
        box.style.clipPath = `inset(${Math.max(0, vTop)}px 0 calc(100% - ${vBot}px) 0)`;
        return box;
      };
      // static half: the old page's half on the far side of the spine, until the leaf lands on it
      const still = halfOf(fromC, forward ? "left" : "right"); place(still, forward ? 0 : half, half); still.style.zIndex = 4;
      // the leaf: front = old page's turning half, back = new page's other half
      const leaf = document.createElement("div"); place(leaf, forward ? half : 0, half);
      Object.assign(leaf.style, { overflow: "visible", zIndex: 5, transformStyle: "preserve-3d",
        transformOrigin: (forward ? "0 " : "100% ") + Math.round((vTop + vBot) / 2) + "px" });
      const front = halfOf(fromC, forward ? "right" : "left"), back = halfOf(toC, forward ? "left" : "right");
      [front, back].forEach(f => Object.assign(f.style, { position: "absolute", inset: 0, overflow: "hidden", backfaceVisibility: "hidden" }));
      back.style.transform = "rotateY(180deg)";
      const sf = document.createElement("div"), sb = document.createElement("div");
      sf.className = sb.className = "pj-leaf-shade";
      sf.style.background = `linear-gradient(${forward ? 90 : 270}deg, rgba(0,0,0,.28), rgba(0,0,0,0) 70%)`;
      sb.style.background = `linear-gradient(${forward ? 270 : 90}deg, rgba(0,0,0,.28), rgba(0,0,0,0) 70%)`;
      front.appendChild(sf); back.appendChild(sb);
      leaf.append(front, back);
      fromEl.hidden = true; toEl.hidden = false;           // the new page sits underneath
      pj.append(still, leaf);
      const ease = "cubic-bezier(.55, .05, .3, 1)", per = "perspective(2400px)", dir = forward ? -1 : 1;
      const turn = leaf.animate([{ transform: `${per} rotateY(0deg)` }, { transform: `${per} rotateY(${dir * 90}deg) translateZ(30px)`, offset: .5 },
                                 { transform: `${per} rotateY(${dir * 180}deg)` }], { duration: D, easing: ease, fill: "forwards" });
      sf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D / 2, easing: "ease-in", fill: "forwards" });
      sb.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: D, easing: "ease-out", fill: "forwards" });
      return turn.finished.catch(() => {}).then(() => { still.remove(); leaf.remove(); });
    }
    // Card flip (every width): the whole part card turns over on its own vertical centre line,
    // like a playing card: the old part on its face, the new part on its back. It eases back a
    // little as it turns (lifting off the page) and settles flat. Only the on-screen band is drawn.
    function turnCard(fromEl, toEl, forward) {
      const D = 900, slotTop = fromEl.offsetTop;
      const W = fromEl.getBoundingClientRect().width;
      pj.style.position = "relative";
      const pjTop = pj.getBoundingClientRect().top + scrollY;
      const vTop = scrollY - pjTop - slotTop - 60, vBot = vTop + innerHeight + 120;
      const H = Math.max(fromEl.offsetHeight, toEl.offsetHeight), mid = Math.round((Math.max(0, vTop) + Math.min(H, vBot)) / 2);
      const fromC = frozenClone(fromEl), toC = frozenClone(toEl);
      const faceOf = clone => {
        const box = document.createElement("div");
        Object.assign(clone.style, { position: "absolute", top: 0, left: 0, width: W + "px", margin: 0 });
        box.appendChild(clone);
        Object.assign(box.style, { position: "absolute", inset: 0, overflow: "hidden", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
          clipPath: `inset(${Math.max(0, vTop)}px 0 calc(100% - ${vBot}px) 0 round 24px)` });
        return box;
      };
      const card = document.createElement("div");
      Object.assign(card.style, { position: "absolute", top: slotTop + "px", left: 0, width: W + "px", height: H + "px", margin: 0,
        pointerEvents: "none", zIndex: 5, transformStyle: "preserve-3d", transformOrigin: `50% ${mid}px` });
      const front = faceOf(fromC), back = faceOf(toC);
      back.style.transform = "rotateY(180deg)";
      const sf = document.createElement("div"), sb = document.createElement("div");
      sf.className = sb.className = "pj-leaf-shade";
      sf.style.background = sb.style.background = "rgba(0,0,0,.22)";
      front.appendChild(sf); back.appendChild(sb);
      card.append(front, back);
      fromEl.hidden = true; toEl.hidden = false;
      toEl.style.visibility = "hidden";                     // nothing shows behind the card while it is edge-on
      pj.append(card);
      const dir = forward ? -1 : 1, per = "perspective(2600px)";
      const flipA = card.animate([
        { transform: `${per} rotateY(0deg) scale(1)` },
        { transform: `${per} rotateY(${dir * 90}deg) scale(.9)`, offset: .5 },
        { transform: `${per} rotateY(${dir * 180}deg) scale(1)` }],
        { duration: D, easing: "cubic-bezier(.6, .05, .35, 1)", fill: "forwards" });
      sf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D / 2, easing: "ease-in", fill: "forwards" });
      sb.animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: D, easing: "ease-out", fill: "forwards" });
      return flipA.finished.catch(() => {}).then(() => { toEl.style.visibility = ""; card.remove(); });
    }
    const show = (part, scroll) => {
      const was = sw?.querySelector('[aria-pressed="true"]');
      const fromEl = pj.querySelector(".pj-part:not([hidden])"), toEl = pj.querySelector(`.pj-part[data-part="${part}"]`);
      pj.querySelectorAll(".pj-switch [data-show]").forEach(b => b.setAttribute("aria-pressed", b.dataset.show === part));
      slideThumb(was, sw?.querySelector('[aria-pressed="true"]'));
      const go = () => {
        if (!fromEl || fromEl === toEl || reduce || turning) { pj.querySelectorAll(".pj-part").forEach(el => { el.hidden = el.dataset.part !== part; }); return; }
        turning = true;
        turnCard(fromEl, toEl, part !== "halo").then(() => { turning = false; requestAnimationFrame(onScrollTop); });
      };
      if (scroll) {
        // bring the Halo/Ribbon toggle into view just under the top bar, and turn the card only
        // once the page has stopped moving (a long scroll back from the end takes longer)
        const swEl = pj.querySelector(".pj-switch"), bar = document.querySelector(".topbar");
        const barH = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;   // the top bar (back button) floats over the page
        const y = Math.max(0, swEl.getBoundingClientRect().top + scrollY - barH - 12);
        if (Math.abs(scrollY - y) < 2) go();
        else {
          scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
          let last = -1, still = 0, t0 = performance.now();
          const wait = () => {
            if (Math.abs(scrollY - last) < .5) still++; else still = 0;
            last = scrollY;
            if (still >= 4 || performance.now() - t0 > 2500) go(); else requestAnimationFrame(wait);
          };
          requestAnimationFrame(wait);
        }
      }
      else go();
      requestAnimationFrame(onScrollTop);
    };
    pj.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.show) show(b.dataset.show, false);
      else if (b.dataset.go) show(b.dataset.go, true);
    });
  }
  // Final product shots on phones: the strip steps on by itself, holding about a second on each
  // photo (it waits while a finger is on it, and only runs while on screen); tapping a photo
  // lifts it out of the page to full width over an 80% black, and a tap anywhere puts it back.
  let finalsTimers = [];
  function setupFinals(pj) {
    pj.querySelectorAll(".pj-finals").forEach(strip => {
      const imgs = [...strip.querySelectorAll(".pj-final")];
      let seen = false, held = 0, timer = 0;
      new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .6 }).observe(strip);
      strip.addEventListener("touchstart", () => { held = performance.now(); }, { passive: true });
      strip.addEventListener("pointerdown", () => { held = performance.now(); });
      const step = () => {
        timer = setTimeout(step, 1000 + 450);                        // a second's hold plus the glide
        if (!phone() || !seen || reduce || document.hidden || strip.offsetParent === null || document.querySelector(".pj-lightbox") || performance.now() - held < 3000) return;
        const at = Math.round(strip.scrollLeft / (imgs[1].offsetLeft - imgs[0].offsetLeft));
        const next = at + 1 >= imgs.length || strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 2 ? 0 : at + 1;
        strip.scrollTo({ left: imgs[next].offsetLeft - imgs[0].offsetLeft, behavior: "smooth" });
      };
      timer = setTimeout(step, 1000); finalsTimers.push(() => clearTimeout(timer));
    });
    // phones: every photo on the page can be tapped to see it whole
    pj.querySelectorAll("img").forEach(img => {
      if (img.closest("button, a")) return;
      img.classList.add("pj-liftable");
      img.addEventListener("click", () => { if (phone()) liftPhoto(img); });
    });
  }
  // while a photo is up the page underneath holds still: no scrolling by touch, wheel or keys;
  // a tap on the black puts the photo back
  const holdStill = e => { if (document.querySelector(".pj-lightbox")) e.preventDefault(); };
  addEventListener("touchmove", holdStill, { passive: false });
  addEventListener("wheel", holdStill, { passive: false });
  addEventListener("keydown", e => {
    if (!document.querySelector(".pj-lightbox")) return;
    if (e.key === "Escape") document.querySelector(".pj-lightbox").click();
    else if (["ArrowDown","ArrowUp","PageDown","PageUp"," ","End","Home"].includes(e.key)) e.preventDefault();
  });
  function liftPhoto(img) {
    const r = img.getBoundingClientRect(), box = document.createElement("div"), big = img.cloneNode();
    box.className = "pj-lightbox"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", img.alt);
    const nw = img.naturalWidth || 4, nh = img.naturalHeight || 3;
    const W = innerWidth - 24, H = Math.min(innerHeight - 48, W * nh / nw), w = H * nw / nh;   // the whole photo, as wide as fits
    const fx = (innerWidth - w) / 2, fy = (innerHeight - H) / 2;
    Object.assign(big.style, { width: w + "px", height: H + "px", objectFit: "cover" });
    big.removeAttribute("class"); big.removeAttribute("loading");
    box.appendChild(big); document.body.appendChild(box);
    // from the cropped tile to the whole photo without stretching: one even scale, with the crop
    // drawn as an inset that opens up as it grows
    const ics = getComputedStyle(img), contain = ics.objectFit === "contain", rad = parseFloat(ics.borderTopLeftRadius) || 0;
    const [px, py] = (ics.objectPosition || "50% 50%").split(" ").map(v => v.endsWith("%") ? parseFloat(v) / 100 : .5);
    const at = rr => {
      if (contain) { const k = Math.min(rr.width / w, rr.height / H);
        return { t: `translate(${rr.left + rr.width / 2 - k * w / 2}px, ${rr.top + rr.height / 2 - k * H / 2}px) scale(${k})`, c: "inset(0px 0px round 0px)" }; }
      // cover: the photo at one even scale, positioned as object-position places it, with the crop as an inset
      const k = Math.max(rr.width / w, rr.height / H), ex = w - rr.width / k, ey = H - rr.height / k;
      const l = ex * px, t = ey * py;
      return { t: `translate(${rr.left - l * k}px, ${rr.top - t * k}px) scale(${k})`,
               c: `inset(${t}px ${ex - l}px ${ey - t}px ${l}px round ${rad / k}px)` }; };
    const from = at(r), to = { t: `translate(${fx}px, ${fy}px) scale(1)`, c: "inset(0px 0px round 12px)" };
    big.style.transform = to.t; big.style.clipPath = to.c; big.style.borderRadius = "0";
    big.animate([{ transform: from.t, clipPath: from.c }, { transform: to.t, clipPath: to.c }],
                { duration: reduce ? 1 : 440, easing: "cubic-bezier(.2, .9, .25, 1.04)" });
    img.style.visibility = "hidden";
    requestAnimationFrame(() => box.classList.add("is-on"));
    box.addEventListener("click", () => {
      const back = at(img.getBoundingClientRect());
      box.classList.remove("is-on");
      big.animate([{ transform: to.t, clipPath: to.c }, { transform: back.t, clipPath: back.c }], { duration: reduce ? 1 : 320, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" })
        .finished.then(() => { img.style.visibility = ""; box.remove(); });
    }, { once: true });
  }
  // Project videos play only while they are on screen (at least a third showing) and pause
  // when they leave it, so nothing starts on page load. A paused video that hasn't played yet
  // is nudged to its first frame so phones show a picture instead of an empty player; and it
  // re-checks when a part is switched in, since the part was hidden until then.
  let vidIO = null;
  function watchVideos(pj) {
    vidIO?.disconnect();
    const vids = [...pj.querySelectorAll("video")];
    vids.forEach(v => {
      v.removeAttribute("autoplay"); v.autoplay = false; v.muted = true; v.pause();
      const firstFrame = () => { if (v.paused && v.currentTime < .01) { try { v.currentTime = .01; } catch (e) {} } };
      v.addEventListener("loadedmetadata", firstFrame); if (v.readyState >= 1) firstFrame();
    });
    vidIO = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting && e.intersectionRatio >= .33 && !document.hidden) v.play?.().catch(() => {});
      else v.pause();
    }), { threshold: [0, .33, .6] });
    vids.forEach(v => vidIO.observe(v));
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) sheet.querySelectorAll(".pj video").forEach(v => v.pause()); });
  // ---------- 5b2. Previous / next project ----------
  // Every work page ends with its legal note (centred, one or two lines) and buttons to the
  // previous and next work on the same side, in grid order. Going between works doesn't return
  // to the grid: the page steps back to 80%, slides out as the next page (also at 80%) slides
  // in from the side it's coming from, and the new page grows back to full size.
  const LEGAL = {
    "halo-ribbon": ["Project carried out at VISO Inc. All intellectual property and technical drawings belong to VISO Inc. Sensitive proprietary data and identifiers have been redacted.",
                    "Digital content shown courtesy of Tim Hortons and belongs to Tim Hortons."],
    "viso": ["Work carried out at VISO Inc. All intellectual property, product designs and technical drawings belong to VISO Inc. and its clients. Sensitive proprietary data and identifiers have been redacted.",
             "Client names, trademarks and content shown belong to their respective owners and appear for portfolio purposes only."],
    "goodeat": ["Personal project, designed and developed by Simon Su."],
  };
  const sideWorks = () => cards.map(el => el.querySelector(`.face--front .panel--${MODES[mode].panel} .cover-sketch[data-slug]`)).filter(Boolean)
    .map(i => ({ slug: i.dataset.slug, name: i.alt.split(",")[0] }));
  const workName = slug => (cards.map(el => el.querySelector(`.cover-sketch[data-slug="${slug}"]`)).find(Boolean)?.alt || slug).split(",")[0];
  const CHEVP = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  function workFoot(slug) {
    const list = sideWorks(), i = list.findIndex(w => w.slug === slug), prev = list[i - 1], next = list[i + 1];
    const f = document.createElement("footer"); f.className = "pj-foot";
    const legal = LEGAL[slug];
    if (legal) { const p = document.createElement("p"); p.className = "pj-legal"; legal.forEach(t => { const sp = document.createElement("span"); sp.textContent = t; p.appendChild(sp); }); f.appendChild(p); }
    const nav = document.createElement("nav"); nav.className = "pj-nav"; nav.setAttribute("aria-label", "More work");
    const btn = (w, dir) => { const b = document.createElement("button"); b.type = "button"; b.className = "pj-nextwork" + (dir < 0 ? " is-prev" : "");
      b.dataset.goWork = w.slug; b.dataset.dir = dir; b.setAttribute("aria-label", `${dir < 0 ? "Previous" : "Next"} project: ${w.name}`);
      b.innerHTML = dir < 0
        ? `<span class="pj-nextwork-in">${CHEVP("m15 18-6-6 6-6")}<span class="pj-prev-text"><span class="pj-nextwork-t"></span><span class="pj-prev-word">Previous</span></span></span>`
        : `<span class="pj-nextwork-in"><span class="pj-nextwork-k">Next<span class="pj-k-long"> project</span></span><span class="pj-nextwork-t"></span>${CHEVP("m9 18 6-6-6-6")}</span>`;
      if (dir < 0) try { b.style.width = backWidths().col + "px"; } catch (e) {}   // starts at the shrunk back card's width
      b.querySelector(".pj-nextwork-t").textContent = w.name; return b; };
    if (prev) nav.appendChild(btn(prev, -1));
    if (next) nav.appendChild(btn(next, 1));
    if (nav.children.length) f.appendChild(nav);
    return f;
  }
  sheet.addEventListener("click", e => {
    const b = e.target.closest("[data-go-work]"); if (b) swapWork(b.dataset.goWork, +b.dataset.dir || 1);
  });
  function swapWork(slug, dir) {
    if (workBusy || !workOpen) return;
    const side = MODES[mode];
    const card = cards.find(el => el.querySelector(`.face--front .panel--${side.panel} .cover-sketch[data-slug="${slug}"]`));
    if (!card) return;
    if (reduce) { route.go(`/${side.key}/${slug}`, true); placeWork(card); scrollTo({ top: 0, behavior: "instant" }); collapse(); return; }
    workBusy = true;
    route.go(`/${side.key}/${slug}`, true);
    const layer = document.createElement("div"); layer.className = "work-swap";
    const seat = (el, r) => { Object.assign(el.style, { position: "absolute", left: r.left + "px", top: r.top + "px", width: r.width + "px", margin: 0,
      transformOrigin: `${innerWidth / 2 - r.left}px ${innerHeight / 2 - r.top}px`, willChange: "transform" }); return el; };
    sheet.classList.add("is-framed");   // both copies travel as framed cards
    const out = seat(frozenCopy(sheet), sheet.getBoundingClientRect());
    layer.appendChild(out); body.appendChild(layer);
    // the real page changes underneath, already back at its top
    page.style.visibility = "hidden";
    const c0 = lastC;
    placeWork(card);
    heldC = null; scrollTo({ top: 0, behavior: "instant" }); collapse();   // lay the new page out as it will rest: title card open
    const inc = seat(frozenCopy(sheet), sheet.getBoundingClientRect());
    heldC = c0; apply(c0);                                               // …but the title card stays as it was until the new page grows
    inc.querySelectorAll("img").forEach(i => { i.loading = "eager"; });
    layer.appendChild(inc);
    const X = innerWidth * 1.02 * dir, T = 1150, e = "cubic-bezier(.45, 0, .2, 1)";
    out.animate([{ transform: "scale(1)", easing: e }, { transform: "scale(.8)", offset: .27, easing: e },
                 { transform: `translateX(${-X}px) scale(.8)`, offset: .7 }, { transform: `translateX(${-X}px) scale(.8)` }], { duration: T, fill: "forwards" });
    inc.animate([{ transform: `translateX(${X}px) scale(.8)` }, { transform: `translateX(${X}px) scale(.8)`, offset: .27, easing: e },
                 { transform: "scale(.8)", offset: .7, easing: "cubic-bezier(.3, .9, .3, 1.02)" }, { transform: "scale(1)" }], { duration: T, fill: "forwards" })
      .finished.then(() => { heldC = null; apply(0); page.style.visibility = ""; layer.remove(); workBusy = false; requestAnimationFrame(() => placeCurrent?.()); unframeWhenLoaded(); });
    // the title card opens in step with the new page growing to full size (the last 30% of the
    // turn), on the same curve, so the two land together
    if (c0 > 0.001) {
      const grow = bezier(.3, .9, .3, 1.02), t0 = document.timeline.currentTime, a0 = .7 * T;
      const step = () => {
        if (heldC == null) return;
        const p = clamp(((document.timeline.currentTime - t0) - a0) / (T - a0));
        heldC = c0 * Math.max(0, 1 - grow(p)); apply(heldC);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }
  // CSS-style cubic-bezier(x1, y1, x2, y2) as a function of time 0..1
  function bezier(x1, y1, x2, y2) {
    const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
    return x => { if (x <= 0) return 0; if (x >= 1) return 1;
      let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; if (f(x1, x2, t) < x) lo = t; else hi = t; }
      return f(y1, y2, t); };
  }
  // the frame comes off once the new page's pictures have arrived (or after 2.5 s at most)
  function unframeWhenLoaded() {
    const imgs = [...sheet.querySelectorAll(".pj img")].filter(i => i.getBoundingClientRect().top < innerHeight * 1.5);
    imgs.forEach(i => { i.loading = "eager"; });
    const ready = Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise(r => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); })));
    const slug = slugOf(workCard);
    Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(() => {
      if (!(workCard && slugOf(workCard) === slug && !workBusy)) return;
      sheet.classList.add("is-unframing"); sheet.classList.remove("is-framed");
      setTimeout(() => sheet.classList.remove("is-unframing"), 600);
    }, 250));
  }
  function frozenCopy(el) {
    // copied as markup with every <video> already swapped for a still image, so no second video
    // element is ever made: on iPhones a copied video can take over the real one's picture,
    // leaving the page's own player blank after a turn
    const vids = el.querySelectorAll("video"), t = document.createElement("template");
    t.innerHTML = el.outerHTML.replace(/<video\b[^>]*>[\s\S]*?<\/video>/g, '<img data-vstill alt="">');
    const c = t.content.firstElementChild;
    c.hidden = false;
    c.querySelectorAll("[data-vstill]").forEach((im, i) => {   // a still of the current frame (an image survives being copied again; a canvas doesn't)
      const o = vids[i]; if (!o) return;
      const cv = document.createElement("canvas");
      cv.width = o.videoWidth || 16; cv.height = o.videoHeight || 9;
      try { if (o.readyState >= 2) { cv.getContext("2d").drawImage(o, 0, 0, cv.width, cv.height); im.src = cv.toDataURL("image/jpeg", .85); } } catch (e) {}
      im.className = o.className; im.style.cssText = o.style.cssText; im.removeAttribute("data-vstill");
    });
    return c;
  }
  // put a work's page in the sheet (used when going work to work)
  function placeWork(card) {
    workCard = card;
    const slug = slugOf(card);
    sheetTitle.textContent = workName(slug) + " — project page";
    mountProject(slug);
  }
  // ---------- 5c. 404 ----------
  // Any address the site doesn't have opens this in place of the grid, like a work page: the
  // title card and section card stay, the section card is the way back (to Physical), and the
  // page holds Simon's 404 and a small game: a doodled UFO dodging the cover sketches.
  let errStop = null;
  function openError() {
    if (workOpen && workCard) { route.quiet = true; goBack(); setTimeout(openError, 700); return; }
    if (errOpen) return;
    errOpen = true;
    if (!ledeDone) { ledeDone = true; stopTease(); body.classList.add("lede-off"); }
    if (mode !== 0) setModeNow(0);                                   // the grid behind waits on Physical
    stopHint(); lifted = false; flap.classList.remove("is-3d"); flap.style.removeProperty("--fa");
    renderFlap(0); flap.setAttribute("aria-label", "Back to work");
    unmountProject();
    const frag = document.getElementById("error-404").content.cloneNode(true);
    sheet.classList.add("has-project"); sheet.appendChild(frag);
    sheetTitle.textContent = "Page not found";
    grid.hidden = true; page.hidden = false; body.classList.add("is-404");
    scrollTo({ top: 0, behavior: "instant" }); collapse();
    const err = sheet.querySelector(".err");
    const fit = () => { const gap = parseFloat(getComputedStyle(root).getPropertyValue("--card-gap")) || 12;
      err.style.setProperty("--err-h", Math.max(440, innerHeight - err.getBoundingClientRect().top - gap) + "px"); };
    requestAnimationFrame(fit);
    const barRO = new ResizeObserver(() => requestAnimationFrame(fit)); barRO.observe(topbar);   // the intro opening/closing changes the room left
    errStop = ufoGame(err, fit);
    const stopGame = errStop; errStop = () => { barRO.disconnect(); stopGame(); };
    if (!reduce) err.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }
  // the section card on the 404: it turns over like any flip, "Back to work" falling away to
  // show Physical, while the 404 hands the page back to the Physical grid
  function backToWork() {
    if (flipping) return;
    const fa0 = faNow();                                            // read the lift before the hint lets go of it
    flipping = true; stopHint();
    flap.style.setProperty("--fa", fa0);                            // hold the pose: no snap back to flat
    renderFlap(0, 1);                                               // Back to work over Physical
    route.go("/" + MODES[0].key, true);
    const land = () => { flap.getAnimations().forEach(x => x.cancel()); flipping = false; flap.classList.remove("is-3d"); flap.style.removeProperty("--fa"); closeError(); };
    if (reduce) return land();
    flap.classList.add("is-3d");
    // riffling through the stack: Physical (black) folds down first, then Digital (white), then
    // Frames (colour), each a beat after the last and each showing Physical's lower half as it
    // lands, until Physical is all that's left; the last one settles with a small bounce
    const [lf, lw] = [...flap.querySelectorAll(".flap-leaf.is-layer")], main = flap.querySelector(".flap-leaf:not(.is-layer)");
    const D = 560, ease = "cubic-bezier(.55, 0, .7, .4)";
    const fold = (el, from, delay, last) => el.animate(
      last ? [{ transform: `rotateX(${-from}deg)` }, { transform: "rotateX(-180deg)", offset: .7 }, { transform: "rotateX(-168deg)", offset: .82 },
              { transform: "rotateX(-180deg)", offset: .92 }, { transform: "rotateX(-177deg)", offset: .97 }, { transform: "rotateX(-180deg)" }]
           : [{ transform: `rotateX(${-from}deg)` }, { transform: "rotateX(-180deg)" }],
      { duration: last ? D * 1.45 : D * (1 - from / 260), delay, easing: last ? "cubic-bezier(.45, 0, .4, 1)" : ease, fill: "forwards" }).finished;
    const a = flap.animate([{ "--fa": fa0 }, { "--fa": 180 }], { duration: D * (1 - fa0 / 260), easing: ease, fill: "forwards" }).finished;
    const b = lw ? fold(lw, fa0 * .62, 150) : Promise.resolve();
    const c = lf ? fold(lf, fa0 * .26, 300, true) : Promise.resolve();
    Promise.all([a, b, c]).then(land);
    setTimeout(() => { if (errOpen) { const err = sheet.querySelector(".err");
      err?.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(10px)" }], { duration: 300, easing: "ease-in", fill: "forwards" }); } }, 420);
  }
  // leaving the 404 (the section card, the title, or a link): the grid comes back in its place
  function closeError() {
    if (!errOpen) return;
    errOpen = false;
    renderFlap(mode); flap.setAttribute("aria-label", `Showing ${MODES[mode].word.toLowerCase()}. Flip to show ${MODES[(mode + 1) % 3].word.toLowerCase()}`);
    page.hidden = true; grid.hidden = false; body.classList.remove("is-404");
    unmountProject(); active = -1; measure(); layoutGrid(false);
    scrollTo({ top: 0, behavior: "instant" }); collapse();
    if (!reduce) grid.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 460, easing: "cubic-bezier(.2, .8, .2, 1)" });
    queueLit();
  }
  function ufoGame(err, fit) {
    const cv = err.querySelector(".err-game"), ctx = cv.getContext("2d"), big = err.querySelector(".err-404 img");
    const bigF = [...err.querySelectorAll("[data-big]")].map(i => i.src), ufoF = [...err.querySelectorAll("[data-ufo]")];
    const note = err.querySelector(".err-note img"), noteF = [...err.querySelectorAll("[data-note]")].map(i => i.src);
    const COVERS = [...err.querySelectorAll("[data-ob]")];
    const INK = "#1b1b1b", RED = "#c8102e", small = () => innerWidth < 720;
    let W = 0, H = 0, tick = 0, alive = true;
    const size = () => { fit(); const d = Math.min(2, devicePixelRatio || 1); W = err.clientWidth; H = err.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    addEventListener("resize", size); size();
    // the stuttery boil: three redrawn frames of the 404 and the UFO, each nudged a little
    const jit = (k, a) => { const x = Math.sin((tick + 1) * 91.7 + k * 12.3) * 43758.5; return (x - Math.floor(x) - .5) * 2 * a; };
    const boilT = setInterval(() => { tick++; big.src = bigF[tick % 3];
      big.style.transform = reduce ? "" : `translate(${jit(1, 1.2)}px, ${jit(2, 1.2)}px) rotate(${jit(3, .7)}deg)`;
      note.src = noteF[(tick + 1) % 3]; note.style.transform = reduce ? "" : `translate(${jit(4, .6)}px, ${jit(5, .6)}px)`; }, reduce ? 1e9 : 120);
    const U = { x: 0, v: 0, w: 0, h: 0 };
    let obs = [], state = "ready", t = 0, spawnIn = 0, best = 0, crash = null, keys = {}, drag = null, last = 0;
    const place = () => { U.w = small() ? 74 : 96; U.h = U.w * 257 / 240; if (!U.x) U.x = W / 2; };
    place();
    const uY = () => H - U.h * .5 - (small() ? 26 : 34);
    const go = () => { if (state !== "run") { obs = []; t = 0; spawnIn = 400; state = "run"; crash = null; U.v = 0; } };
    const kd = e => { if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) { e.preventDefault(); keys[e.code] = 1; go(); }
                      else if (e.code === "Space" && state !== "run") { e.preventDefault(); go(); } };
    const ku = e => { keys[e.code] = 0; };
    addEventListener("keydown", kd); addEventListener("keyup", ku);
    // phones: drag a finger across the card and the UFO follows sideways
    cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, ux: U.x }; cv.setPointerCapture(e.pointerId); go(); });
    cv.addEventListener("pointermove", e => { if (!drag) return; const nx = drag.ux + (e.clientX - drag.x) * 1.15; U.v = nx - U.x; U.x = nx; });
    cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });
    function spawn() {
      const im = COVERS[Math.floor(Math.random() * COVERS.length)];
      const s = ((small() ? 34 : 42) + Math.random() * (small() ? 18 : 24)) * 1.3;   // the sketches, a little bigger than icons
      const lvl = Math.min(1, t / 60000);                              // busier over the first minute
      obs.push({ im, s, x: 30 + Math.random() * (W - 60), y: -s, vy: (1.8 + Math.random() * 1.6) * (1 + lvl * 1.3) * (H / 700 + .35),
                 vx: (Math.random() - .5) * .5, a: Math.random() * 6.28, va: (Math.random() < .5 ? -1 : 1) * (.6 + Math.random() * 2.6) });
      spawnIn = (900 - lvl * 560) * (.6 + Math.random() * .8) / 1.1;   // ~10% more sketches than the first cut
    }
    const hits = o => { const rx = U.w * .46 + o.s * .34, ry = U.h * .3 + o.s * .34, dx = (o.x - U.x) / rx, dy = (o.y - uY()) / ry; return dx * dx + dy * dy < 1; };
    const ink = (pts, w, col, k) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const X = x + jit(i + k, 1.3), Y = y + jit(i + k + 40, 1.3); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.stroke(); };
    const label = (txt, x, y, sz, col, al = "center") => { ctx.font = `600 ${sz}px Inter, sans-serif`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(txt, x, y); };
    function frame(now) {
      if (!alive) return;
      requestAnimationFrame(frame);
      const dt = Math.min(40, now - (last || now)); last = now; const k = dt / 16.67;
      if (state === "run") {
        t += dt;
        if (window.__ufoBot) window.__ufoBot(obs, U, uY(), W, keys, t);
        const dir = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
        if (!drag) { U.v += dir * 1.15 * k; U.v *= Math.pow(dir ? .9 : .82, k); U.x += U.v * k; }
        if ((spawnIn -= dt) <= 0) spawn();
        obs.forEach(o => { o.y += o.vy * k; o.x += o.vx * k; o.a += o.va * dt / 1000; });
        obs = obs.filter(o => o.y < H + o.s);
        if (obs.find(hits)) { state = "over"; crash = { x: U.x, y: uY() }; best = Math.max(best, Math.floor(t / 100)); }
      } else if (!drag) { U.v *= .85; U.x += U.v; }
      U.x = Math.max(U.w / 2 + 8, Math.min(W - U.w / 2 - 8, U.x));
      ctx.clearRect(0, 0, W, H);
      obs.forEach((o, i) => {                                       // spinning sketches with a few comet streaks
        if (state === "run") for (let q = 0; q < 3; q++) { const sx = o.x + (q - 1) * o.s * .22, len = o.vy * (5 + q * 2);
          ctx.globalAlpha = .28; ink([[sx, o.y - o.s * .55 - len], [sx, o.y - o.s * .55 - 4]], 1.6, INK, i * 7 + q); ctx.globalAlpha = 1; }
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a);
        const r = (o.im.naturalWidth || 1) / (o.im.naturalHeight || 1), w = r >= 1 ? o.s : o.s * r, h = r >= 1 ? o.s / r : o.s;
        if (o.im.complete) ctx.drawImage(o.im, -w / 2, -h / 2, w, h);
        ctx.restore();
      });
      const f = ufoF[tick % 3];
      ctx.save(); ctx.translate(U.x, uY()); ctx.rotate(Math.max(-.22, Math.min(.22, U.v * .028)));
      if (f.complete) ctx.drawImage(f, -U.w / 2, -U.h / 2, U.w, U.h);
      ctx.restore();
      if (crash) { const p = []; for (let i = 0; i < 10; i++) p.push([crash.x - U.w * .55 + (i % 2) * U.w * 1.1, crash.y - U.h * .45 + i * U.h * .1]); ink(p, 3.2, RED, 300); }
      label(String(Math.floor(t / 100)).padStart(4, "0"), W - 22, 34, 15, INK, "right");
      if (best) label(`best ${best}`, W - 22, 54, 12, "#8a8a8a", "right");
      if (state === "ready") label(small() ? "drag to fly" : "← → to fly", W / 2, H - (small() ? 12 : 14), 13, "#7a7a7a");
      if (state === "over") label(`scribbled out · ${small() ? "tap" : "press ← or →"} to fly again`, W / 2, H * .6, 15, INK);
    }
    requestAnimationFrame(frame);
    return () => { alive = false; clearInterval(boilT); removeEventListener("resize", size); removeEventListener("keydown", kd); removeEventListener("keyup", ku); };
  }
  function unmountProject() {
    finalsTimers.forEach(f => f()); finalsTimers = [];
    document.querySelectorAll(".pj-lightbox").forEach(b => b.remove());
    sheet.querySelectorAll(".pj video").forEach(v => v.pause()); vidIO?.disconnect(); vidIO = null;
    sheet.querySelector(".pj")?.remove();
    errStop?.(); errStop = null; sheet.querySelector(".err")?.remove();
    sheet.classList.remove("has-project");
    toTop.classList.remove("is-on"); placeCurrent = null; nwFull = false;
  }
  // back to top: every work page, over its last stretch
  function onScrollTop() {
    const room = document.documentElement.scrollHeight - innerHeight;   // shows from halfway down the page
    const navTop = sheet.querySelector(".pj-nav")?.getBoundingClientRect().top ?? Infinity;
    const on = workOpen && !page.hidden && room > 200 && scrollY >= room * .5 && !(phone() && navTop < innerHeight - 20);   // phones: out of the way of the footer buttons
    toTop.classList.toggle("is-on", on);
    nextWorkFull(workOpen && !page.hidden && scrollY >= room - 4, scrollY < room - 60);
  }
  // the previous/next cards stretch to fill their row at the very end of the page (side by side on
  // desktop, each across the column on phones), and draw back in once the page has moved up a little
  let nwFull = false;
  // the previous card mirrors the section card's back button: as wide as it is when shrunk (just
  // the arrow), and as wide as it is when expanded (arrow and name) once the end is reached
  const backW = { exp: 0, col: 0 };
  function sampleBack() {
    if (!workOpen || !BACKFLAP || flap.getAnimations({ subtree: true }).length) return;
    const c = parseFloat(bar.style.getPropertyValue("--c")) || 0, w = flap.getBoundingClientRect().width;
    if (c < .01) backW.exp = w; else if (c > .99) backW.col = w;
  }
  function backWidths() {
    const z = ZS(), ph = phone();
    return { exp: backW.exp || (ph ? 147 : 251 * z), col: backW.col || (ph ? 55 : 73 * z) };
  }
  function nextWorkFull(atEnd, away) {
    sampleBack();
    const nav = sheet.querySelector(".pj-nav"), bs = nav ? [...nav.querySelectorAll(".pj-nextwork")] : [];
    if (!bs.length) return;
    const prev = nav.querySelector(".is-prev");
    if (prev && !prev.style.width) prev.style.width = backWidths().col + "px";
    if (atEnd ? nwFull : !(nwFull && away)) return;
    nwFull = atEnd;
    const cs = getComputedStyle(nav), gap = parseFloat(cs.columnGap) || 0, bw = backWidths();
    bs.forEach(nb => {
      const from = nb.offsetWidth, isPrev = nb === prev;
      nb.getAnimations().forEach(a => a.cancel());
      let to;
      if (isPrev) { to = atEnd ? bw.exp : bw.col; nb.classList.toggle("is-wide", atEnd); }
      else {
        const keep = nb.style.width; nb.style.width = ""; const natural = nb.offsetWidth; nb.style.width = keep;
        const rest = nav.clientWidth - (prev ? (atEnd ? bw.exp : bw.col) + gap : 0);
        to = atEnd ? (phone() ? rest : (nav.clientWidth - gap) / 2) : Math.min(rest, Math.max(phone() ? 0 : 248 * ZS(), natural));
      }
      if (reduce) { nb.style.width = to + "px"; return; }
      const o = 14 * Math.sign(to - from);
      nb.animate([{ width: from + "px" }, { width: to + o + "px", offset: .62 }, { width: to - o * .35 + "px", offset: .82 }, { width: to + "px" }],
                 { duration: 680, easing: "cubic-bezier(.45, 0, .2, 1)" });
      nb.style.width = to + "px";
    });
  }
  addEventListener("scroll", onScrollTop, { passive: true });
  toTop.addEventListener("click", () => scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }));

  grid.addEventListener("click", e => {
    if (workOpen || framesMode()) return;
    const card = e.target.closest(".work-card");
    if (card && hasWork(card)) openWork(card);
  });
  grid.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && !workOpen && !framesMode()) {
      const card = e.target.closest(".work-card"); if (card && hasWork(card)) { e.preventDefault(); openWork(card); }
    }
  });
  addEventListener("keydown", e => { if (e.key === "Escape" && workOpen) goBack(); });

  // ---------- 6. Continuous corners ----------
  // Smoothed rounded rectangles (the corner curve eases into the straight edge, like iOS), drawn
  // as a clip path for each card at its current size. Corner maths after Figma's corner
  // smoothing (radius r, smoothing s): the curve begins (1 + s)·r from the corner.
  const SQ_R = 16 * ZS(), SQ_S = 0.6;   // desktop is laid out at 90% (css/desk.css)
  function squirclePath(w, h, r = SQ_R, s = SQ_S) {
    const maxP = Math.min(w, h) / 2;
    r = Math.min(r, maxP);
    let p = (1 + s) * r;
    if (p > maxP) { s = Math.max(0, maxP / r - 1); p = maxP; }
    const rad = d => d * Math.PI / 180;
    const alpha = 45 * s, beta = 90 * (1 - s);
    const arc = Math.sin(rad(beta / 2)) * r * Math.SQRT2;
    const c = r * Math.tan(rad((90 - beta) / 4)) * Math.cos(rad(alpha));
    const d = c * Math.tan(rad(alpha));
    const b = (p - arc - c - d) / 3, a = 2 * b;
    const f = n => +n.toFixed(2);
    return `M${f(w - p)} 0` +
      `c${f(a)} 0 ${f(a + b)} 0 ${f(a + b + c)} ${f(d)}a${f(r)} ${f(r)} 0 0 1 ${f(arc)} ${f(arc)}c${f(d)} ${f(c)} ${f(d)} ${f(b + c)} ${f(d)} ${f(a + b + c)}` +
      `L${f(w)} ${f(h - p)}` +
      `c0 ${f(a)} 0 ${f(a + b)} ${f(-d)} ${f(a + b + c)}a${f(r)} ${f(r)} 0 0 1 ${f(-arc)} ${f(arc)}c${f(-c)} ${f(d)} ${f(-(b + c))} ${f(d)} ${f(-(a + b + c))} ${f(d)}` +
      `L${f(p)} ${f(h)}` +
      `c${f(-a)} 0 ${f(-(a + b))} 0 ${f(-(a + b + c))} ${f(-d)}a${f(r)} ${f(r)} 0 0 1 ${f(-arc)} ${f(-arc)}c${f(-d)} ${f(-c)} ${f(-d)} ${f(-(b + c))} ${f(-d)} ${f(-(a + b + c))}` +
      `L0 ${f(p)}` +
      `c0 ${f(-a)} 0 ${f(-(a + b))} ${f(d)} ${f(-(a + b + c))}a${f(r)} ${f(r)} 0 0 1 ${f(arc)} ${f(-arc)}c${f(c)} ${f(-d)} ${f(b + c)} ${f(-d)} ${f(a + b + c)} ${f(-d)}Z`;
  }
  const sqRO = new ResizeObserver(entries => {
    for (const e of entries) {
      const el = e.target, w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) continue;
      el.style.clipPath = `path("${squirclePath(w, h)}")`;
    }
  });
  const smooth = el => { sqRO.observe(el); };
  root.classList.add("sq");
  [hero, flap, sheet, ...cards, ...document.querySelectorAll(".card-client")].forEach(smooth);
  window.__smooth = smooth;                                         // the zoom layers join as they are made
  // the top corners of the window the page scrolls under: the same curve, cut out of the bar
  {
    const P = (1 + SQ_S) * SQ_R, big = P * 4;
    const d = squirclePath(big, big);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${P}" height="${P}" viewBox="0 0 ${P} ${P}"><path fill-rule="evenodd" fill="#000" d="M0 0H${P}V${P}H0Z${d}"/></svg>`;
    bar.style.setProperty("--sq-corner", `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
    bar.style.setProperty("--sq-p", P + "px");
  }

  // ---------- start ----------
  const start = () => { measure(); active = -1; pos = []; layoutGrid(false); };

  // ---------- 7. Addresses ----------
  // Every place has its own path, as on any site: / (the note), /physical, /digital, /frames,
  // and /<side>/<work> for a project page. Back and forward move between them, and a shared
  // link opens straight on its place (GitHub Pages serves the same gate page for any path).
  function slugOf(card) {
    return card.querySelector(`.face--front .panel--${targetPanel} .cover-sketch`)?.dataset.slug || "work";
  }
  const route = {
    quiet: false,                                                   // the next change comes from the address itself
    go(p, push) { if (location.pathname === p) return; try { history[push ? "pushState" : "replaceState"](null, "", p); } catch (e) {} },
  };
  function setModeNow(m) {                                         // straight to a side, no flip (opening a link)
    mode = m; targetPanel = MODES[m].panel;
    cards.forEach(el => { el.querySelector(".face--front").dataset.show = targetPanel; });
    setPageMode(m); renderFlap(m); resetMaps(); active = -1; layoutGrid(false); queueLit();
  }
  function follow(path, initial) {
    const parts = path.split("/").filter(Boolean), [side, slug] = parts;
    if (!parts.length || (parts.length === 1 && parts[0] === "index.html")) { closeError(); if (workOpen) { route.quiet = true; goBack(); } return; }
    const m = MODES.findIndex(x => x.key === side);
    // an address the site doesn't have: a side that isn't one, a work that isn't on it, or more after it
    const known = m >= 0 && parts.length <= 2 && (!slug || cards.some(el => el.querySelector(`.face--front .panel--${MODES[m].panel} .cover-sketch[data-slug="${slug}"]`)));
    if (!known) { if (!ledeDone) { lockLede(false); openTo(1); } openError(); route.go(path, false); return; }   // the address stays as typed
    closeError();
    if (initial && m !== mode) setModeNow(m);
    if (!ledeDone) { lockLede(false); openTo(1); }                     // a link skips the note and lands on the grid
    const card = slug && cards.find(el => el.querySelector(`.face--front .panel--${MODES[m].panel} .cover-sketch[data-slug="${slug}"]`));
    let closing = false;                                            // leaving one work for another: open it once this one has closed
    if (workOpen && (!card || card !== workCard || m !== mode)) { route.quiet = true; goBack(); closing = true; }
    if (m !== mode) {
      if (!initial && !workOpen && (mode + 1) % MODES.length === m && !flipping) { route.quiet = true; flip(); }
      else setModeNow(m);
    }
    if (card && (closing || !workOpen)) setTimeout(() => { route.quiet = true; openWork(card); }, initial ? 120 : 700);
  }
  addEventListener("popstate", () => follow(location.pathname, false));
  addEventListener("resize", () => { measure(); layoutGrid(false); });
  let lastW = 0;
  // re-measure on the next frame, not inside the observer (changing layout there loops)
  new ResizeObserver(() => requestAnimationFrame(() => {
    if (grid.hidden) return;
    if (grid.clientWidth !== lastW) { lastW = grid.clientWidth; measure(); layoutGrid(false); }
  })).observe(grid);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  start();
  if (location.pathname !== "/") requestAnimationFrame(() => follow(location.pathname, true));

  if (document.querySelector(".intro")) document.addEventListener("intro:done", dock, { once: true });
  else { body.classList.add("is-home", "is-docked"); document.querySelector(".name-stage")?.remove(); }
})();
