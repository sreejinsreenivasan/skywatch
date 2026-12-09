import { db, storage } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  if (req.headers["x-hatchable-trigger"] !== "user-deleting") {
    return res.status(403).json({ error: "Platform-invoked only." });
  }
  const user = req.body?.user;
  if (!user?.id) return res.status(400).json({ error: "Missing platform user identity." });
  const photos = await db.query("SELECT storage_key FROM user_location_photos WHERE user_id=$1", [user.id]);
  for (const photo of photos.rows) {
    try { await storage.del(photo.storage_key); }
    catch (error) { console.error("Could not delete user photo object", error?.message || String(error)); throw error; }
  }
  await db.transaction([
    { sql: "DELETE FROM user_location_photos WHERE user_id=$1", params: [user.id] },
    { sql: "DELETE FROM user_observations WHERE user_id=$1", params: [user.id] },
    { sql: "DELETE FROM user_saved_locations WHERE user_id=$1", params: [user.id] },
    { sql: "DELETE FROM user_preferences WHERE user_id=$1", params: [user.id] }
  ]);
  return res.json({ ok: true, deleted_photos: photos.rows.length });
}