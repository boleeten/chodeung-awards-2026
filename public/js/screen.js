import { AWARDS, EVENT_TITLE, EVENT_SUBTITLE, representativeAward, buildRevealPlan, revealStepInfo } from "./awards.js";
import { api, el } from "./api.js";
import { sound as soundImpl } from "./sound.js";

// 소리 사용 여부 (false: 배경음악·효과음 모두 끔. 다시 켜려면 true)
const SOUND_ON = false;
const noop = () => {};
const sound = SOUND_ON ? soundImpl : { setScene: noop, reveal: noop, ding: noop, toggle: noop, unlock: async () => {}, onChange: noop, useExternalMusic: noop, enabled: false, ready: false };

const pin = new URLSearchParams(location.search).get("pin") || "";
const $body = document.getElementById("body");
const $ph = document.getElementById("ph");
const $hint = document.getElementById("hint");
const $beams = document.getElementById("beams");
const bgs = [document.getElementById("bgA"), document.getElementById("bgB")];
let bgIdx = 0;
let bgCur = "";

let state = null;
let lastKey = "";
let lastCount = -1;
const seenFeed = new Set();
let quoteTimer = null;

const BG = {
  setup: "/img/stage-closed.jpg",
  open: "/img/stage-open-text.jpg",
  closed: "/img/stage-closed-text.jpg",
  intro: "/img/stage-trophy.jpg",
  teacher: "/img/stage-open-smoke.jpg",
  ending: "/img/stage-closed.jpg",
};
// preload
Object.values(BG).forEach((u) => { const i = new Image(); i.src = u; });

const nameOf = (id) => (state.config.teachers.find((t) => t.id === id) || {}).name || "";
const joinUrl = location.origin + "/";
const shortUrl = joinUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

function setBg(url) {
  if (url === bgCur) return;
  bgCur = url;
  const next = bgs[1 - bgIdx];
  next.style.backgroundImage = `url("${url}")`;
  next.classList.add("on");
  bgs[bgIdx].classList.remove("on");
  bgIdx = 1 - bgIdx;
}

