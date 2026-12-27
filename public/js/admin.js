import { AWARDS, missionsFor, buildRevealPlan, revealStepInfo, REVEAL_SUBSTEPS, representativeAward } from "./awards.js";
import { api, el, toast, byName } from "./api.js";

const $app = document.getElementById("app");
const $logout = document.getElementById("logout");
const KEY = "aw26_pin";
let pin = sessionStorage.getItem(KEY) || "";
let S = null; // { config, gifts }
let rosterDirty = false;

const PH = [
  ["setup", "준비", "명단 입력"],
  ["open", "시상 시작", "참가자 입장"],
  ["closed", "마감", "더 못 보내요"],
  ["reveal", "시상식", "상별로 발표"],
  ["finished", "종료", "상장 공개"],
];

const nameOf = (id) => (S.config.teachers.find((t) => t.id === id) || {}).name || "?";

async function admin(action, extra = {}) {
  const r = await api("/api/admin", { method: "POST", body: { pin, action, ...extra } });
  if (r.config) S.config = { ...S.config, ...r.config };
  return r;
}

function confirmSheet(title, desc, okLabel, fn, danger = false) {
  const bg = el("div", { class: "sheet-bg", onclick: (e) => { if (e.target === bg) bg.remove(); } });
  bg.append(el("div", { class: "sheet fade-in", role: "dialog", "aria-modal": "true" },
    el("h3", { class: "title-m", text: title }),
    el("p", { class: "muted", style: "margin:8px 0 0;font-size:14px", text: desc }),
    el("div", { class: "row", style: "margin-top:18px;flex-wrap:nowrap" },
      el("button", { class: "btn ghost", style: "flex:1", onclick: () => bg.remove() }, "취소"),
      el("button", { class: "btn" + (danger ? "" : " green"), style: "flex:1" + (danger ? ";background:var(--error);border-color:var(--error)" : ""), onclick: () => { bg.remove(); fn(); } }, okLabel))));
  document.body.append(bg);
}

/* ---------- login ---------- */

function loginView() {
  $logout.hidden = true;
  const input = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", placeholder: "PIN", "aria-label": "관리자 PIN" });
  const err = el("p", { class: "err" });
  const go = async () => {
    try {
      pin = input.value.trim();
      await api("/api/admin", { method: "POST", body: { pin, action: "check" } });
      sessionStorage.setItem(KEY, pin);
      start();
    } catch (e) { err.textContent = e.message; }
  };
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  $app.replaceChildren(el("div", { class: "login" },
    el("div", { class: "eyebrow", text: "TEACHER AWARDS 2026" }),
    el("h1", { class: "title-l", style: "margin-top:8px", text: "관리자 입장" }),
    input, el("button", { class: "btn block", style: "margin-top:10px", onclick: go }, "들어가기"), err));
  input.focus();
}

/* ---------- main ---------- */

let $phase, $reveal, $status, $roster, $opts, $links, $gifts;
const openRows = new Set();
let giftQuery = "";

function layout() {
  $logout.hidden = false;
  $phase = el("div");
  $reveal = el("div");
  $status = el("div");
  $gifts = el("div");
  $links = el("div");
  $opts = el("div");
  $roster = el("div");
  $app.replaceChildren(
    el("div", { style: "padding:32px 0 8px" },
      el("div", { class: "eyebrow", text: "TEACHER AWARDS 2026" }),
      el("h1", { class: "title-l", style: "margin-top:6px", text: "시상식 진행판" })),
    sec("진행 단계", $phase),
    sec("시상식 진행", $reveal),
    sec("주소와 QR", $links),
    sec("현황", $status),
    sec("받은 상 목록 (실시간)", $gifts),
    sec("교사 명단", $roster),
    sec("설정", $opts),
    sec("초기화", dangerZone()),
  );
  renderRoster();
}

function sec(title, body) {
  return el("section", { class: "sec" }, el("div", { class: "sec-hd" }, el("span", { class: "label", text: title })), body);
}

