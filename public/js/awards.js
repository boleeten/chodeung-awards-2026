// 2026 초등부 교사 어워즈 – 참, 고마웠상
export const EVENT_TITLE = "2026 초등부 교사 어워즈";
export const EVENT_SUBTITLE = "참, 고마웠상";

export const CATEGORIES = [
  {
    id: "c1", label: "신앙과 헌신", en: "FAITH & DEVOTION",
    awards: [
      ["a01", "기도가 다 했상", "보이지 않는 곳에서 아이들과 교사들을 위해 기도한 선생님"],
      ["a02", "씨앗을 심었상", "당장 열매가 보이지 않아도 꾸준히 말씀을 심어준 선생님"],
      ["a03", "한결같았상", "변함없이 자신의 자리를 지켜준 선생님"],
      ["a04", "예수님 닮았상", "말보다 행동으로 사랑을 보여준 선생님"],
      ["a05", "소리 없이 빛났상", "드러나지 않는 곳에서 묵묵히 섬겨준 선생님"],
      ["a06", "하나님은 다 아시상", "아무도 몰랐던 수고와 헌신이 있는 선생님"],
    ],
  },
  {
    id: "c2", label: "아이들을 향한 사랑", en: "LOVE FOR KIDS",
    awards: [
      ["a07", "아이들 자석이상", "아이들이 자연스럽게 곁으로 모이는 선생님"],
      ["a08", "한 마리도 놓치지 않겠상", "결석한 아이, 소외된 아이까지 챙겨준 선생님"],
      ["a09", "귀가 두 배였상", "아이들의 이야기를 끝까지 들어준 선생님"],
      ["a10", "사랑이 무한충전이상", "아이들에게 아낌없이 사랑을 전해준 선생님"],
      ["a11", "마음을 훔쳤상", "아이들의 마음을 열어준 선생님"],
      ["a12", "든든한 나무였상", "아이들이 편안하게 기댈 수 있었던 선생님"],
    ],
  },
  {
    id: "c6", label: "처음이지만 고마웠상", en: "FIRST YEAR THANKS",
    awards: [
      ["a31", "먼저 웃어 줬상", "낯선 자리에서 따뜻한 미소로 맞아준 선생님"],
      ["a32", "보고 많이 배웠상", "섬기는 모습만으로 본이 되어준 선생님"],
      ["a33", "더 알고 싶어졌상", "내년에 더 가까워지고 싶은 선생님"],
      ["a34", "이름보다 마음이 먼저 왔상", "잘 몰라도 그 마음만큼은 느껴진 선생님"],
      ["a35", "우리 초등부라서 감사했상", "초등부 공동체의 한 사람으로 함께해준 선생님"],
      ["a36", "덕분에 든든했상", "곁에 계신 것만으로 신입에게 힘이 된 선생님"],
      ["a37", "같은 자리에 있어 줬상", "한 해 동안 초등부 자리를 함께 지켜준 선생님"],
    ],
  },
  {
    id: "c3", label: "교사 공동체와 팀워크", en: "TEAMWORK",
    awards: [
      ["a13", "없었으면 어쩔 뻔했상", "필요한 순간마다 빈자리를 채워준 선생님"],
      ["a14", "쌤 덕분에 살았상", "어려운 순간마다 도움의 손길을 내밀어준 선생님"],
      ["a15", "인간 비타민이상", "교사 공동체에 웃음과 활력을 더해준 선생님"],
      ["a16", "우리가 남이 아니상", "동료 교사들을 가족처럼 챙겨준 선생님"],
      ["a17", "마음까지 챙겼상", "일뿐 아니라 동료의 마음까지 살펴준 선생님"],
      ["a18", "충전기 같은 쌤이상", "지친 동료들에게 힘과 위로를 준 선생님"],
    ],
  },
  {
    id: "c4", label: "재미와 센스", en: "FUN & SENSE",
    awards: [
      ["a19", "일단 제가 하겠상", "필요한 일이 생기면 먼저 나서준 선생님"],
      ["a20", "이걸 또 해내셨상", "어려운 일도 척척 해결해 준 선생님"],
      ["a21", "초등부 레이더상", "필요한 일과 상황을 누구보다 빠르게 알아챈 선생님"],
      ["a22", "가방에 다 있상", "필요한 물건을 언제나 준비하고 있는 선생님"],
      ["a23", "열정이 식을 줄 모르상", "매 순간 열정적인 모습으로 함께해 준 선생님"],
      ["a24", "웃다가 은혜받았상", "유쾌함과 따뜻함으로 즐거움을 준 선생님"],
    ],
  },
  {
    id: "c5", label: "감동과 격려", en: "THANKS & CHEERS",
    awards: [
      ["a25", "존재 자체가 선물이상", "함께 있다는 것만으로도 힘이 된 선생님"],
      ["a26", "포기하지 않았상", "힘든 순간에도 끝까지 함께해 준 선생님"],
      ["a27", "말하지 않아도 고마웠상", "평소에 감사하다는 말을 전하고 싶었던 선생님"],
      ["a28", "내년에도 함께하겠상", "앞으로도 함께 동역하고 싶은 선생님"],
      ["a29", "당신이라서 좋았상", "그 사람만의 모습과 섬김이 참 좋았던 선생님"],
      ["a30", "이미 충분히 귀하상", "성과나 역할을 넘어 존재 자체를 축복하고 싶은 선생님"],
    ],
  },
];

