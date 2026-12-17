import { store, readConfig, publicConfig, readAllGifts, checkPin, json } from "../lib/store.mjs";

// GET /api/state[?pin=] -> 설정 + 모든 시상. 칭찬 문구는 시상식 이후(또는 관리자)만 공개
export default async (req) => {
  const s = store();
  const pin = new URL(req.url).searchParams.get("pin");
  const [cfg, gifts] = await Promise.all([readConfig(s), readAllGifts(s)]);
  const admin = checkPin(pin);
  const revealMessages = admin || cfg.phase === "reveal" || cfg.phase === "finished";
  const out = gifts.map((x) => ({
    g: cfg.showGiver || admin ? x.g : undefined,
    r: x.r, a: x.a, ts: x.ts, mission: x.mission,
    m: revealMessages ? x.m : undefined,
  }));
  return json({ config: publicConfig(cfg), gifts: out, admin });
};

export const config = { path: "/api/state" };
