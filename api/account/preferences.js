import { db } from "hatchable";

export const access = "user";
export const methods = ["GET", "PUT"];

export default async function (req, res) {
  const userId = req.user.id;
  if (req.method === "GET") {
    const result = await db.query("SELECT preferred_observation,units,timezone_override,created_at,updated_at FROM user_preferences WHERE user_id=$1", [userId]);
    return res.json({ preferences: result.rows[0] || { preferred_observation: "sunset", units: "metric", timezone_override: null } });
  }
  const body = req.body || {};
  const observation = ["sunrise","sunset","twilight","moonlit_cloudscape","lunar_halo"].includes(body.preferred_observation) ? body.preferred_observation : "sunset";
  const units = body.units === "imperial" ? "imperial" : "metric";
  const timezone = body.timezone_override == null || body.timezone_override === "" ? null : String(body.timezone_override).slice(0,80);
  await db.query(
    "INSERT INTO user_preferences (user_id,preferred_observation,units,timezone_override,updated_at) VALUES ($1,$2,$3,$4,now()) ON CONFLICT (user_id) DO UPDATE SET preferred_observation=EXCLUDED.preferred_observation,units=EXCLUDED.units,timezone_override=EXCLUDED.timezone_override,updated_at=now()",
    [userId,observation,units,timezone]
  );
  return res.json({ ok: true });
}