function renderPhase() {
  const cur = S.config.phase;
  $phase.replaceChildren(el("div", { class: "steps" }, PH.map(([id, label, sub]) =>
    el("button", {
      class: "step" + (cur === id ? " on" : ""),
      onclick: () => {
        if (id === cur) return;
        if (id === "open" && !S.config.teachers.length) return toast("먼저 교사 명단을 저장해 주세요.");
        confirmSheet(`‘${label}’ 단계로 바꿀까요?`, {
          setup: "참가자 화면이 대기 상태가 돼요.",
          open: "참가자가 상을 보낼 수 있게 돼요.",
          closed: "더 이상 상을 보내거나 고칠 수 없어요. 대형 화면에 마감 안내가 나와요.",
          reveal: "대형 화면이 시상식 모드로 바뀌어요. 칭찬 문구가 공개돼요.",
          finished: "참가자가 각자 자기 상장을 볼 수 있게 돼요.",
        }[id], "바꾸기", async () => {
          try { await admin("setPhase", { phase: id }); renderAll(); } catch (e) { toast(e.message); }
        });
      },
    }, label, el("small", { text: sub })))));
}

function renderReveal() {
  const { revealIndex: i, phase } = S.config;
  const plan = buildRevealPlan(S.config, S.gifts);
  const info = revealStepInfo(plan, i);
  const SUB = ["의미 소개", "상 이름 공개", "받는 분 공개"];
  const desc = (inf) => inf.kind === "intro" ? "오프닝 화면" : inf.kind === "ending" ? "마무리 화면"
    : `${inf.k + 1}/${plan.length} · ${AWARDS[plan[inf.k].award].name} · ${SUB[inf.sub]}`;
  const nextInfo = revealStepInfo(plan, i + 1);
  const disabled = phase !== "reveal";
  const move = async (d) => {
    const index = Math.max(-1, Math.min(info.total, S.config.revealIndex + d));
    try { await admin("setReveal", { index }); renderReveal(); } catch (e) { toast(e.message); }
  };
  const sortBtn = (key, label) => el("button", {
    class: "btn sm " + ((S.config.revealSort || "few") === key ? "" : "ghost"),
    onclick: async () => { try { await admin("setOptions", { revealSort: key }); renderReveal(); toast("발표 순서를 바꿨어요."); } catch (e) { toast(e.message); } },
  }, label);
  const none = S.config.teachers.filter((t) => !S.gifts.some((g) => g.r === t.id)).length;
  const curK = info.kind === "award" ? info.k : info.kind === "ending" ? plan.length : -1;
  $reveal.replaceChildren(el("div", { class: "box" },
    disabled ? el("p", { class: "notice", style: "margin:0 0 14px", text: "‘시상식’ 단계에서 진행할 수 있어요. 발표 순서는 미리 정해 둘 수 있어요." }) : null,
    el("p", { class: "caption", style: "margin:0 0 10px", text: `상 기준 발표: 각 선생님의 대표 상끼리 묶어 ${plan.length}개의 상을 발표해요. 상마다 의미 → 상 이름 → 받는 분 순서로 ${REVEAL_SUBSTEPS}번 넘겨요.` }),
    none ? el("p", { class: "notice", style: "margin:0 0 10px", text: `상을 하나도 받지 못한 ${none}분은 ‘같은 자리에 있어 줬상’과 ‘우리 초등부라서 감사했상’에 나눠서 발표돼요.` }) : null,
    el("div", { class: "caption", text: "지금 대형 화면" }),
    el("div", { class: "now", text: desc(info) }),
    el("div", { class: "ctrl" },
      el("button", { class: "btn line", disabled: disabled || i <= -1, onclick: () => move(-1) }, "← 이전"),
      el("button", { class: "btn green", disabled: disabled || info.kind === "ending" }, nextInfo.kind === "ending" ? "다음 → 마무리" : `다음 → ${nextInfo.kind === "award" ? SUB[nextInfo.sub] : ""}`)),
    el("div", { class: "row", style: "margin-top:14px" },
      el("span", { class: "caption", text: "발표 순서" }),
      sortBtn("few", "받는 분 적은 상부터"), sortBtn("list", "상 목록 순서"), sortBtn("random", "무작위")),
    el("ol", { class: "order" }, plan.map((p, k) => el("li", { class: k === curK ? "cur" : k < curK ? "past" : "",
      text: `${AWARDS[p.award].name} (${p.recipients.map(nameOf).join(", ")})` })))));
  const nextBtn = $reveal.querySelector(".ctrl .btn.green");
  nextBtn.addEventListener("click", () => move(1));
}