function qrSvg(url) {
  try {
    const q = window.qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch { return ""; }
}

/* ---------- particle effects ---------- */

const cv = document.getElementById("fx");
const ctx = cv.getContext("2d");
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener("resize", resize);
resize();

const GOLDS = ["#ffe6a8", "#f3cf7a", "#e6b24f", "#fff4d6", "#d89a3a"];
const CONFETTI = ["#ff4d6d", "#ffb703", "#3a86ff", "#06d6a0", "#ff70a6", "#8338ec", "#ffd60a", "#fb5607", "#ffffff", "#f3cf7a"];
let parts = [];
let fxMode = "";
const rnd = (a, b) => a + Math.random() * (b - a);

function twinkle(strength = 1) {
  return { t: "tw", x: rnd(0, W), y: rnd(0, H * 0.85), r: rnd(0.6, 2.2) * strength, ph: rnd(0, 6.28), sp: rnd(0.6, 1.8), vy: rnd(-0.05, 0.12), c: GOLDS[(Math.random() * GOLDS.length) | 0] };
}
function flake(fromTop = false) {
  return { t: "fl", x: rnd(0, W), y: fromTop ? rnd(-H * 0.2, 0) : rnd(-H, H), w: rnd(4, 9), h: rnd(2, 5), a: rnd(0, 6.28), va: rnd(-0.06, 0.06), vy: rnd(0.4, 1.1), vx: rnd(-0.3, 0.3), sw: rnd(0, 6.28), c: GOLDS[(Math.random() * GOLDS.length) | 0] };
}
function ember() {
  return { t: "em", x: rnd(W * 0.1, W * 0.9), y: rnd(H * 0.6, H * 1.05), r: rnd(0.8, 2.4), vy: rnd(-0.25, -0.7), vx: rnd(-0.15, 0.15), life: rnd(0.4, 1), c: GOLDS[(Math.random() * GOLDS.length) | 0] };
}

function setFx(mode) {
  if (mode === fxMode) return;
  fxMode = mode;
  const conf = {
    setup: { tw: 45, fl: 0, em: 10, s: 0.9 },
    open: { tw: 110, fl: 55, em: 0, s: 1.2 },
    closed: { tw: 22, fl: 0, em: 14, s: 0.7 },
    intro: { tw: 60, fl: 0, em: 40, s: 1 },
    teacher: { tw: 60, fl: 18, em: 18, s: 1 },
    ending: { tw: 120, fl: 10, em: 20, s: 1 },
  }[mode] || { tw: 40, fl: 0, em: 0, s: 1 };
  const keep = parts.filter((p) => p.t === "cf");
  parts = keep;
  for (let i = 0; i < conf.tw; i++) parts.push(twinkle(conf.s));
  for (let i = 0; i < conf.fl; i++) parts.push(flake());
  for (let i = 0; i < conf.em; i++) parts.push(ember());
}

function burst(n = 160) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    parts.push({ t: "cf", x: W / 2 + side * rnd(W * 0.05, W * 0.38), y: rnd(-40, -5), w: rnd(6, 13), h: rnd(3, 7), a: rnd(0, 6.28), va: rnd(-0.2, 0.2),
      vx: rnd(-1.2, 1.2), vy: rnd(1.5, 4.5), sw: rnd(0, 6.28), c: CONFETTI[(Math.random() * CONFETTI.length) | 0], life: 1, solid: true });
  }
}
function sparkleAt(x, y, n = 26) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, 6.28), sp = rnd(1, 4);
    parts.push({ t: "cf", x, y, w: rnd(3, 6), h: rnd(3, 6), a: 0, va: rnd(-0.3, 0.3), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 1.5, sw: 0, c: GOLDS[(Math.random() * GOLDS.length) | 0], life: 1, fade: 0.02 });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(3, (now - last) / 16.7);
  last = now;
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  const tsec = now / 1000;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (p.t === "tw") {
      p.y += p.vy * dt;
      if (p.y > H) p.y = 0;
      const a = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(tsec * p.sp + p.ph)), 3);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
      g.addColorStop(0, p.c); g.addColorStop(1, "rgba(255,200,100,0)");
      ctx.globalAlpha = a; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 5, 0, 6.29); ctx.fill();
      if (a > 0.85 && p.r > 1.4) { // cross glint
        ctx.globalAlpha = (a - 0.85) * 5; ctx.fillStyle = "#fff6dc";
        ctx.fillRect(p.x - p.r * 6, p.y - 0.5, p.r * 12, 1); ctx.fillRect(p.x - 0.5, p.y - p.r * 6, 1, p.r * 12);
      }
    } else if (p.t === "em") {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= 0.0025 * dt;
      if (p.life <= 0 || p.y < H * 0.15) Object.assign(p, ember(), { life: 1 });
      ctx.globalAlpha = Math.max(0, p.life) * 0.8; ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    } else { // fl, cf
      p.sw += 0.05 * dt; p.a += p.va * dt;
      p.x += (p.vx + Math.sin(p.sw) * 0.6) * dt; p.y += p.vy * dt;
      if (p.t === "cf") { p.vy += 0.03 * dt; p.vx *= 0.995; if (p.fade) p.life -= p.fade * dt; }
      if (p.y > H + 20 || (p.life !== undefined && p.life <= 0)) {
        if (p.t === "fl") Object.assign(p, flake(true)); else { parts.splice(i, 1); continue; }
      }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      if (p.solid) ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = (p.t === "fl" ? 0.75 : 0.95) * (p.life ?? 1) * (0.55 + 0.45 * Math.abs(Math.cos(p.a * 2)));
      ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.sw)) + 1);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- views ---------- */

function pos(node, css) { node.setAttribute("style", css); return node; }

function vSetup() {
  setBg(BG.setup); setFx("setup"); $beams.classList.remove("on");
  const qr = el("div", { class: "qr", style: "width:26vmin;height:26vmin" }); qr.innerHTML = qrSvg(joinUrl);
  return [
    pos(el("div", { class: "eb", text: "당신의 섬김이 작품입니다" }), "margin-top:14vh"),
    pos(el("div", { class: "title t-l", text: "별의별 시상식" }), "margin-top:1.6vmin"),
    pos(el("div", { class: "qr-card" }, qr,
      el("div", { class: "qr-cap", text: "휴대폰 카메라로 QR을 찍어 입장해 주세요" }),
      el("div", { class: "qr-url", text: shortUrl })), "margin-top:4vmin"),
    pos(el("div", { class: "sub", text: "잠시 후 막이 오릅니다" }), "margin-top:3vmin"),
  ];
}

