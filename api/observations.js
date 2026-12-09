import { db, auth } from "hatchable";

export const access = "public";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const user = (await auth.getUser(req)) || req.user || null;
  if (req.method === "GET") {
    const location = req.query.location ? String(req.query.location).toLowerCase() : null;
    if (location) {
      const exists = await db.query("SELECT id FROM sky_locations WHERE id=$1", [location]);
      if (!exists.rows.length) return res.status(400).json({ error: "Unknown saved location." });
    }
    const legacy = location
      ? await db.query("SELECT id,location,phenomenon,rating,notes,observed_at,'legacy' AS visibility FROM sky_observations WHERE location=$1 ORDER BY observed_at DESC LIMIT 30", [location])
      : await db.query("SELECT id,location,phenomenon,rating,notes,observed_at,'legacy' AS visibility FROM sky_observations ORDER BY observed_at DESC LIMIT 30");
    const personal = !user
      ? { rows: [] }
      : location
        ? await db.query("SELECT id,location,phenomenon,rating,notes,observed_at,'personal' AS visibility FROM user_observations WHERE user_id=$1 AND location=$2 ORDER BY observed_at DESC LIMIT 30", [user.id,location])
        : await db.query("SELECT id,location,phenomenon,rating,notes,observed_at,'personal' AS visibility FROM user_observations WHERE user_id=$1 ORDER BY observed_at DESC LIMIT 30", [user.id]);
    const observations = [...legacy.rows,...personal.rows].sort((a,b)=>new Date(b.observed_at)-new Date(a.observed_at)).slice(0,30);
    return res.json({ observations, signedIn: !!user });
  }
  if (!user) { await auth.requireUser(req, res); return; }
  const body = req.body || {};
  const location = String(body.location || "").toLowerCase();
  const phenomenon = String(body.phenomenon || "");
  const rating = Number(body.rating);
  const notes = String(body.notes || "").trim().slice(0,1200);
  const exists = await db.query("SELECT id FROM sky_locations WHERE id=$1 AND is_archived=false", [location]);
  if (!exists.rows.length) return res.status(400).json({ error: "Choose an active saved location." });
  if (!["sunrise_sunset","twilight","lunar_halo","moonlit_cloudscape"].includes(phenomenon)) return res.status(400).json({ error: "Choose a supported Skywatch phenomenon." });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Rating must be from 1 to 5." });
  const inserted = await db.query(
    "INSERT INTO user_observations (user_id,location,phenomenon,rating,notes) VALUES ($1,$2,$3,$4,$5) RETURNING id,location,phenomenon,rating,notes,observed_at",
    [user.id,location,phenomenon,rating,notes]
  );
  return res.status(201).json({ observation: inserted.rows[0] });
}