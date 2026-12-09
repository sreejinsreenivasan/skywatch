import { db, storage, auth } from "hatchable";
import crypto from "node:crypto";

export const access = "public";
export const methods = ["GET", "POST", "DELETE"];

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = {
  "image/jpeg": { ext: "jpg", magic: b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", magic: b => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/webp": { ext: "webp", magic: b => b.length > 12 && String.fromCharCode(...b.slice(0,4)) === "RIFF" && String.fromCharCode(...b.slice(8,12)) === "WEBP" }
};

export default async function (req, res) {
  const user = (await auth.getUser(req)) || req.user || null;
  if (req.method === "GET") {
    const locationId = String(req.query?.location || "").trim();
    const limit = Math.min(100, Math.max(1, Number(req.query?.limit) || 60));
    const legacy = locationId
      ? await db.query("SELECT id,location_id,storage_key,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction,created_at,'legacy' AS visibility FROM sky_location_photos WHERE location_id=$1 ORDER BY created_at DESC LIMIT $2", [locationId,limit])
      : await db.query("SELECT id,location_id,storage_key,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction,created_at,'legacy' AS visibility FROM sky_location_photos ORDER BY created_at DESC LIMIT $1", [limit]);
    const personal = !user
      ? { rows: [] }
      : locationId
        ? await db.query("SELECT id,location_id,storage_key,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction,created_at,'personal' AS visibility FROM user_location_photos WHERE user_id=$1 AND location_id=$2 ORDER BY created_at DESC LIMIT $3", [user.id,locationId,limit])
        : await db.query("SELECT id,location_id,storage_key,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction,created_at,'personal' AS visibility FROM user_location_photos WHERE user_id=$1 ORDER BY created_at DESC LIMIT $2", [user.id,limit]);
    const rows=[...legacy.rows,...personal.rows].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,limit);
    const photos = await Promise.all(rows.map(async row => ({ ...row, url: await storage.url(row.storage_key) })));
    return res.json({ photos, signedIn: !!user });
  }

  if (!user) { await auth.requireUser(req, res); return; }

  if (req.method === "POST") {
    const file = (req.files || []).find(item => item.field === "file");
    if (!file?.buffer) return res.status(400).json({ error: "Choose a photograph to upload." });
    if (file.buffer.length > MAX_BYTES) return res.status(413).json({ error: "Photo is too large after optimization. Maximum size is 8 MB." });
    const type = TYPES[file.contentType];
    if (!type || !type.magic(file.buffer)) return res.status(415).json({ error: "Only valid JPEG, PNG or WebP photographs are supported." });
    const body = req.body || {};
    const locationId = String(body.location_id || "").trim();
    if (!locationId) return res.status(400).json({ error: "A saved viewpoint is required." });
    const exists = await db.query("SELECT id FROM sky_locations WHERE id=$1 AND is_archived=false", [locationId]);
    if (!exists.rows.length) return res.status(404).json({ error: "Saved viewpoint not found." });
    const key = "skywatch/personal/" + user.id + "/" + locationId + "/" + crypto.randomUUID() + "." + type.ext;
    let uploaded = false;
    try {
      const url = await storage.put(key,file.buffer,file.contentType,{metadata:{"location-id":locationId,"uploaded-by":"skywatch-user"}});
      uploaded = true;
      const captured = String(body.captured_at || "").trim();
      const capturedAt = captured && !Number.isNaN(Date.parse(captured)) ? new Date(captured).toISOString() : null;
      const latitude = body.latitude === "" || body.latitude == null ? null : Number(body.latitude);
      const longitude = body.longitude === "" || body.longitude == null ? null : Number(body.longitude);
      const inserted = await db.query(
        "INSERT INTO user_location_photos (location_id,storage_key,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id,location_id,content_type,bytes,filename,caption,captured_at,latitude,longitude,camera,viewing_direction,created_at",
        [locationId,key,file.contentType,file.buffer.length,String(file.filename || "Photograph").slice(0,180),String(body.caption || "").slice(0,240),capturedAt,Number.isFinite(latitude)?latitude:null,Number.isFinite(longitude)?longitude:null,String(body.camera || "").slice(0,120),String(body.viewing_direction || "unknown").slice(0,16)]
      );
      return res.status(201).json({ photo: { ...inserted.rows[0], url } });
    } catch (error) {
      if (uploaded) { try { await storage.del(key); } catch (_) {} }
      console.error("Personal photo upload failed",error?.message||String(error));
      return res.status(500).json({ error: "The photograph could not be saved. Please try again." });
    }
  }

  if (req.method === "DELETE") {
    const id = Number(req.body?.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Valid photo id is required." });
    const found = await db.query("SELECT storage_key FROM user_location_photos WHERE id=$1 AND user_id=$2", [id,user.id]);
    if (!found.rows.length) return res.status(404).json({ error: "Photograph not found." });
    await storage.del(found.rows[0].storage_key);
    await db.query("DELETE FROM user_location_photos WHERE id=$1 AND user_id=$2", [id,user.id]);
    return res.json({ deleted: true, id });
  }
}