function renderLinks() {
  const base = location.origin;
  const join = base + "/";
  const screen = base + "/screen.html";
  const qr = el("div", { style: "width:132px;height:132px;border:1px solid #000;padding:6px;flex:none" });
  try { const q = window.qrcode(0, "M"); q.addData(join); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch {}
  $links.replaceChildren(el("div", { class: "box row links", style: "gap:20px;align-items:flex-start;flex-wrap:nowrap" }, qr,
    el("div", { style: "min-width:0" },
      el("div", { class: "caption", text: "참가자 주소 (QR)" }), el("a", { href: join, target: "_blank", text: join }),
      el("div", { class: "caption", style: "margin-top:12px", text: "대형 화면 (빔프로젝터)" }), el("a", { href: screen, target: "_blank", text: screen }),
      el("div", { class: "caption", style: "margin-top:12px", text: "대형 화면을 노트북 키보드(← →)로 넘기려면" }),
      el("a", { href: `${screen}?pin=${encodeURIComponent(pin)}`, target: "_blank", text: "진행자용 대형 화면 열기" }),
      el("p", { class: "caption", style: "margin:6px 0 0", text: "진행자용 주소에는 PIN이 들어 있으니 공유하지 마세요." }))));
}

function renderStatus() {
  const { config, gifts } = S;
  const teachers = [...config.teachers].sort(byName);
  if (!teachers.length) { $status.replaceChildren(el("p", { class: "caption", text: "명단을 저장하면 현황이 보여요." })); return; }
  const givers = new Set(gifts.map((g) => g.g)).size;
  const zero = teachers.filter((t) => !gifts.some((g) => g.r === t.id));
  $status.replaceChildren(...[
    el("div", { class: "row", style: "gap:28px;margin-bottom:12px" },
      el("div", {}, el("div", { class: "caption", text: "보낸 상" }), el("div", { class: "now", text: String(gifts.length) })),
      el("div", {}, el("div", { class: "caption", text: "참여한 선생님" }), el("div", { class: "now", text: `${givers} / ${teachers.length}` })),
      el("div", {}, el("div", { class: "caption", text: "아직 못 받은 선생님" }), el("div", { class: "now" + (zero.length ? " warn" : ""), text: String(zero.length) }))),
    zero.length && config.phase !== "setup" ? el("p", { class: "notice", style: "margin:0 0 12px", text: `아직 상을 못 받은 분: ${zero.map((t) => t.name).join(", ")}` }) : null,
    el("table", {},
      el("thead", {}, el("tr", {}, el("th", { text: "이름" }), el("th", { text: "받은 상" }), el("th", { text: "완료" }), el("th", { text: "보낸 상" }), el("th", { text: "" }))),
      el("tbody", {}, teachers.map((t) => {
        const got = gifts.filter((g) => g.r === t.id).length;
        const sent = gifts.filter((g) => g.g === t.id);
        const ms = missionsFor(config, t.id);
        const mDone = ms.filter((r) => sent.some((g) => g.r === r)).length;
        return el("tr", {},
          el("td", {}, el("a", { href: `/award.html?t=${encodeURIComponent(t.id)}&pin=${encodeURIComponent(pin)}`, target: "_blank", style: "color:inherit", text: t.name })),
          el("td", { class: "num" + (got ? "" : " warn"), text: String(got) }),
          el("td", { class: "num" + (ms.length && mDone === ms.length ? " ok" : ""), text: `${mDone}/${ms.length}` }),
          el("td", { class: "num", text: String(sent.length) }),
          el("td", { style: "text-align:right" }, el("button", {
            class: "btn ghost sm", title: "다른 기기로 다시 들어가야 할 때",
            onclick: async () => { try { await admin("resetClaim", { id: t.id }); toast(`${t.name} 선생님 접속을 풀었어요.`); } catch (e) { toast(e.message); } },
          }, "접속 풀기")));
      }))),
    el("p", { class: "caption", style: "margin-top:8px", text: "이름을 누르면 그 선생님의 상장이 열려요." }),
  ].filter(Boolean));
}

function fmtTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function renderGifts() {
  const { config, gifts } = S;
  if (!config.teachers.length) { $gifts.replaceChildren(el("p", { class: "caption", text: "명단을 저장하면 보여요." })); return; }
  const recent = [...gifts].sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 8);
  const q = giftQuery.trim();
  const teachers = [...config.teachers].sort(byName).filter((t) => !q || t.name.includes(q));
  const search = el("input", { type: "search", placeholder: "이름 검색", value: giftQuery, class: "search", style: "margin:0 0 10px" });
  search.addEventListener("input", () => { giftQuery = search.value; const pos = search.selectionStart; renderGifts(); const n = $gifts.querySelector("input"); n.focus(); n.setSelectionRange(pos, pos); });

  $gifts.replaceChildren(
    el("div", { class: "box" },
      el("div", { class: "caption", style: "margin-bottom:8px", text: `최근 받은 상 · 5초마다 새로고침 · 전체 ${gifts.length}개` }),
      recent.length ? el("table", {}, el("tbody", {}, recent.map((g) => el("tr", {},
        el("td", { class: "num", style: "width:56px;color:var(--ink-muted)", text: fmtTime(g.ts) }),
        el("td", { style: "font-weight:600", text: `${nameOf(g.r)}` }),
        el("td", { style: "color:var(--green-700);font-weight:600", text: AWARDS[g.a]?.name || "" }),
        el("td", { class: "caption", text: g.g ? `← ${nameOf(g.g)}` : "" }))))) : el("p", { class: "caption", style: "margin:0", text: "아직 보낸 상이 없어요." })),
    el("div", { class: "box" },
      search,
      el("div", {}, teachers.map((t) => {
        const mine = gifts.filter((g) => g.r === t.id).sort((a, b) => (a.ts || 0) - (b.ts || 0));
        const rep = representativeAward(config, t.id, gifts);
        const d = el("details", { class: "gift-row" });
        if (openRows.has(t.id)) d.open = true;
        d.addEventListener("toggle", () => { if (d.open) openRows.add(t.id); else openRows.delete(t.id); });
        d.append(
          el("summary", {},
            el("span", { class: "g-name", text: t.name }),
            el("span", { class: "g-count" + (mine.length ? "" : " warn"), text: `${mine.length}개` }),
            el("span", { class: "g-rep", text: rep ? `대표 상 · ${AWARDS[rep.id].name}` : "아직 받은 상 없음" })),
          mine.length ? el("ul", { class: "g-list" }, mine.map((g) => el("li", {},
            el("div", {}, el("b", { text: AWARDS[g.a]?.name || "" }), el("span", { class: "caption", text: `  ${g.g ? nameOf(g.g) + " 선생님 · " : ""}${fmtTime(g.ts)}` })),
            g.m ? el("div", { class: "g-msg", text: `“${g.m}”` }) : null))) : null);
        return d;
      })),
      el("p", { class: "caption", style: "margin:10px 0 0", text: "이름을 누르면 받은 상과 칭찬 메시지를 볼 수 있어요. 보낸 사람 이름은 관리자 화면에서만 보여요." })),
  );
}

