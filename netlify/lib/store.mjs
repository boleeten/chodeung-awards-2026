import { getStore } from "@netlify/blobs";
import { AWARDS, MESSAGE_MAX, missionsFor } from "../../public/js/awards.js";

export { AWARDS, MESSAGE_MAX, missionsFor };

export const PHASES = ["setup", "open", "closed", "reveal", "finished"];

export function store() {
  return getStore({ name: "awards-2026", consistency: "strong" });
}

export const DEFAULT_CONFIG = {
  teachers: [],
  phase: "setup",
  missionCount: 2,
  freeCount: 3,
  showGiver: true,
  seed: 20261225,
  revealOrder: [],
  revealIndex: -1,
  revealSort: "few",
  updatedAt: 0,
};

export async function readConfig(s = store()) {
  const c = await s.get("config", { type: "json" });
  return { ...DEFAULT_CONFIG, ...(c || {}) };
}

export async function writeConfig(cfg, s = store()) {
  cfg.updatedAt = Date.now();
  await s.setJSON("config", cfg);
  return cfg;
}

export function publicConfig(c) {
  return {
    teachers: c.teachers,
    phase: c.phase,
    missionCount: c.missionCount,
    freeCount: c.freeCount,
    showGiver: c.showGiver,
    seed: c.seed,
    revealOrder: c.revealOrder,
    revealIndex: c.revealIndex,
    revealSort: c.revealSort,
    updatedAt: c.updatedAt,
  };
}

export async function readGiftsOf(giverId, s = store()) {
  const r = await s.getWithMetadata(`gifts/${giverId}`, { type: "json" });
  return { list: (r && Array.isArray(r.data)) ? r.data : [], etag: r ? r.etag : null };
}

export async function readAllGifts(s = store()) {
  const { blobs } = await s.list({ prefix: "gifts/" });
  const arrays = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })));
  return arrays.flatMap((a) => (Array.isArray(a) ? a : []));
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

export function cleanMessage(m) {
  return String(m || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MESSAGE_MAX);
}

export function checkPin(pin) {
  const want = process.env.ADMIN_PIN;
  return Boolean(want) && String(pin || "") === want;
}
