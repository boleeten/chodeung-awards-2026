import { CATEGORIES, AWARDS, MESSAGE_MAX, EVENT_TITLE, EVENT_SUBTITLE, missionsFor } from "./awards.js";
import { api, el, toast, LEAF_SVG, byName } from "./api.js";

const $app = document.getElementById("app");
const $bar = document.getElementById("bar");
const $barInner = document.getElementById("barInner");
const $back = document.getElementById("back");
const $who = document.getElementById("who");

const LS = { me: "aw26_me", token: "aw26_token" };
if (new URLSearchParams(location.search).has("switch")) {
  localStorage.removeItem("aw26_me");
  history.replaceState(null, "", "/");
}

const S = {
  cfg: null,
  me: localStorage.getItem(LS.me) || "",
  gifts: [],
  view: "loading",
  draft: null, // { r, a, m, editing }
  tab: "all",
  query: "",
  busy: false,
};

function token() {
  let t = localStorage.getItem(LS.token);
  if (!t) {
    t = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
    localStorage.setItem(LS.token, t);
  }
  return t;
}

const teacher = (id) => (S.cfg?.teachers || []).find((t) => t.id === id);
const nameOf = (id) => teacher(id)?.name || "";
const missions = () => (S.cfg ? missionsFor(S.cfg, S.me) : []);
const giftTo = (r) => S.gifts.find((g) => g.r === r);
const freeUsed = () => S.gifts.filter((g) => !missions().includes(g.r)).length;

function setBar(...nodes) {
  $barInner.replaceChildren(...nodes);
  $bar.hidden = nodes.length === 0;
}

function go(view) {
  S.view = view;
  render();
  window.scrollTo(0, 0);
}

/* ---------- views ---------- */

function vLoading() {
  return el("div", { class: "center" }, el("p", { class: "muted", text: "불러오는 중…" }));
}

function vPick() {
  const list = [...S.cfg.teachers].sort(byName);
  const q = S.query.trim();
  const shown = q ? list.filter((t) => t.name.includes(q)) : list;
  const grid = el("div", { class: "names" },
    shown.map((t) => el("button", { class: "name-btn", onclick: () => pickMe(t.id) }, el("span", { text: t.name }))));
  return el("div", { class: "fade-in" },
    el("div", { style: "padding:44px 0 28px" },
      el("div", { class: "eyebrow", text: EVENT_TITLE }),
      el("h1", { class: "title-xl", text: S.cfg.phase === "finished" ? "상장이 도착했어요" : "별의별 시상식" }),
      S.cfg.phase === "finished"
        ? el("p", { class: "cert-cta" }, el("span", { class: "arrow", text: "↓" }), "내 이름을 누르면 내 상장이 열려요")
        : el("p", { class: "cert-cta" }, el("span", { class: "arrow", text: "↓" }), "내 이름을 눌러 입장해 주세요")),
    list.length > 12 ? el("input", {
      class: "search", type: "search", placeholder: "이름 검색", value: S.query,
      oninput: (e) => { S.query = e.target.value; const pos = e.target.selectionStart; render(); const s = $app.querySelector(".search"); s.focus(); s.setSelectionRange(pos, pos); },
    }) : null,
    list.length ? grid : el("p", { class: "notice", text: "아직 교사 명단이 없어요. 관리자에게 알려 주세요." }),
  );
}

function giftCard(g) {
  const aw = AWARDS[g.a];
  return el("button", { class: "card sent", onclick: () => openGiftSheet(g) },
    el("span", { class: "check", text: "✓" }),
    el("div", { class: "grow" },
      el("div", { class: "who", text: `${nameOf(g.r)} 선생님` }),
      el("div", { class: "what", text: aw ? aw.name : "" }),
      el("div", { class: "msg", text: g.m })),
  );
}

