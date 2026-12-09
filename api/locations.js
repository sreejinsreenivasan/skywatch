import { db, auth } from "hatchable";

export const access = "public";
export const methods = ["GET"];

export default async function (req, res) {
  await auth.getUser(req); // The catalogue is public; account state never changes its contents.
  if (req.method !== "GET") return res.status(405).json({ error: "The shared location catalogue is read-only for visitors." });
  const result = await db.query(
    "SELECT id,name,subtitle,latitude,longitude,elevation_m,timezone,is_primary,is_favourite,is_archived,observation_notes,coordinates_verified,created_at,updated_at FROM sky_locations WHERE is_archived=false ORDER BY is_primary DESC,is_favourite DESC,name ASC"
  );
  return res.json({ locations: result.rows });
}