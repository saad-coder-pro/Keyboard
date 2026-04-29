/* =============================================================
 * Virtual Keyboard Plugin — "Cyber-glass"
 * Self-contained. Drop in via:
 *   <script src="/virtual-keyboard.js"></script>
 *
 * Features:
 *   - Auto-attaches to <input> (text, search, tel, url, email,
 *     password, number) and <textarea> elements.
 *   - Suppresses native OS keyboard (inputmode="none" + readonly trick).
 *   - Caps Lock support (tap = shift one char, double-tap = caps lock).
 *   - Long-press for accent / variant popups.
 *   - Haptic feedback (navigator.vibrate) + Web Audio click.
 *   - Swipe-cursor: drag the space bar (or the dedicated swipe handle)
 *     left / right to move the caret inside the focused input.
 *   - Two-finger swipe down to dismiss.
 *   - Public API on window.VirtualKeyboard.
 * ============================================================= */
(function () {
  "use strict";
  if (window.VirtualKeyboard) return; // singleton

  /* ---------- 1. Inject Remix Icon CDN ---------- */
  if (!document.querySelector('link[href*="remixicon"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://cdn.jsdelivr.net/npm/remixicon@4.2.0/fonts/remixicon.css";
    document.head.appendChild(link);
  }

  /* ---------- 2. Inject CSS ---------- */
  const css = `
  .vk-root{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;
    font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
    transform:translateY(110%);transition:transform .35s cubic-bezier(.2,.9,.3,1.2);
    pointer-events:none;user-select:none;-webkit-user-select:none;touch-action:none}
  .vk-root.vk-open{transform:translateY(0);pointer-events:auto}
  .vk-panel{margin:0 auto;max-width:780px;padding:10px 8px 14px;
    background:linear-gradient(180deg,rgba(15,18,28,.78),rgba(10,12,20,.92));
    backdrop-filter:blur(25px) saturate(160%);-webkit-backdrop-filter:blur(25px) saturate(160%);
    border-top:1px solid rgba(120,180,255,.18);
    box-shadow:0 -10px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.06);
    background-image:
      radial-gradient(circle at 1px 1px,rgba(120,180,255,.06) 1px,transparent 0),
      linear-gradient(180deg,rgba(15,18,28,.78),rgba(10,12,20,.92));
    background-size:14px 14px,100% 100%}
  .vk-bar{display:flex;align-items:center;justify-content:space-between;
    padding:2px 6px 8px;color:#9fb4d8;font-size:12px}
  .vk-bar .vk-handle{flex:1;height:4px;margin:0 12px;border-radius:2px;
    background:linear-gradient(90deg,transparent,rgba(120,180,255,.5),transparent)}
  .vk-bar button{background:transparent;border:0;color:#9fb4d8;cursor:pointer;
    font-size:18px;padding:4px 8px}
  .vk-row{display:flex;gap:6px;margin-bottom:6px;justify-content:center}
  .vk-key{flex:1;min-width:0;height:46px;border-radius:10px;
    background:rgba(255,255,255,.06);color:#eaf2ff;border:1px solid rgba(255,255,255,.08);
    display:flex;align-items:center;justify-content:center;font-size:17px;
    font-weight:500;cursor:pointer;transition:transform .08s,background .15s;
    box-shadow:inset 0 -2px 0 rgba(0,0,0,.25),0 1px 0 rgba(255,255,255,.05)}
  .vk-key:active,.vk-key.vk-pressed{transform:scale(.94);
    background:rgba(120,180,255,.22);border-color:rgba(120,180,255,.5)}
  .vk-key.vk-fn{flex:1.3;background:rgba(40,55,80,.6);font-size:14px;color:#bcd2ff}
  .vk-key.vk-space{flex:5;font-size:13px;color:#8fa6c9}
  .vk-key.vk-accent{background:linear-gradient(180deg,#3b82f6,#2563eb);
    color:#fff;border-color:rgba(120,180,255,.6);
    box-shadow:0 0 18px rgba(59,130,246,.45),inset 0 -2px 0 rgba(0,0,0,.2)}
  .vk-key.vk-shift.vk-active{background:linear-gradient(180deg,#60a5fa,#3b82f6);
    color:#fff;box-shadow:0 0 14px rgba(96,165,250,.5)}
  .vk-key.vk-shift.vk-locked{background:linear-gradient(180deg,#f59e0b,#d97706);
    color:#fff;box-shadow:0 0 18px rgba(245,158,11,.55)}
  .vk-key i{font-size:20px;line-height:1}
  .vk-popup{position:absolute;display:flex;gap:4px;padding:6px;
    background:rgba(20,25,40,.95);border:1px solid rgba(120,180,255,.4);
    border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.6);
    backdrop-filter:blur(20px);transform:translate(-50%,-110%);z-index:2147483648}
  .vk-popup .vk-pop-key{min-width:38px;height:42px;display:flex;align-items:center;
    justify-content:center;border-radius:8px;color:#eaf2ff;font-size:18px;
    background:rgba(255,255,255,.05);cursor:pointer}
  .vk-popup .vk-pop-key.vk-hover{background:#3b82f6;color:#fff}
  .vk-caret{position:fixed;z-index:2147483646;pointer-events:none;
    transform:translate(-50%,-100%);
    background:rgba(20,25,40,.95);border:1px solid rgba(120,180,255,.5);
    color:#eaf2ff;font-size:11px;font-family:ui-monospace,Menlo,monospace;
    padding:3px 8px;border-radius:8px;backdrop-filter:blur(12px);
    box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 12px rgba(59,130,246,.35);
    opacity:0;transition:opacity .15s}
  .vk-caret.vk-show{opacity:1}
  .vk-caret::after{content:"";position:absolute;left:50%;bottom:-5px;
    width:2px;height:6px;background:#60a5fa;transform:translateX(-50%);
    box-shadow:0 0 6px #60a5fa}
  .vk-mirror{position:fixed;visibility:hidden;white-space:pre-wrap;
    word-wrap:break-word;overflow:hidden;top:0;left:0;pointer-events:none}
  .vk-key.vk-back.vk-repeat{background:linear-gradient(180deg,#ef4444,#b91c1c);
    color:#fff;box-shadow:0 0 14px rgba(239,68,68,.5)}
  @media (max-width:520px){.vk-key{height:42px;font-size:16px}}
  `;
  const style = document.createElement("style");
  style.id = "vk-styles";
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- 3. Layout & accents ---------- */
  const ROWS_LOWER = [
    ["q","w","e","r","t","y","u","i","o","p"],
    ["a","s","d","f","g","h","j","k","l"],
    ["__shift__","z","x","c","v","b","n","m","__back__"],
    ["123","__lang__","__space__",".","__enter__"],
  ];
  const ACCENTS = {
    a:"àáâäãåæ", e:"èéêëē", i:"ìíîï", o:"òóôöõø",
    u:"ùúûü", n:"ñ", c:"çć", s:"ß", y:"ÿý",
  };

  /* ---------- 4. State ---------- */
  let activeEl = null;
  let shiftState = 0; // 0=off, 1=shift-once, 2=caps-lock
  let lastShiftTap = 0;
  let soundEnabled = true;
  let audioCtx = null;
  let root, panel, popup, caretBubble, mirror;

  /* ---------- 5. Audio + haptics ---------- */
  function click() {
    try { navigator.vibrate && navigator.vibrate(8); } catch (_) {}
    if (!soundEnabled) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.frequency.value = 440 + Math.random() * 60;
      o.type = "sine";
      g.gain.value = 0.04;
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
      o.connect(g).connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + 0.08);
    } catch (_) {}
  }

  /* ---------- 6. Build UI ---------- */
  function build() {
    root = document.createElement("div");
    root.className = "vk-root";
    root.innerHTML = `
      <div class="vk-panel">
        <div class="vk-bar">
          <button class="vk-sound" title="Toggle sound"><i class="ri-volume-up-line"></i></button>
          <div class="vk-handle"></div>
          <button class="vk-close" title="Close"><i class="ri-arrow-down-s-line"></i></button>
        </div>
        <div class="vk-keys"></div>
      </div>`;
    document.body.appendChild(root);
    popup = document.createElement("div");
    popup.className = "vk-popup";
    popup.style.display = "none";
    document.body.appendChild(popup);

    /* caret mini-handle bubble shown while swiping cursor */
    caretBubble = document.createElement("div");
    caretBubble.className = "vk-caret";
    caretBubble.textContent = "0";
    document.body.appendChild(caretBubble);

    /* hidden mirror element used to measure per-character pixel positions */
    mirror = document.createElement("div");
    mirror.className = "vk-mirror";
    document.body.appendChild(mirror);

    panel = root.querySelector(".vk-keys");
    root.querySelector(".vk-close").addEventListener("click", close);
    root.querySelector(".vk-sound").addEventListener("click", (e) => {
      soundEnabled = !soundEnabled;
      e.currentTarget.innerHTML = soundEnabled
        ? '<i class="ri-volume-up-line"></i>' : '<i class="ri-volume-mute-line"></i>';
    });

    renderRows();

    /* two-finger swipe down to close */
    let touchStartY = 0, multi = false;
    root.addEventListener("touchstart", (e) => {
      multi = e.touches.length >= 2;
      touchStartY = e.touches[0].clientY;
    });
    root.addEventListener("touchmove", (e) => {
      if (multi && e.touches[0].clientY - touchStartY > 60) close();
    });
  }

  function renderRows() {
    panel.innerHTML = "";
    ROWS_LOWER.forEach((row) => {
      const r = document.createElement("div");
      r.className = "vk-row";
      row.forEach((k) => r.appendChild(makeKey(k)));
      panel.appendChild(r);
    });
  }

  function shiftLabel(ch) {
    return shiftState > 0 ? ch.toUpperCase() : ch;
  }

  function updateShiftVisual() {
    panel.querySelectorAll(".vk-key[data-char]").forEach((el) => {
      el.textContent = shiftLabel(el.dataset.char);
    });
    const sk = panel.querySelector(".vk-shift");
    if (!sk) return;
    sk.classList.toggle("vk-active", shiftState === 1);
    sk.classList.toggle("vk-locked", shiftState === 2);
    sk.innerHTML = shiftState === 2
      ? '<i class="ri-shield-keyhole-fill"></i>'
      : '<i class="ri-arrow-up-line"></i>';
  }

  function makeKey(k) {
    const b = document.createElement("button");
    b.className = "vk-key";
    b.type = "button";

    const special = {
      __shift__: () => {
        b.classList.add("vk-fn", "vk-shift");
        b.innerHTML = '<i class="ri-arrow-up-line"></i>';
        b.addEventListener("click", () => {
          const now = Date.now();
          if (now - lastShiftTap < 350) shiftState = 2; // double-tap → caps lock
          else shiftState = shiftState === 0 ? 1 : 0;
          lastShiftTap = now;
          updateShiftVisual(); click();
        });
      },
      __back__: () => {
        b.classList.add("vk-fn", "vk-back");
        b.innerHTML = '<i class="ri-delete-back-2-line"></i>';
        attachBackspaceRepeat(b);
      },
      __enter__: () => {
        b.classList.add("vk-fn", "vk-accent");
        b.innerHTML = '<i class="ri-corner-down-left-line"></i>';
        b.addEventListener("click", () => { insert("\n"); click(); });
      },
      __space__: () => {
        b.classList.add("vk-space");
        b.textContent = "space";
        attachSwipeCursor(b);
        b.addEventListener("click", () => { if (!b._swiped) { insert(" "); click(); } });
      },
      __lang__: () => {
        b.classList.add("vk-fn");
        b.innerHTML = '<i class="ri-global-line"></i>';
      },
      "123": () => {
        b.classList.add("vk-fn");
        b.textContent = "123";
      },
    };

    if (special[k]) { special[k](); return b; }

    /* regular character */
    b.dataset.char = k;
    b.textContent = shiftLabel(k);
    b.addEventListener("click", () => {
      insert(shiftLabel(k));
      if (shiftState === 1) { shiftState = 0; updateShiftVisual(); }
      click();
    });
    /* long-press accents */
    let lp;
    const startLP = (e) => {
      lp = setTimeout(() => showAccents(b, k), 320);
    };
    const cancelLP = () => clearTimeout(lp);
    b.addEventListener("pointerdown", startLP);
    b.addEventListener("pointerup", cancelLP);
    b.addEventListener("pointerleave", cancelLP);
    return b;
  }

  /* ---------- 7. Accent popup ---------- */
  function showAccents(keyEl, ch) {
    const variants = ACCENTS[ch.toLowerCase()];
    if (!variants) return;
    popup.innerHTML = "";
    [...variants].forEach((v) => {
      const p = document.createElement("div");
      p.className = "vk-pop-key";
      p.textContent = shiftLabel(v);
      p.addEventListener("click", () => {
        insert(shiftLabel(v)); click(); hideAccents();
      });
      popup.appendChild(p);
    });
    const r = keyEl.getBoundingClientRect();
    popup.style.left = r.left + r.width / 2 + "px";
    popup.style.top = r.top + "px";
    popup.style.display = "flex";
    document.addEventListener("pointerdown", outsideHide, true);
  }
  function hideAccents() {
    popup.style.display = "none";
    document.removeEventListener("pointerdown", outsideHide, true);
  }
  function outsideHide(e) { if (!popup.contains(e.target)) hideAccents(); }

  /* ---------- 8. Swipe cursor on space bar (snap + inertia + bubble) ---------- */

  /* Compute pixel x-positions for each character offset by mirroring the input's
     text into a hidden div with matching font/box metrics, then measuring the
     left edge of a span placed at every offset. Returns an array of length
     value.length+1, in input-local coordinates (0 = start of text). */
  function measureCharPositions(el) {
    const cs = window.getComputedStyle(el);
    const props = ["fontFamily","fontSize","fontWeight","fontStyle","letterSpacing",
      "textTransform","wordSpacing","textIndent","paddingLeft","paddingRight",
      "paddingTop","paddingBottom","borderLeftWidth","borderRightWidth",
      "boxSizing","lineHeight"];
    props.forEach(p => mirror.style[p] = cs[p]);
    const isArea = el.tagName === "TEXTAREA";
    mirror.style.width = el.clientWidth + "px";
    mirror.style.whiteSpace = isArea ? "pre-wrap" : "pre";
    const v = el.value || "";
    let html = "";
    for (let i = 0; i <= v.length; i++) {
      html += `<span data-i="${i}">${i < v.length ? escapeHTML(v[i]) : "\u200b"}</span>`;
    }
    mirror.innerHTML = html;
    const positions = [];
    const spans = mirror.querySelectorAll("span");
    const mRect = mirror.getBoundingClientRect();
    spans.forEach((s) => {
      const r = s.getBoundingClientRect();
      positions.push(r.left - mRect.left);
    });
    return positions;
  }
  function escapeHTML(c) {
    return c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c;
  }

  /* Find caret offset whose pixel position is closest to a target x. */
  function snapToChar(positions, targetX) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < positions.length; i++) {
      const d = Math.abs(positions[i] - targetX);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function showCaretBubble(el, caretIdx, positions) {
    const r = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const padL = parseFloat(cs.paddingLeft) || 0;
    const x = r.left + padL + (positions[caretIdx] || 0) - el.scrollLeft;
    caretBubble.style.left = Math.max(20, Math.min(window.innerWidth - 20, x)) + "px";
    caretBubble.style.top = (r.top - 6) + "px";
    caretBubble.textContent = caretIdx + " / " + (positions.length - 1);
    caretBubble.classList.add("vk-show");
  }
  function hideCaretBubble() {
    caretBubble && caretBubble.classList.remove("vk-show");
  }

  function attachSwipeCursor(el) {
    let dragging = false, startX = 0, startCaret = 0, lastX = 0, lastT = 0,
        velocity = 0, positions = [], rafId = 0;

    el.addEventListener("pointerdown", (e) => {
      if (!activeEl) return;
      dragging = true; el._swiped = false;
      startX = lastX = e.clientX;
      lastT = performance.now();
      velocity = 0;
      startCaret = activeEl.selectionStart || 0;
      positions = measureCharPositions(activeEl);
      el.setPointerCapture(e.pointerId);
      showCaretBubble(activeEl, startCaret, positions);
    });

    el.addEventListener("pointermove", (e) => {
      if (!dragging || !activeEl) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) el._swiped = true;
      /* track velocity for inertia */
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      velocity = (e.clientX - lastX) / dt; // px / ms
      lastX = e.clientX; lastT = now;
      /* snap: convert horizontal drag to a target text x, then to char index */
      const startX0 = positions[startCaret] || 0;
      const targetX = startX0 + dx;
      const idx = snapToChar(positions, targetX);
      try { activeEl.setSelectionRange(idx, idx); } catch (_) {}
      showCaretBubble(activeEl, idx, positions);
      if (idx !== startCaret) { try { navigator.vibrate && navigator.vibrate(2); } catch(_){} }
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (_) {}
      /* inertia: continue gliding the caret based on velocity, decaying. */
      let v = velocity * 16; // px per frame
      if (Math.abs(v) > 0.4 && activeEl) {
        let virtualX = positions[activeEl.selectionStart || 0] || 0;
        const step = () => {
          virtualX += v;
          v *= 0.9;
          const idx = snapToChar(positions, virtualX);
          try { activeEl.setSelectionRange(idx, idx); } catch (_) {}
          showCaretBubble(activeEl, idx, positions);
          if (Math.abs(v) > 0.3) rafId = requestAnimationFrame(step);
          else setTimeout(hideCaretBubble, 250);
        };
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(step);
      } else {
        setTimeout(hideCaretBubble, 200);
      }
      setTimeout(() => (el._swiped = false), 50);
    };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);
  }

  /* ---------- 8b. Backspace long-press repeat (accelerating) ---------- */
  function attachBackspaceRepeat(b) {
    let timer = 0, raf = 0, holding = false, startTime = 0, lastDelete = 0;
    const tick = () => {
      if (!holding) return;
      const elapsed = performance.now() - startTime;
      /* delay shrinks from 120ms → 25ms over ~1.5s of holding */
      const delay = Math.max(25, 120 - elapsed / 15);
      if (performance.now() - lastDelete >= delay) {
        backspace();
        lastDelete = performance.now();
        try { navigator.vibrate && navigator.vibrate(4); } catch(_){}
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      holding = true; startTime = performance.now(); lastDelete = 0;
      backspace(); click();             // immediate first delete
      timer = setTimeout(() => {        // begin auto-repeat after 380ms
        b.classList.add("vk-repeat");
        raf = requestAnimationFrame(tick);
      }, 380);
    };
    const stop = () => {
      holding = false;
      clearTimeout(timer); cancelAnimationFrame(raf);
      b.classList.remove("vk-repeat");
    };
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); start(); });
    b.addEventListener("pointerup", stop);
    b.addEventListener("pointerleave", stop);
    b.addEventListener("pointercancel", stop);
  }

  /* ---------- 9. Text insertion / backspace ---------- */
  function insert(text) {
    if (!activeEl) return;
    const s = activeEl.selectionStart ?? activeEl.value.length;
    const e = activeEl.selectionEnd ?? activeEl.value.length;
    const v = activeEl.value || "";
    activeEl.value = v.slice(0, s) + text + v.slice(e);
    const pos = s + text.length;
    try { activeEl.setSelectionRange(pos, pos); } catch (_) {}
    activeEl.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function backspace() {
    if (!activeEl) return;
    const s = activeEl.selectionStart ?? activeEl.value.length;
    const e = activeEl.selectionEnd ?? activeEl.value.length;
    const v = activeEl.value || "";
    if (s === e && s > 0) {
      activeEl.value = v.slice(0, s - 1) + v.slice(e);
      try { activeEl.setSelectionRange(s - 1, s - 1); } catch (_) {}
    } else {
      activeEl.value = v.slice(0, s) + v.slice(e);
      try { activeEl.setSelectionRange(s, s); } catch (_) {}
    }
    activeEl.dispatchEvent(new Event("input", { bubbles: true }));
  }

  /* ---------- 10. Open / close + attach ---------- */
  function open(el) {
    activeEl = el;
    if (!root) build();
    root.classList.add("vk-open");
  }
  function close() {
    if (root) root.classList.remove("vk-open");
    activeEl = null;
    hideAccents();
  }

  const TYPES = ["text","search","tel","url","email","password","number",""];
  function isTarget(el) {
    if (!el) return false;
    /* Opt-out: any field with [data-no-virtual-keyboard] (or inside a
       container with that attribute) keeps the native system keyboard. */
    if (el.closest && el.closest("[data-no-virtual-keyboard]")) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName !== "INPUT") return false;
    return TYPES.includes((el.getAttribute("type") || "").toLowerCase());
  }
  function attach(el) {
    if (!isTarget(el) || el.dataset.vkAttached) return;
    el.dataset.vkAttached = "1";
    el.setAttribute("inputmode", "none");
    el.setAttribute("autocomplete", "off");
    el.addEventListener("focus", () => open(el));
  }
  function scan(root) {
    (root.querySelectorAll ? root.querySelectorAll("input,textarea") : []).forEach(attach);
  }

  function init() {
    scan(document);
    new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach((n) => {
        if (n.nodeType === 1) { attach(n); scan(n); }
      }));
    }).observe(document.body, { childList: true, subtree: true });

    document.addEventListener("focusin", (e) => {
      if (isTarget(e.target)) { attach(e.target); open(e.target); }
      else if (root && !root.contains(e.target)) close();
    });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();

  /* ---------- 11. Public API ---------- */
  window.VirtualKeyboard = {
    open, close, attach,
    setSoundEnabled: (v) => (soundEnabled = !!v),
    isOpen: () => !!root && root.classList.contains("vk-open"),
  };
})();
