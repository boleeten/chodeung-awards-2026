import { AWARDS, EVENT_TITLE, EVENT_SUBTITLE } from "./awards.js";
import { api, el } from "./api.js";

const pin = new URLSearchParams(location.search).get("pin") || "";
const $body = document.getElementById("body");
const $ph = document.getElementById("ph");
const $hint = document.getElementById("hint");
const $confetti = document.getElementById("confetti");

let state = null;
let lastKey = "";
let seenFeed = new Set();
let quoteTimer = null;

const nameOf = (id) => (state.config.teachers.find((t) => t.id === id) || {}).name || "";
const joinUrl = location.origin + "/";

function qrNode(url, size = 4) {
  const box = el("div", { class: "qr" });
  try {
    const q = window.qrcode(0, "M");
    q.addData(url);
    q.make();
    box.innerHTML = q.createSvgTag({ cellSize: size, margin: 0, scalable: true });
  } catch { box.textContent = url; }
  return box;
}

function confetti() {
  const colors = ["#1c6655", "#ccdcca", "#018275", "#ff5a5f", "#2d2d2d"];
  $confetti.replaceChildren();
  for (let i = 0; i < 70; i++) {
    const c = el("i");
    c.style.left = Math.random() * 100 + "vw";
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2.4 + Math.random() * 2.2 + "s";
    c.style.animationDelay = Math.random() * 0.8 + "s";
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    $confetti.append(c);
  }
  setTimeout(() => $confetti.replaceChildren(), 5500);
}

/* ---------- views ---------- */