function vOpen() {
  setBg(BG.open); setFx("open"); $beams.classList.remove("on");
  const nGift = el("div", { class: "n", id: "nGift", text: String(state.gifts.length) });
  return [
    el("div", { class: "panel solo" },
      el("div", { class: "stat" }, nGift, el("div", { class: "l", text: "전해진 상" }))),
  ];
}

function buildFeed(recent) {
  return el("div", { class: "feed", id: "feed" },
    recent.length ? recent.map((g, i) => {
      const key = `${g.g || ""}:${g.r}:${g.ts}`;
      const it = el("div", { class: "it" + (seenFeed.has(key) ? "" : " new") + (i > 0 ? " old" : "") },
        `${nameOf(g.r)} 선생님 · `, el("b", { text: AWARDS[g.a]?.name || "" }));
      seenFeed.add(key);
      return it;
    }) : el("div", { class: "empty", text: "첫 번째 상을 기다리고 있어요…" }));
}

function updateOpen() {
  const n = document.getElementById("nGift");
  if (n) { n.textContent = String(state.gifts.length); n.classList.remove("pulse"); void n.offsetWidth; n.classList.add("pulse"); }
}

function vClosed() {
  setBg(BG.closed); setFx("closed"); $beams.classList.remove("on");
  return [
    pos(el("div", { class: "sub", text: `모두 ${state.gifts.length}개의 상이 전해졌어요` }), "position:absolute;top:62vh;left:0;right:0;font-size:3.2vmin;color:var(--cream)"),
    pos(el("div", { class: "eb", text: "THE CEREMONY BEGINS SOON" }), "position:absolute;top:70vh;left:0;right:0"),
  ];
}

function vIntro() {
  setBg(BG.intro); setFx("intro"); $beams.classList.remove("on");
  return [
    el("div", { style: "position:absolute;left:0;right:0;bottom:8vh" },
      el("div", { class: "eb", text: "AWARDS CEREMONY" }),
      el("div", { class: "title", style: "margin-top:1.2vmin;font-size:7.6vmin;line-height:1.25" }, "섬김이 빛나는 밤,", el("br"), "이제 발표합니다"),
      el("div", { class: "sub", text: `${state.config.teachers.length}분의 선생님께 ${state.gifts.length}개의 상이 도착했어요` })),
  ];
}

function vEnding(withQr) {
  setBg(BG.ending); setFx("ending"); $beams.classList.remove("on");
  const nodes = [
    pos(el("div", { class: "eb", text: "THANK YOU" }), `margin-top:${withQr ? 12 : 30}vh`),
    pos(el("div", { class: "title t-l", text: "모든 선생님, 참 고마웠습니다" }), "margin-top:1.6vmin"),
    el("div", { class: "gold-rule" }),
    pos(el("div", { class: "sub", text: "내년에도 함께하겠상!" }), "margin-top:0"),
  ];
  if (withQr) {
    const qr = el("div", { class: "qr", style: "width:22vmin;height:22vmin" }); qr.innerHTML = qrSvg(joinUrl);
    nodes.push(pos(el("div", { class: "qr-card" }, qr,
      el("div", { class: "qr-cap", text: "QR로 들어와 내 상장을 받아 가세요" }),
      el("div", { class: "qr-url", text: shortUrl })), "margin-top:3.6vmin"));
  }
  return nodes;
}

function vTeacher(id) {
  setBg(BG.teacher); setFx("teacher"); $beams.classList.add("on");
  const mine = state.gifts.filter((g) => g.r === id);
  const rep = representativeAward(state.config, id, state.gifts);
  const msgs = mine.filter((g) => g.m);
  const dense = msgs.length > 4 ? " dense" : "";

  setTimeout(() => burst(360), 500);

  return [
    pos(el("div", { class: "eb", text: "CONGRATULATIONS" }), "margin-top:9vh"),
    pos(el("div", { class: "name", text: nameOf(id) }), "margin-top:1.2vmin"),
    el("div", { class: "sfx", text: "선생님" }),
    rep ? el("div", { class: "rep" },
      el("div", { class: "rep-l", text: "대표 상" }),
      el("div", { class: "rep-n", text: AWARDS[rep.id].name }),
      el("div", { class: "rep-d", text: AWARDS[rep.id].desc })) : null,
    msgs.length
      ? el("div", { class: "msgs" + dense }, msgs.map((g, i) => {
          const m = el("div", { class: "msg" },
            el("div", { class: "q", text: `“${g.m}”` }),
            el("div", { class: "by" }, el("b", { text: AWARDS[g.a]?.name || "" })));
          m.style.animationDelay = `${1.6 + i * 0.35}s`;
          return m;
        }))
      : el("div", { class: "msgs" }, el("div", { class: "msg", style: "animation-delay:1.6s" }, el("div", { class: "q", text: "함께해 주셔서 고맙습니다." }))),
  ];
}

