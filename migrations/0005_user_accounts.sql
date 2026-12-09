-- Personal account data. Existing shared locations, forecasts, observations and photos are untouched.
CREATE TABLE user_saved_locations (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  location_id TEXT NOT NULL REFERENCES sky_locations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, location_id)
);
CREATE INDEX user_saved_locations_user_idx ON user_saved_locations(user_id);
CREATE UNIQUE INDEX user_saved_locations_one_primary
  ON user_saved_locations(user_id) WHERE is_primary = true;

CREATE TABLE user_preferences (
  user_id TEXT PRIMARY KEY,
  preferred_observation TEXT NOT NULL DEFAULT 'sunset',
  units TEXT NOT NULL DEFAULT 'metric',
  timezone_override TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- New personal records are isolated from the pre-account legacy archive.
CREATE TABLE user_observations (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  location TEXT NOT NULL REFERENCES sky_locations(id) ON DELETE CASCADE,
  phenomenon TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  notes TEXT NOT NULL DEFAULT '',
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX user_observations_recent_idx ON user_observations(user_id, observed_at DESC);

CREATE TABLE user_location_photos (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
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
CREATE INDEX user_location_photos_location_created_idx ON user_location_photos(user_id, location_id, created_at DESC);