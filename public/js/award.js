import { AWARDS, EVENT_SUBTITLE, representativeAward } from "./awards.js";
import { api, el, toast, LEAF_SVG } from "./api.js";

const qs = new URLSearchParams(location.search);
const tid = qs.get("t") || "";
const pin = qs.get("pin") || "";
const $app = document.getElementById("app");

function center(title, desc) {
  const n = el("div", { class: "center", style: "min-height:70vh" },
    el("div", { class: "leaf" }), el("h2", { class: "title-l", text: title }),
    el("p", { class: "muted", style: "margin:10px 0 0", text: desc }),
    el("a", { class: "btn line", style: "margin-top:24px", href: "/" }, "처음으로"));
  n.querySelector(".leaf").innerHTML = LEAF_SVG;
  return n;
}

async function main() {
  let S;
  try {
    S = await api(`/api/state${pin ? `?pin=${encodeURIComponent(pin)}` : ""}`);
  } catch (e) {
    $app.replaceChildren(center("불러오지 못했어요", e.message));
    return;
  }
  const { config, gifts } = S;
  const t = config.teachers.find((x) => x.id === tid);
  if (!t) { $app.replaceChildren(center("상장을 찾을 수 없어요", "주소를 다시 확인해 주세요.")); return; }
  if (!S.admin && config.phase !== "finished" && config.phase !== "reveal") {
    $app.replaceChildren(center("아직 열리지 않았어요", "시상식이 끝나면 상장을 볼 수 있어요."));
    return;
  }
  const nameOf = (id) => (config.teachers.find((x) => x.id === id) || {}).name || "";
  const mine = gifts.filter((g) => g.r === tid);
  const counts = new Map();
  for (const g of mine) counts.set(g.a, (counts.get(g.a) || 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);

  const rep = representativeAward(config, tid, gifts);
  const cert = el("div", { class: "cert", id: "cert" },
    el("div", { class: "eb", text: "2026 TEACHER AWARDS" }),
    el("div", { class: "title", text: EVENT_SUBTITLE }),
    el("div", { class: "nm", text: `${t.name} 선생님` }),
    rep ? el("div", { class: "rep" }, el("div", { class: "rep-l", text: "대표 상" }), el("div", { class: "rep-n", text: AWARDS[rep.id].name })) : null,
    mine.some((g) => g.m) ? el("div", { class: "msgs" },
      mine.filter((g) => g.m).map((g) => el("div", { class: "m" },
        el("div", { text: `“${g.m}”` }),
        el("div", { class: "by", text: `${AWARDS[g.a]?.name || ""}${g.g ? ` · ${nameOf(g.g)} 선생님` : ""}` })))) : null,
    el("div", { class: "foot" }, el("div", { class: "d", text: "2026년 12월" }), el("div", { class: "o", text: "초등부 교사 일동" })),
  );
  const fit = () => { cert.style.setProperty("--u", `${cert.clientWidth / 100}px`); };
  addEventListener("resize", fit);

  const save = async () => {
    if (!window.html2canvas) return toast("이미지 저장을 지원하지 않는 브라우저예요. 화면을 캡처해 주세요.");
    try {
      // 상장에 쓰인 글자가 담긴 글꼴 조각을 모두 불러온 뒤에 저장
      if (document.fonts?.load) {
        const txt = cert.textContent;
        await Promise.all([document.fonts.load('700 40px "Gowun Batang"', txt), document.fonts.load('400 40px "Gowun Batang"', txt), document.fonts.load('700 40px "Cinzel"', "2026 TEACHER AWARDS")]).catch(() => {});
        await document.fonts.ready;
      }
      const canvas = await window.html2canvas(cert, { scale: Math.max(2, 1080 / cert.clientWidth), backgroundColor: "#000000", useCORS: true });
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      const file = new File([blob], `${t.name}_참고마웠상.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "참, 고마웠상" }).catch(() => {});
      } else {
        const a = el("a", { href: URL.createObjectURL(blob), download: file.name });
        document.body.append(a); a.click(); a.remove();
      }
    } catch { toast("저장하지 못했어요. 화면을 캡처해 주세요."); }
  };

  $app.replaceChildren(cert,
    el("div", { class: "acts" },
      el("button", { class: "btn gold", onclick: save }, "이미지로 저장"),
      el("a", { class: "btn ghost-d", href: "/" }, "처음으로")));
  fit();
}

main();