function vAwardSlide(plan, info) {
  setBg(BG.teacher); setFx("teacher"); $beams.classList.add("on");
  const slide = plan[info.k];
  const aw = AWARDS[slide.award];
  const head = el("div", { class: "eb", text: `AWARD ${info.k + 1} / ${plan.length}` });
  if (info.sub === 0) {
    return [
      pos(head, "margin-top:24vh"),
      pos(el("div", { class: "sub", text: "이 상은" }), "margin-top:4vmin;font-size:3.4vmin"),
      pos(el("div", { class: "title", text: `${aw.desc}께` }), "margin-top:1.6vmin;font-size:6.2vmin;max-width:80vw"),
      pos(el("div", { class: "sub", text: "드립니다" }), "margin-top:1.6vmin;font-size:3.4vmin"),
    ];
  }
  if (info.sub === 1) {
    return [
      pos(head, "margin-top:24vh"),
      pos(el("div", { class: "sub", text: aw.desc }), "margin-top:3vmin;font-size:2.8vmin"),
      el("div", { class: "aw-big", text: aw.name }),
      pos(el("div", { class: "sub", text: "받는 분은…" }), "margin-top:3vmin;font-size:3vmin"),
    ];
  }
  const n = slide.recipients.length;
  const size = n <= 2 ? 10 : n <= 4 ? 8 : n <= 8 ? 6.2 : n <= 14 ? 4.8 : 3.8;
  setTimeout(() => burst(360), 300);
  const f = slide.featured;
  return [
    pos(head, `margin-top:${n > 8 ? 9 : 17}vh`),
    el("div", { class: "aw-mid", text: aw.name }),
    el("div", { class: "winners", style: `--s:${size}vmin` }, slide.recipients.map((id, i) => {
      const w = el("span", { class: "winner" }, nameOf(id), el("small", { text: " 선생님" }));
      w.style.animationDelay = `${0.15 + i * 0.22}s`;
      return w;
    })),
    f ? el("div", { class: "feat", style: `animation-delay:${0.6 + n * 0.22}s` },
      el("div", { class: "q", text: `“${f.m}”` })) : null,
  ];
}

/* ---------- render loop ---------- */

function render() {
  const { config, gifts } = state;
  const ph = config.phase;
  $ph.textContent = { setup: "READY", open: "NOW AWARDING", closed: "CLOSED", reveal: "CEREMONY", finished: "THANK YOU" }[ph] || "";
  $hint.textContent = (pin ? "← → 진행 · F 전체화면" : "F 전체화면") + (SOUND_ON ? " · M 소리" : "");

  let key = ph;
  if (ph === "setup") key += `:${config.updatedAt}`;
  if (ph === "open") key += `:${gifts.length}:${config.updatedAt}`;
  if (ph === "closed") key += `:${gifts.length}`;
  if (ph === "reveal") key += `:${config.revealIndex}:${config.revealSort}:${gifts.length}:${config.updatedAt}`;
  if (key === lastKey) return;
  const sameOpen = ph === "open" && lastKey.startsWith("open:") && lastKey.endsWith(`:${config.updatedAt}`);
  lastKey = key;
  if (sameOpen) {
    updateOpen();
    if (gifts.length > lastCount && lastCount >= 0) {
      sound.ding();
      const r = document.getElementById("nGift")?.getBoundingClientRect();
      if (r) sparkleAt(r.left + r.width / 2, r.top + r.height / 2, 30);
    }
    lastCount = gifts.length;
    return;
  }

  clearInterval(quoteTimer);
  let nodes;
  if (ph === "setup") { nodes = vSetup(); sound.setScene("setup"); ytScene_("setup"); }
  else if (ph === "open") { nodes = vOpen(); sound.setScene("open"); ytScene_("open"); }
  else if (ph === "closed") { nodes = vClosed(); sound.setScene("closed"); ytScene_("closed"); }
  else if (ph === "finished") { nodes = vEnding(true); sound.setScene("ending"); ytScene_("ending"); }
  else {
    const plan = buildRevealPlan(config, gifts);
    const info = revealStepInfo(plan, config.revealIndex);
    if (info.kind === "intro") { nodes = vIntro(); sound.setScene("intro"); ytScene_("intro"); }
    else if (info.kind === "ending") { nodes = vEnding(false); sound.setScene("ending"); ytScene_("ending"); }
    else { nodes = vAwardSlide(plan, info); sound.setScene("teacher"); if (info.sub === 2) sound.reveal(); ytScene_("teacher"); }
  }
  $body.replaceChildren(...nodes.filter(Boolean));

  if (ph === "open") lastCount = gifts.length;
}