function vHome() {
  const ms = missions();
  const missionDone = ms.filter((r) => giftTo(r)).length;
  const allDone = ms.length > 0 && missionDone === ms.length;

  return el("div", { class: "fade-in" },
    el("div", { style: "padding:36px 0 8px" },
      el("div", { class: "eyebrow", text: EVENT_TITLE }),
      el("h1", { class: "title-xl", text: "오늘은 내가 시상자" }),
      el("p", { style: "margin:14px 0 0;font-size:17px" }, el("b", { text: `${nameOf(S.me)} 선생님,` }), " 올 한 해 함께한 선생님께 상을 드려 주세요.")),
    ms.length ? el("div", { class: "sec" },
      el("div", { class: "sec-hd" },
        el("span", { class: "label", text: "MISSION · 내가 드릴 상" }),
        el("span", { class: "count", text: `${missionDone} / ${ms.length}` })),
      el("p", { class: "caption", style: "margin:-6px 0 14px", text: `제비뽑기로 정해진 ${ms.length}분이에요. 모든 선생님이 빠짐없이 상을 받도록 꼭 챙겨 주세요.` }),
      ms.map((r) => giftTo(r) ? giftCard(giftTo(r)) :
        el("button", { class: "card todo", onclick: () => startGift(r) },
          el("span", { class: "dot" }),
          el("div", { class: "grow" }, el("div", { class: "who", text: `${nameOf(r)} 선생님` })),
          el("span", { class: "cta", text: "상 주기 →" }))),
    ) : null,
    allDone ? el("p", { class: "notice", style: "margin-top:32px", text: "모두 보냈어요! 따뜻한 마음 고맙습니다." }) : null,
    el("p", { class: "caption", style: "margin-top:28px", text: "보낸 상은 시상 마감 전까지 눌러서 고치거나 취소할 수 있어요." }),
  );
}

function vChoose() {
  const ms = missions();
  const full = freeUsed() >= S.cfg.freeCount;
  const list = S.cfg.teachers.filter((t) => t.id !== S.me).sort(byName);
  const q = S.query.trim();
  const shown = q ? list.filter((t) => t.name.includes(q)) : list;
  return el("div", { class: "fade-in" },
    el("div", { style: "padding:28px 0 20px" }, el("h2", { class: "title-l", text: "누구에게 상을 드릴까요?" })),
    list.length > 12 ? el("input", {
      class: "search", type: "search", placeholder: "이름 검색", value: S.query,
      oninput: (e) => { S.query = e.target.value; const pos = e.target.selectionStart; render(); const s = $app.querySelector(".search"); s.focus(); s.setSelectionRange(pos, pos); },
    }) : null,
    el("div", { class: "names" }, shown.map((t) => {
      const sent = giftTo(t.id);
      const isM = ms.includes(t.id);
      return el("button", {
        class: "name-btn" + (sent ? " done" : ""),
        onclick: () => {
          if (sent) return openGiftSheet(sent);
          if (!isM && full) return toast(`자유 시상은 ${S.cfg.freeCount}분까지예요.`);
          startGift(t.id);
        },
      }, el("span", { text: t.name }), sent ? el("span", { class: "tag", text: "보냄" }) : isM ? el("span", { class: "tag", text: "미션" }) : null);
    })),
  );
}

function vAward() {
  const d = S.draft;
  return el("div", { class: "fade-in" },
    el("div", { style: "padding:28px 0 16px" },
      el("div", { class: "eyebrow", text: `TO. ${nameOf(d.r)}` }),
      el("h2", { class: "title-l", style: "margin-top:6px", text: `${nameOf(d.r)} 선생님께 어떤 상을 드릴까요?` })),
    CATEGORIES.map((c) => el("div", {},
      el("div", { class: "cat-hd", text: c.label }),
      c.awards.map(([id, name, desc]) => el("button", {
        class: "award" + (d.a === id ? " on" : ""), "aria-pressed": String(d.a === id),
        onclick: () => { d.a = id; render(); },
      }, el("div", { class: "nm", text: name }), el("div", { class: "ds", text: desc }))))),
  );
}

function vMsg() {
  const d = S.draft;
  const aw = AWARDS[d.a];
  const ta = el("textarea", {
    class: "msg", maxlength: String(MESSAGE_MAX), rows: "4",
    placeholder: "예) 매주 제일 먼저 오셔서 아이들 맞아주신 모습, 늘 감사했어요!",
  });
  ta.value = d.m || "";
  const counter = el("div", { class: "counter", text: `${ta.value.length} / ${MESSAGE_MAX}` });
  ta.addEventListener("input", () => {
    d.m = ta.value;
    counter.textContent = `${ta.value.length} / ${MESSAGE_MAX}`;
    syncSendBtn();
  });
  return el("div", { class: "fade-in" },
    el("div", { style: "padding:28px 0 18px" },
      el("h2", { class: "title-l", text: "칭찬 한 줄을 남겨 주세요" }),
      el("p", { class: "caption", style: "margin:6px 0 0", text: "왜 이 상을 드리는지 적어 주시면 시상식에서 함께 소개돼요." })),
    el("div", { class: "medal" },
      el("div", { class: "to", text: `${nameOf(d.r)} 선생님` }),
      el("div", { class: "aw", text: aw.name }),
      el("div", { class: "ds", text: aw.desc })),
    el("div", { style: "margin-top:20px" }, ta, counter),
  );
}

