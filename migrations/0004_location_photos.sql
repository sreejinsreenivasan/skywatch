CREATE TABLE IF NOT EXISTS sky_location_photos (
  id BIGSERIAL PRIMARY KEY,
  location_id TEXT NOT NULL REFERENCES sky_locations(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  filename TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  captured_at TIMESTAMPTZ,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  camera TEXT NOT NULL DEFAULT '',
  viewing_direction TEXT NOT NULL DEFAULT 'unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sky_location_photos_location_created_idx
  ON sky_location_photos(location_id, created_at DESC);