function lobby() {
  const { config, gifts } = state;
  const open = config.phase === "open";
  const givers = new Set(gifts.map((g) => g.g).filter(Boolean)).size;
  const receivers = new Set(gifts.map((g) => g.r)).size;
  const recent = [...gifts].sort((a, b) => b.ts - a.ts).slice(0, 7);

  const left = el("div", {},
    el("div", { class: "eb", text: EVENT_TITLE }),
    el("h1", { class: "h-hero", text: EVENT_SUBTITLE }),
    el("p", { class: "lead", text: open ? "올 한 해 고마웠던 선생님께 상을 드려 주세요." : "잠시 후 시상이 시작됩니다." }),
    el("div", { class: "qr-box" },
      qrNode(joinUrl),
      el("div", {},
        el("div", { class: "s", text: "휴대폰 카메라로 QR을 찍고 입장" }),
        el("div", { class: "u", style: "margin-top:1vmin", text: joinUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") }),
        el("div", { class: "s", text: "내 이름 선택 → 정해진 선생님께 상 주기" }))),
  );

  const right = el("div", {},
    el("div", { class: "stats" },
      el("div", { class: "stat" }, el("div", { class: "n", id: "nGifts", text: String(gifts.length) }), el("div", { class: "l", text: "보낸 상" })),
      config.showGiver ? el("div", { class: "stat" }, el("div", { class: "n", text: `${givers}` }), el("div", { class: "l", text: `참여 / ${config.teachers.length}명` })) : null,
      el("div", { class: "stat" }, el("div", { class: "n", text: `${receivers}` }), el("div", { class: "l", text: "상 받은 선생님" }))),
    el("div", { class: "feed" },
      recent.length ? recent.map((g) => {
        const key = `${g.g || ""}:${g.r}:${g.ts}`;
        const it = el("div", { class: "it" },
          el("span", { class: "t", text: `${nameOf(g.r)} 선생님` }),
          el("span", { class: "a", text: AWARDS[g.a]?.name || "" }));
        if (seenFeed.has(key)) it.style.animation = "none";
        seenFeed.add(key);
        return it;
      }) : el("div", { class: "it", style: "color:var(--ink-muted);animation:none", text: open ? "첫 번째 상을 기다리고 있어요…" : "시작을 기다리는 중" })),
  );
  return el("div", { class: "lobby" }, left, right);
}

function closed() {
  return el("div", { class: "center-full" },
    el("div", { class: "eb", text: "CLOSED" }),
    el("h1", { class: "h-big", text: "시상이 마감되었습니다" }),
    el("p", { class: "lead", text: `모두 ${state.gifts.length}개의 상이 전해졌어요. 잠시 후 시상식이 시작됩니다.` }));
}

function intro() {
  return el("div", { class: "center-full" },
    el("div", { class: "eb", text: "AWARDS CEREMONY" }),
    el("h1", { class: "h-hero", text: EVENT_SUBTITLE }),
    el("p", { class: "lead", text: `${EVENT_TITLE} · ${state.config.teachers.length}분의 선생님께 ${state.gifts.length}개의 상이 도착했어요.` }));
}

function ending(withQr) {
  return el("div", { class: "center-full" },
    el("div", { class: "eb", text: "THANK YOU" }),
    el("h1", { class: "h-big", text: "모든 선생님, 참 고마웠습니다" }),
    el("p", { class: "lead", text: "내년에도 함께하겠상!" }),
    withQr ? el("div", { class: "qr-box", style: "margin-top:5vmin" }, qrNode(joinUrl),
      el("div", { style: "text-align:left" },
        el("div", { class: "s", text: "QR로 입장하면" }),
        el("div", { class: "u", text: "내 상장을 볼 수 있어요" }))) : null);
}

function teacherView(id) {
  const mine = state.gifts.filter((g) => g.r === id);
  const counts = new Map();
  for (const g of mine) counts.set(g.a, (counts.get(g.a) || 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked.length ? ranked[0][1] : 0;
  const msgs = mine.filter((g) => g.m).sort(() => Math.random() - 0.5);

  const quote = el("div", { class: "quote" });
  let qi = 0;
  const showQuote = () => {
    if (!msgs.length) { quote.replaceChildren(el("div", { class: "q", text: "함께해 주셔서 고맙습니다." })); return; }
    const g = msgs[qi % msgs.length];
    quote.replaceChildren(
      el("div", { class: "q", text: `“${g.m}”` }),
      el("div", { class: "by" }, el("b", { text: AWARDS[g.a]?.name || "" }), g.g ? ` · ${nameOf(g.g)} 선생님이` : ""),
      el("div", { class: "pg", text: `${(qi % msgs.length) + 1} / ${msgs.length}` }));
    qi++;
  };
  showQuote();
  clearInterval(quoteTimer);
  if (msgs.length > 1) quoteTimer = setInterval(showQuote, 6500);

  return el("div", { class: "rv" },
    el("div", {},
      el("div", { class: "eb", text: "CONGRATULATIONS" }),
      el("div", { class: "nm", text: nameOf(id) }),
      el("div", { class: "sfx", text: "선생님" }),
      el("div", { class: "cnt" }, "받은 상", el("b", { text: `${mine.length}개` }))),
    el("div", {},
      el("div", { class: "chips" }, ranked.map(([a, n], i) => {
        const c = el("span", { class: "chip" + (n === top && top > 1 ? " top" : "") }, AWARDS[a]?.name || "", n > 1 ? el("i", { text: `×${n}` }) : null);
        c.style.animationDelay = `${0.25 + i * 0.12}s`;
        return c;
      })),
      quote),
  );
}

/* ---------- render loop ---------- */

function render() {
  const { config, gifts } = state;
  const ph = config.phase;
  $ph.textContent = { setup: "READY", open: "LIVE", closed: "CLOSED", reveal: "CEREMONY", finished: "THANK YOU" }[ph] || "";
  $hint.textContent = pin ? "← → 진행 · F 전체화면" : "F 전체화면";

  let key = ph;
  if (ph === "setup" || ph === "open") key += `:${gifts.length}:${config.updatedAt}`;
  if (ph === "closed") key += `:${gifts.length}`;
  if (ph === "reveal") key += `:${config.revealIndex}:${config.revealOrder.join(",")}`;
  if (key === lastKey) return;
  const prevKey = lastKey;
  lastKey = key;

  clearInterval(quoteTimer);
  let node;
  if (ph === "setup" || ph === "open") node = lobby();
  else if (ph === "closed") node = closed();
  else if (ph === "finished") node = ending(true);
  else {
    const i = config.revealIndex;
    const order = config.revealOrder;
    if (i < 0) node = intro();
    else if (i >= order.length) node = ending(false);
    else {
      node = teacherView(order[i]);
      if (prevKey !== key) confetti();
    }
  }
  node.classList.add("fade-in");
  $body.replaceChildren(node);
}

async function poll() {
  try {
    state = await api(`/api/state${pin ? `?pin=${encodeURIComponent(pin)}` : ""}`);
    render();
  } catch {}
}

async function step(delta) {
  if (!pin || !state || state.config.phase !== "reveal") return;
  const max = state.config.revealOrder.length;
  const index = Math.max(-1, Math.min(max, state.config.revealIndex + delta));
  try {
    const r = await api("/api/admin", { method: "POST", body: { pin, action: "setReveal", index } });
    state.config.revealIndex = r.config.revealIndex;
    render();
  } catch {}
}

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); step(1); }
  if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); step(-1); }
  if (e.key === "f" || e.key === "F") {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.();
  }
});

poll();
setInterval(() => { if (!document.hidden) poll(); }, 2500);