function vDone() {
  const d = S.draft;
  const aw = AWARDS[d.a];
  return el("div", { class: "center" },
    el("div", { class: "done-pop", style: "display:flex;flex-direction:column;align-items:center" },
      el("div", { class: "leaf", "aria-hidden": "true" }),
      el("div", { class: "eyebrow", text: d.editing ? "UPDATED" : "SENT" }),
      el("h2", { class: "title-l", style: "margin-top:8px", text: d.editing ? "상을 고쳤어요" : "상을 보냈어요!" }),
      el("p", { class: "muted", style: "margin:10px 0 0" }, `${nameOf(d.r)} 선생님께 `, el("b", { style: "color:var(--green-700)", text: `‘${aw.name}’` }))),
  );
}

function vWait() {
  const p = S.cfg.phase;
  const M = {
    setup: ["READY", "곧 시상이 시작돼요", "시작되면 이 화면이 저절로 바뀌어요. 잠시만 기다려 주세요."],
    closed: ["CLOSED", "시상이 마감됐어요", `보내주신 상 ${S.gifts.length}개, 정말 감사합니다. 이제 앞 화면을 봐 주세요.`],
    reveal: ["AWARDS", "시상식 진행 중", "앞 화면에서 한 분씩 공개돼요. 축하의 박수를 보내 주세요!"],
    finished: ["THANK YOU", "모든 시상이 끝났어요", "올 한 해, 참 고마웠습니다. 받은 상과 칭찬을 상장으로 간직하세요."],
  }[p] || ["", "", ""];
  return el("div", { class: "center fade-in" },
    el("div", { class: "leaf", "aria-hidden": "true" }),
    el("div", { class: "eyebrow", text: M[0] }),
    el("h2", { class: "title-l", style: "margin-top:8px", text: M[1] }),
    el("p", { class: "muted", style: "margin:10px 0 0;max-width:320px", text: M[2] }),
    p === "finished" && S.me ? el("a", { class: "btn green", style: "margin-top:28px;min-width:220px", href: `/award.html?t=${encodeURIComponent(S.me)}` }, "내 상장 보기") : null,
  );
}

/* ---------- render ---------- */

let sendBtn = null;
function syncSendBtn() {
  if (sendBtn) sendBtn.disabled = S.busy || !(S.draft?.m || "").trim();
}

function render() {
  const v = S.view;
  let node;
  if (v === "loading") node = vLoading();
  else if (v === "pick") node = vPick();
  else if (v === "wait") node = vWait();
  else if (v === "home") node = vHome();
  else if (v === "choose") node = vChoose();
  else if (v === "award") node = vAward();
  else if (v === "msg") node = vMsg();
  else if (v === "done") node = vDone();
  if (v === render.lastView) node.classList.remove("fade-in");
  render.lastView = v;
  $app.replaceChildren(node);
  const leaf = $app.querySelector(".leaf");
  if (leaf) leaf.innerHTML = LEAF_SVG;

  $back.hidden = !["choose", "award", "msg"].includes(v);
  $who.hidden = !(S.me && ["home", "wait"].includes(v));
  $who.textContent = S.me ? `${nameOf(S.me)} · 바꾸기` : "";

  sendBtn = null;
  if (v === "award") {
    setBar(el("button", { class: "btn block", disabled: !S.draft.a, onclick: () => go("msg") }, "다음"));
  } else if (v === "msg") {
    sendBtn = el("button", { class: "btn green block", onclick: send }, S.draft.editing ? "고친 내용 보내기" : "상 보내기");
    setBar(sendBtn);
    syncSendBtn();
  } else if (v === "done") {
    setBar(el("button", { class: "btn block", onclick: () => go("home") }, "계속하기"));
  } else {
    setBar();
  }
}

$back.addEventListener("click", () => {
  if (S.view === "msg") go("award");
  else if (S.view === "award") go("home");
  else go("home");
});
$who.addEventListener("click", () => {
  sheet("이름을 바꿀까요?", "다른 선생님 이름으로 다시 들어가요. 보낸 상은 그대로 남아요.", [
    ["취소", "ghost", null],
    ["이름 바꾸기", "", () => { S.me = ""; localStorage.removeItem(LS.me); S.gifts = []; S.query = ""; go(S.cfg.phase === "open" ? "pick" : "pick"); }],
  ]);
});

/* ---------- actions ---------- */