export const AWARDS = {};
for (const c of CATEGORIES) {
  for (const [id, name, desc] of c.awards) AWARDS[id] = { id, name, desc, cat: c.id, catLabel: c.label };
}

export const MESSAGE_MAX = 80;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 마니또 배정: 섞인 순서에서 내 뒤 k명이 내 미션. 모든 선생님이 정확히 k번 미션으로 받는다.
export function missionsFor(config, giverId) {
  const ids = (config.teachers || []).map((t) => t.id).sort();
  const n = ids.length;
  const k = Math.max(0, Math.min(config.missionCount ?? 2, n - 1));
  if (!k || !ids.includes(giverId)) return [];
  const rand = mulberry32(config.seed || 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const pos = ids.indexOf(giverId);
  const out = [];
  for (let s = 1; s <= k; s++) out.push(ids[(pos + s) % n]);
  return out;
}

// 대표 상: 가장 많이 받은 상. 횟수가 같으면 무작위로 하나.
// 무작위는 (설정 seed + 선생님 id)로 고정되어, 대형 화면·상장 어디서 봐도 같은 상이 나온다.
export function representativeAward(config, teacherId, gifts) {
  const counts = new Map();
  for (const g of gifts) if (g.r === teacherId && AWARDS[g.a]) counts.set(g.a, (counts.get(g.a) || 0) + 1);
  if (!counts.size) return null;
  const max = Math.max(...counts.values());
  const tied = [...counts.keys()].filter((a) => counts.get(a) === max).sort();
  let h = (config.seed || 1) >>> 0;
  for (const ch of String(teacherId)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  const pick = tied[mulberry32(h)() * tied.length | 0];
  return { id: pick, count: max, total: [...counts.values()].reduce((a, b) => a + b, 0) };
}

// 아무 상도 받지 못한 선생님을 나눠 넣을 상 (번갈아 배정)
export const FALLBACK_AWARDS = ["a37", "a35"]; // 같은 자리에 있어 줬상, 우리 초등부라서 감사했상

function seeded(config, key) {
  let h = (config.seed || 1) >>> 0;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  return mulberry32(h);
}

// 시상식 발표 계획: 대표 상 기준으로 묶어서 상마다 한 번씩 발표한다.
// 반환: [{ award, recipients: [teacherId...], featured: gift|null }]
export function buildRevealPlan(config, gifts) {
  const teachers = config.teachers || [];
  const nameOf = (id) => (teachers.find((t) => t.id === id) || {}).name || "";
  const groups = new Map();
  const add = (a, id) => { if (!groups.has(a)) groups.set(a, []); groups.get(a).push(id); };
  const none = [];
  for (const t of [...teachers].sort((x, y) => x.name.localeCompare(y.name, "ko"))) {
    const rep = representativeAward(config, t.id, gifts);
    if (rep) add(rep.id, t.id); else none.push(t.id);
  }
  none.forEach((id, i) => add(FALLBACK_AWARDS[i % FALLBACK_AWARDS.length], id));

  const order = Object.keys(AWARDS);
  let plan = [...groups.entries()].map(([award, recipients]) => {
    recipients.sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ko"));
    const mine = gifts.filter((g) => g.m && recipients.includes(g.r));
    const pool = mine.filter((g) => g.a === award).length ? mine.filter((g) => g.a === award) : mine;
    const featured = pool.length ? [...pool].sort((x, y) => (x.ts || 0) - (y.ts || 0))[Math.floor(seeded(config, "msg" + award)() * pool.length)] : null;
    return { award, recipients, featured };
  });
  const sort = config.revealSort || "few";
  if (sort === "list") plan.sort((x, y) => order.indexOf(x.award) - order.indexOf(y.award));
  else if (sort === "random") {
    const r = seeded(config, "order");
    plan.sort((x, y) => order.indexOf(x.award) - order.indexOf(y.award));
    for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]]; }
  } else plan.sort((x, y) => x.recipients.length - y.recipients.length || order.indexOf(x.award) - order.indexOf(y.award));
  return plan;
}

// 발표 단계: 상마다 3단계 (0: 의미, 1: 상 이름, 2: 받는 분)
export const REVEAL_SUBSTEPS = 3;
export function revealStepInfo(plan, index) {
  const total = plan.length * REVEAL_SUBSTEPS;
  if (index < 0) return { kind: "intro", total };
  if (index >= total) return { kind: "ending", total };
  return { kind: "award", k: Math.floor(index / REVEAL_SUBSTEPS), sub: index % REVEAL_SUBSTEPS, total };
}
