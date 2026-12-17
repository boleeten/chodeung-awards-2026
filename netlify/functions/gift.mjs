import { store, readConfig, readGiftsOf, AWARDS, missionsFor, cleanMessage, json } from "../lib/store.mjs";

// POST   /api/gift {g, r, a, m}   상 보내기 (같은 선생님에게 다시 보내면 수정)
// DELETE /api/gift {g, r}         보낸 상 취소
export default async (req) => {
  if (req.method !== "POST" && req.method !== "DELETE") return json({ error: "method" }, 405);
  const s = store();
  const body = await req.json().catch(() => ({}));
  const g = String(body.g || ""), r = String(body.r || "");
  const cfg = await readConfig(s);
  if (cfg.phase !== "open") return json({ error: "지금은 시상 시간이 아니에요." }, 409);
  const ids = new Set(cfg.teachers.map((t) => t.id));
  if (!ids.has(g) || !ids.has(r)) return json({ error: "명단에 없는 선생님이에요." }, 400);
  if (g === r) return json({ error: "나에게는 상을 줄 수 없어요." }, 400);

  for (let attempt = 0; attempt < 4; attempt++) {
    const { list, etag } = await readGiftsOf(g, s);
    let next = list.filter((x) => x.r !== r);

    if (req.method === "POST") {
      const a = String(body.a || "");
      if (!AWARDS[a]) return json({ error: "상을 골라 주세요." }, 400);
      const m = cleanMessage(body.m);
      if (!m) return json({ error: "칭찬 한 줄을 써 주세요." }, 400);
      const missions = missionsFor(cfg, g);
      const isMission = missions.includes(r);
      if (!isMission) return json({ error: "제비뽑기로 정해진 선생님께만 상을 드릴 수 있어요." }, 400);
      const prev = list.find((x) => x.r === r);
      next.push({ g, r, a, m, mission: isMission, ts: prev ? prev.ts : Date.now(), edited: prev ? Date.now() : undefined });
    }

    const opts = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
    const res = await s.setJSON(`gifts/${g}`, next, opts);
    if (res.modified !== false) return json({ ok: true, gifts: next });
  }
  return json({ error: "잠시 후 다시 시도해 주세요." }, 503);
};

export const config = { path: "/api/gift" };
