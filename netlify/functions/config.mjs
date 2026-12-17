import { readConfig, publicConfig, json } from "../lib/store.mjs";

export default async () => {
  const c = await readConfig();
  return json(publicConfig(c), 200, {
    "cache-control": "public, max-age=0, must-revalidate",
    "netlify-cdn-cache-control": "public, s-maxage=3, stale-while-revalidate=5",
  });
};

export const config = { path: "/api/config" };
