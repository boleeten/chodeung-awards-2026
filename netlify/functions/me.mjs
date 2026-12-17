import { store, readConfig, readGiftsOf, json } from "../lib/store.mjs";

// GET  /api/me?g=<teacherId>            -> 내가 보낸 상
// POST /api/me {g, token, force}         -> 이름 선점(같은 이름 중복 접속 경고용)
export default async (req) => {
  const s = store();
  if (req.method === "GET") {
    const g = new URL(req.url).searchParams.get("g") || "";
    const cfg = await readConfig(s);
    if (!cfg.teachers.some((t) => t.id === g)) return json({ error: "명단에 없는 이름이에요." }, 404);
    const { list } = await readGiftsOf(g, s);
    return json({ gifts: list });
  }
  if (req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const g = String(body.g || ""), token = String(body.token || "").slice(0, 64);
    const cfg = await readConfig(s);
    if (!cfg.teachers.some((t) => t.id === g)) return json({ error: "명단에 없는 이름이에요." }, 404);
    if (!token) return json({ error: "잘못된 요청이에요." }, 400);
    const key = `claims/${g}`;
    const cur = await s.get(key);
    if (cur && cur !== token && !body.force) return json({ conflict: true });
    await s.set(key, token);
    return json({ ok: true });
  }
  return json({ error: "method" }, 405);
};

export const config = { path: "/api/me" };
