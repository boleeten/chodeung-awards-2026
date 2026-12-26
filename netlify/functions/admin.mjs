import { store, readConfig, writeConfig, checkPin, PHASES, json } from "../lib/store.mjs";

function newId(existing) {
  let id;
  do { id = "t" + Math.random().toString(36).slice(2, 8); } while (existing.has(id));
  return id;
}

// POST /api/admin {pin, action, ...}
export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await req.json().catch(() => ({}));
  if (!checkPin(body.pin)) return json({ error: "관리자 PIN이 맞지 않아요." }, 401);
  const s = store();
  const cfg = await readConfig(s);

  switch (body.action) {
    case "check":
      return json({ ok: true });

    case "saveRoster": {
      const names = String(body.names || "").split(/\n/).map((x) => x.trim()).filter(Boolean).slice(0, 200);
      const uniq = [...new Set(names)];
      const byName = new Map(cfg.teachers.map((t) => [t.name, t.id]));
      const used = new Set();
      const teachers = uniq.map((name) => {
        const id = byName.get(name) || newId(new Set([...byName.values(), ...used]));
        used.add(id);
        return { id, name: name.slice(0, 20) };
      });
      cfg.teachers = teachers;
      const keep = cfg.revealOrder.filter((id) => used.has(id));
      const add = teachers.filter((t) => !keep.includes(t.id)).map((t) => t.id);
      cfg.revealOrder = [...keep, ...add];
      break;
    }

    case "setOptions": {
      if (body.missionCount !== undefined) cfg.missionCount = Math.max(0, Math.min(5, parseInt(body.missionCount, 10) || 0));
      if (body.freeCount !== undefined) cfg.freeCount = Math.max(0, Math.min(10, parseInt(body.freeCount, 10) || 0));
      if (body.showGiver !== undefined) cfg.showGiver = Boolean(body.showGiver);
      if (body.reshuffle) cfg.seed = Math.floor(Math.random() * 2 ** 31);
      if (["few", "list", "random"].includes(body.revealSort)) cfg.revealSort = body.revealSort;
      break;
    }

    case "setPhase": {
      if (!PHASES.includes(body.phase)) return json({ error: "phase" }, 400);
      cfg.phase = body.phase;
      if (body.phase === "reveal") cfg.revealIndex = -1;
      break;
    }

    case "setReveal": {
      // 상마다 3단계 × 최대 상 개수까지 (화면에서 실제 단계 수로 다시 맞춘다)
      cfg.revealIndex = Math.max(-1, Math.min(999, parseInt(body.index, 10) || 0));
      break;
    }

    case "setRevealOrder": {
      const ids = new Set(cfg.teachers.map((t) => t.id));
      const order = (body.order || []).filter((id) => ids.has(id));
      if (order.length !== ids.size) return json({ error: "순서에 빠진 선생님이 있어요." }, 400);
      cfg.revealOrder = order;
      break;
    }

    case "resetClaim":
      await s.delete(`claims/${String(body.id || "")}`);
      return json({ ok: true });

    case "resetGifts": {
      const { blobs } = await s.list({ prefix: "gifts/" });
      const { blobs: claims } = await s.list({ prefix: "claims/" });
      await Promise.all([...blobs, ...claims].map((b) => s.delete(b.key)));
      cfg.revealIndex = -1;
      break;
    }

    default:
      return json({ error: "action" }, 400);
  }

  await writeConfig(cfg, s);
  return json({ ok: true, config: cfg });
};

export const config = { path: "/api/admin" };