function sheet(title, desc, buttons) {
  const bg = el("div", { class: "sheet-bg", onclick: (e) => { if (e.target === bg) bg.remove(); } });
  const sh = el("div", { class: "sheet fade-in", role: "dialog", "aria-modal": "true" },
    el("h3", { class: "title-m", text: title }),
    desc ? el("p", { class: "muted", style: "margin:8px 0 0;font-size:14px", text: desc }) : null,
    el("div", { class: "row" }, buttons.map(([label, kind, fn]) =>
      el("button", { class: "btn " + kind, onclick: () => { bg.remove(); fn && fn(); } }, label))));
  bg.append(sh);
  document.body.append(bg);
}

async function pickMe(id, force = false) {
  if (S.cfg?.phase === "finished") {
    S.me = id;
    localStorage.setItem(LS.me, id);
    location.replace(`/award.html?t=${encodeURIComponent(id)}`);
    return;
  }
  try {
    const r = await api("/api/me", { method: "POST", body: { g: id, token: token(), force } });
    if (r.conflict) {
      return sheet(`${nameOf(id)} 선생님이 맞으신가요?`, "이 이름으로 이미 다른 기기에서 들어왔어요. 본인이 맞으면 계속해 주세요.", [
        ["아니에요", "ghost", null],
        ["네, 맞아요", "green", () => pickMe(id, true)],
      ]);
    }
    S.me = id;
    localStorage.setItem(LS.me, id);
    await loadMine();
    routeByPhase(true);
  } catch (e) { toast(e.message); }
}

function startGift(r) {
  const prev = giftTo(r);
  S.draft = prev ? { r, a: prev.a, m: prev.m, editing: true } : { r, a: "", m: "" };
  S.tab = "all";
  go("award");
}

function openGiftSheet(g) {
  if (S.cfg.phase !== "open") return;
  sheet(`${nameOf(g.r)} 선생님 · ${AWARDS[g.a]?.name || ""}`, g.m, [
    ["보내기 취소", "ghost", () => cancelGift(g)],
    ["고치기", "", () => startGift(g.r)],
  ]);
}

async function cancelGift(g) {
  try {
    const r = await api("/api/gift", { method: "DELETE", body: { g: S.me, r: g.r } });
    S.gifts = r.gifts;
    toast("보낸 상을 취소했어요.");
    go("home");
  } catch (e) { toast(e.message); }
}

async function send() {
  if (S.busy) return;
  const d = S.draft;
  S.busy = true; syncSendBtn();
  try {
    const r = await api("/api/gift", { method: "POST", body: { g: S.me, r: d.r, a: d.a, m: d.m } });
    S.gifts = r.gifts;
    go("done");
    setTimeout(() => { if (S.view === "done") go("home"); }, 2600);
  } catch (e) {
    toast(e.message, 3000);
  } finally {
    S.busy = false; syncSendBtn();
  }
}

async function loadMine() {
  if (!S.me) return;
  try {
    const r = await api(`/api/me?g=${encodeURIComponent(S.me)}`);
    S.gifts = r.gifts || [];
  } catch {
    // 명단에서 빠진 이름이면 다시 고르기
    S.me = ""; localStorage.removeItem(LS.me); S.gifts = [];
  }
}

function routeByPhase(force = false) {
  if (!S.me || !teacher(S.me)) {
    if (S.view !== "pick" || force) go("pick");
    return;
  }
  if (S.cfg.phase === "finished") {
    location.replace(`/award.html?t=${encodeURIComponent(S.me)}`);
    return;
  }
  if (S.cfg.phase === "open") {
    if (force || ["wait", "loading", "pick"].includes(S.view)) go("home");
  } else if (S.view !== "wait" || force) {
    go("wait");
  } else {
    render();
  }
}

async function loadConfig() {
  const cfg = await api("/api/config");
  const prev = S.cfg;
  S.cfg = cfg;
  return !prev || prev.phase !== cfg.phase || prev.updatedAt !== cfg.updatedAt;
}

async function boot() {
  render();
  try {
    await loadConfig();
    if (S.me && teacher(S.me)) await loadMine();
    else { S.me = ""; localStorage.removeItem(LS.me); }
    routeByPhase(true);
  } catch (e) {
    $app.replaceChildren(el("div", { class: "center" }, el("p", { class: "muted", text: e.message })));
  }
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const prevPhase = S.cfg?.phase;
      const changed = await loadConfig();
      if (!changed) return;
      if (S.cfg.phase !== prevPhase) {
        if (prevPhase === "open" && ["award", "msg"].includes(S.view)) toast("시상이 마감됐어요.");
        routeByPhase(S.cfg.phase !== "open" || ["wait", "pick", "loading"].includes(S.view));
      } else if (["pick", "choose", "home", "wait"].includes(S.view)) {
        if (!S.me || teacher(S.me)) render(); else routeByPhase(true);
      }
    } catch {}
  }, 6000);
}

boot();