function renderRoster() {
  const ta = el("textarea", { class: "roster", placeholder: "한 줄에 한 분씩 이름을 적어 주세요.\n예)\n김은혜\n박소망\n이믿음" });
  ta.value = S.config.teachers.map((t) => t.name).join("\n");
  ta.addEventListener("input", () => { rosterDirty = true; });
  const count = () => ta.value.split("\n").map((s) => s.trim()).filter(Boolean).length;
  const save = async () => {
    const doSave = async () => {
      try {
        await admin("saveRoster", { names: ta.value });
        rosterDirty = false;
        toast(`${S.config.teachers.length}명을 저장했어요.`);
        await refresh();
      } catch (e) { toast(e.message); }
    };
    if (S.gifts.length) confirmSheet("명단을 바꿀까요?", "이미 보낸 상은 그대로 남지만, 인원이 바뀌면 미션 선생님 배정이 달라져요. 빠진 이름에게 간 상은 시상식에 나오지 않아요.", "저장", doSave);
    else doSave();
  };
  $roster.replaceChildren(el("div", { class: "box" },
    el("p", { class: "caption", style: "margin:0 0 10px", text: "시상에 참여하고 상을 받을 모든 선생님 이름 (같은 이름은 뒤에 구분자를 붙여 주세요. 예: 김은혜A)" }),
    ta,
    el("div", { class: "row", style: "justify-content:space-between;margin-top:10px" },
      el("span", { class: "caption", text: "저장하면 참가자 화면에 바로 반영돼요." }),
      el("button", { class: "btn", onclick: save }, "명단 저장"))));
  void count;
}

