import { db } from "hatchable";

export const access = "user";
export const methods = ["GET", "POST", "PUT", "DELETE"];

export default async function (req, res) {
  const userId = req.user.id;

  if (req.method === "GET") {
    const result = await db.query(
      "SELECT l.id,l.name,l.subtitle,l.latitude,l.longitude,l.elevation_m,l.timezone,l.is_archived,l.coordinates_verified,b.is_primary,b.created_at AS saved_at FROM user_saved_locations b JOIN sky_locations l ON l.id=b.location_id WHERE b.user_id=$1 AND l.is_archived=false ORDER BY b.is_primary DESC,b.created_at DESC", [userId]
    );
    return res.json({ bookmarks: result.rows });
  }

  const body = req.body || {};
  const locationId = String(body.location_id || body.id || "").trim();
  if (req.method === "POST") {
    if (!locationId) return res.status(400).json({ error: "Choose a location to save." });
    const exists = await db.query("SELECT id FROM sky_locations WHERE id=$1 AND is_archived=false", [locationId]);
    if (!exists.rows.length) return res.status(404).json({ error: "Location not found." });
    await db.query("INSERT INTO user_saved_locations (user_id,location_id) VALUES ($1,$2) ON CONFLICT (user_id,location_id) DO NOTHING", [userId, locationId]);
    return res.status(201).json({ ok: true, location_id: locationId });
  }

  if (req.method === "DELETE") {
    if (!locationId) return res.status(400).json({ error: "Location id is required." });
    await db.query("DELETE FROM user_saved_locations WHERE user_id=$1 AND location_id=$2", [userId, locationId]);
    return res.json({ ok: true, location_id: locationId });
  }

  if (req.method === "PUT") {
    if (!locationId) return res.status(400).json({ error: "Location id is required." });
    const exists = await db.query("SELECT id FROM user_saved_locations WHERE user_id=$1 AND location_id=$2", [userId, locationId]);
    if (!exists.rows.length) return res.status(404).json({ error: "Save this location before making it primary." });
    await db.transaction([
      { sql: "UPDATE user_saved_locations SET is_primary=false WHERE user_id=$1 AND is_primary=true", params: [userId] },
      { sql: "UPDATE user_saved_locations SET is_primary=true WHERE user_id=$1 AND location_id=$2", params: [userId, locationId] }
    ]);
    return res.json({ ok: true, location_id: locationId, is_primary: true });
  }
}