async function poll() {
  try {
    state = await api(`/api/state${pin ? `?pin=${encodeURIComponent(pin)}` : ""}`);
    render();
  } catch {}
}

async function step(delta) {
  if (!pin || !state || state.config.phase !== "reveal") return;
  const max = revealStepInfo(buildRevealPlan(state.config, state.gifts), 0).total;
  const index = Math.max(-1, Math.min(max, state.config.revealIndex + delta));
  try {
    const r = await api("/api/admin", { method: "POST", body: { pin, action: "setReveal", index } });
    state.config.revealIndex = r.config.revealIndex;
    render();
  } catch {}
}

/* ---------- YouTube background music ---------- */
// 배경음악: CCM 피아노 연주 모음집 (Christian BGM 크리스챤 BGM)
const YT_ID = "Abtso3fd1bs";
const YT_VOL = { setup: 55, open: 60, closed: 45, intro: 35, teacher: 30, ending: 55 };
let yt = null, ytReady = false, ytScene = "setup", duckUntil = 0;
const $yt = el("div", { class: "yt", title: "배경음악" }, el("div", { id: "ytPlayer" }));
if (SOUND_ON) document.body.append($yt);
window.onYouTubeIframeAPIReady = () => {
  yt = new window.YT.Player("ytPlayer", {
    width: 200, height: 113, videoId: YT_ID,
    playerVars: { autoplay: 0, controls: 1, loop: 1, playlist: YT_ID, rel: 0, playsinline: 1, modestbranding: 1 },
    events: {
      onReady: () => { ytReady = true; sound.useExternalMusic(true); ytApply(); },
      onError: () => { ytReady = false; sound.useExternalMusic(false); $yt.hidden = true; },
    },
  });
};
if (SOUND_ON) { const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; sc.onerror = () => { $yt.hidden = true; }; document.head.append(sc); }
function ytApply() {
  if (!ytReady) return;
  const want = sound.enabled && sound.ready;
  const vol = Date.now() < duckUntil ? 12 : (YT_VOL[ytScene] ?? 50);
  try {
    yt.setVolume(vol);
    const st = yt.getPlayerState();
    if (want && st !== 1 && st !== 3) yt.playVideo();
    if (!want && st === 1) yt.pauseVideo();
  } catch {}
}
function ytScene_(name) { ytScene = name; ytApply(); }
function ytDuck(ms) { duckUntil = Date.now() + ms; ytApply(); setTimeout(ytApply, ms + 50); }
if (SOUND_ON) setInterval(ytApply, 3000);

/* ---------- sound toggle ---------- */
const $snd = el("button", { class: "snd", type: "button", "aria-label": "소리 켜기/끄기" });
const $gate = el("button", { class: "snd-gate", type: "button" }, "🔊  화면을 한 번 클릭하면 음악과 효과음이 켜져요");
if (SOUND_ON) document.body.append($snd, $gate);
function paintSnd() {
  $snd.textContent = sound.enabled ? "🔊 소리 켬" : "🔇 소리 끔";
  $gate.hidden = sound.ready || !sound.enabled;
}
sound.onChange(() => { paintSnd(); ytApply(); });
paintSnd();
$snd.addEventListener("click", (e) => { e.stopPropagation(); sound.toggle(); });
const unlockOnce = () => { if (sound.enabled && !sound.ready) sound.unlock().then(() => { paintSnd(); ytApply(); }); else ytApply(); };
addEventListener("pointerdown", unlockOnce);
addEventListener("keydown", (e) => { if (e.key !== "m" && e.key !== "M") unlockOnce(); });

document.addEventListener("keydown", (e) => {
  if (SOUND_ON && (e.key === "m" || e.key === "M")) { sound.toggle(); return; }
  if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); step(1); }
  if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); step(-1); }
  if (e.key === "f" || e.key === "F") {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.();
  }
});

poll();
setInterval(() => { if (!document.hidden) poll(); }, 2500);