function renderOpts() {
  const c = S.config;
  const num = (key, label, desc) => {
    const i = el("input", { type: "number", min: "0", max: key === "missionCount" ? "5" : "10", value: String(c[key]) });
    i.addEventListener("change", async () => { try { await admin("setOptions", { [key]: i.value }); toast("저장했어요."); refresh(); } catch (e) { toast(e.message); } });
    return el("div", { class: "field" }, el("div", {}, el("div", { style: "font-weight:600", text: label }), el("div", { class: "caption", text: desc })), i);
  };
  const giver = el("input", { type: "checkbox", style: "width:22px;height:22px;accent-color:#1c6655" });
  giver.checked = c.showGiver;
  giver.addEventListener("change", async () => { try { await admin("setOptions", { showGiver: giver.checked }); toast("저장했어요."); } catch (e) { toast(e.message); } });
  $opts.replaceChildren(el("div", { class: "box", style: "padding-top:6px;padding-bottom:6px" },
    num("missionCount", "한 사람이 드릴 상 개수", "제비뽑기로 정해지는 인원. 모두가 이만큼씩 받아요."),
    el("div", { class: "field" }, el("div", {}, el("div", { style: "font-weight:600", text: "보낸 사람 이름 공개" }), el("div", { class: "caption", text: "시상식과 상장에 ‘OO 선생님이’로 표시" })), giver),
    el("div", { class: "field", style: "border-bottom:0" },
      el("div", {}, el("div", { style: "font-weight:600", text: "미션 다시 뽑기" }), el("div", { class: "caption", text: "시작 전에만 쓰세요. 이미 보낸 상은 유지돼요." })),
      el("button", { class: "btn ghost sm", onclick: () => confirmSheet("미션을 다시 뽑을까요?", "모든 선생님의 미션 배정이 바뀌어요.", "다시 뽑기", async () => { try { await admin("setOptions", { reshuffle: true }); toast("다시 뽑았어요."); refresh(); } catch (e) { toast(e.message); } }) }, "다시 뽑기"))));
}

function dangerZone() {
  return el("div", { class: "box" },
    el("p", { class: "caption", style: "margin:0 0 12px", text: "리허설 후 실제 행사 전에 쓰세요. 보낸 상과 접속 기록이 모두 지워지고 되돌릴 수 없어요. 명단과 설정은 남아요." }),
    el("button", {
      class: "btn ghost", style: "color:var(--error);border-color:var(--error)",
      onclick: () => confirmSheet("보낸 상을 모두 지울까요?", `지금까지 보낸 상 ${S.gifts.length}개가 모두 지워져요. 되돌릴 수 없어요.`, "모두 지우기", async () => {
        try { await admin("resetGifts"); toast("모두 지웠어요."); refresh(); } catch (e) { toast(e.message); }
      }, true),
    }, "보낸 상 전체 삭제"));
}

function renderAll() {
  renderPhase();
  renderReveal();
  renderStatus();
  if (document.activeElement !== $gifts.querySelector("input")) renderGifts();
  if (!$opts.contains(document.activeElement)) renderOpts();
  if (!rosterDirty && document.activeElement?.tagName !== "TEXTAREA") renderRoster();
}

async function refresh() {
  try {
    S = await api(`/api/state?pin=${encodeURIComponent(pin)}`);
    if (!S.admin) throw new Error("PIN");
    renderAll();
  } catch (e) {
    if (e.message === "PIN") { sessionStorage.removeItem(KEY); pin = ""; loginView(); }
  }
}

async function start() {
  S = await api(`/api/state?pin=${encodeURIComponent(pin)}`);
  if (!S.admin) { sessionStorage.removeItem(KEY); return loginView(); }
  layout();
  renderLinks();
  renderAll();
}

$logout.addEventListener("click", () => { sessionStorage.removeItem(KEY); pin = ""; loginView(); });
setInterval(() => { if (pin && S && !document.hidden && document.querySelector("#app .steps")) refresh(); }, 5000);

if (pin) start().catch(() => loginView()); else loginView();
