# Skywatch

Atmospheric intelligence for sunrise and sunset colour potential, twilight and blue hour, and lunar halo observations.

## Run the app

Skywatch is hosted on Hatchable. The project does not currently use a local Node.js build or development server.

### Open the deployed app

- Live app: https://skywatch.hatchable.site
- Project console: https://hatchable.com/console/projects/skywatch

Open the live URL in a browser. The project is configured for **public visibility**. Visitors can explore public sky intelligence without signing in; personal bookmarks, preferences, observations and uploaded photographs require an app account.

### Work on the project

1. Sign in to Hatchable and open the Skywatch project in the console.
2. Edit the source files in the project.
3. Run the deployment validation (dry run) and resolve any reported errors.
4. Deploy the project from the console or through the Hatchable deployment workflow.
5. Open the live URL and verify the app in a browser. Hard-refresh after frontend changes if an older cached version appears.

There is no build step: files under `public/` are served as static assets, and files under `api/` are deployed as serverless endpoints. Do not add a bundler or assume that `npm run dev` is available.

## Project structure

```text
api/
  account/preferences.js  Per-user display preferences
  admin/locations.js      Admin-only shared location catalogue management
  bookmarks.js            Per-user saved locations
  forecast.js             Public forecast and cache endpoint
  hooks/user-deleting.js  Private user-data cleanup
  locations.js            Public shared location catalogue
  observations.js         Shared legacy + private user observations
  photos.js               Shared legacy + private user photographs
lib/
  sky.js                  Solar, lunar and atmospheric forecast calculations
migrations/
  0001–0005               Observations, locations, cache, photos and accounts
public/
  app.js                  React + HTM application
  account.css             Account and authentication styles
  index.html              App shell and script/style references
  login.html              App sign-in page
  styles.css              Base styles
  observatory.css         Observatory and responsive app styles
  manifest.webmanifest
  sw.js                   Service worker and shell caching
  vendor/                 Locally hosted React, ReactDOM and HTM builds
```

## Runtime and data

- **Hosting/runtime:** Hatchable.
- **Frontend:** React with HTM templates; browser assets are served from this project's own origin.
- **Backend:** Hatchable serverless JavaScript functions in `api/`.
- **Database:** Hatchable-managed PostgreSQL, accessed with parameterized SQL through the `hatchable` SDK.
- **Weather provider:** Open-Meteo Forecast API. Forecast responses are cached in Postgres for 15 minutes, with a stale-data fallback for up to 6 hours when the provider is unavailable.
- **Timezone:** Saved locations carry an IANA timezone; the seeded Kerala locations use `Asia/Kolkata`.
- **Photo metadata:** The frontend loads ExifReader 4.23.5 from jsDelivr to read supported image metadata in the browser.

Hatchable applies the SQL files in `migrations/` during deployment (each migration is tracked and run once). The initial migrations create the observation journal, saved locations and forecast cache, and seed Minalur, Peruvanmala and Kochi.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/locations` | Public shared active-location catalogue |
| GET | `/api/forecast?location=minalur` | Public forecast with 15-minute cache and stale fallback |
| GET / POST | `/api/observations` | Read shared legacy + own observations; create private observation (sign-in required) |
| GET / POST / DELETE | `/api/photos` | Read shared legacy + own photos; upload/delete own photos (sign-in required) |
| GET / POST / PUT / DELETE | `/api/bookmarks` | Manage the signed-in user's saved locations |
| GET / PUT | `/api/account/preferences` | Read/update the signed-in user's preferences |
| ANY | `/api/admin/locations` | Admin-only shared location catalogue management |
| ANY | `/api/hooks/user-deleting` | Platform user-deletion cleanup hook |

The public location catalogue and forecast are intentionally accessible without an account. Personal bookmarks, preferences, observations and photographs are scoped to the signed-in end user. Legacy observations and photos remain a separate shared dataset; do not migrate or assign them to a user without an explicit data decision.

## Useful development notes

- Keep frontend JavaScript compatible with the browser; there is no JSX transpilation or bundling.
- Use the existing vendored React, ReactDOM and HTM files rather than relying on runtime imports from a third-party module CDN.
- Use parameterized SQL with the Hatchable SDK; do not introduce an ORM.
- Every routed API file must export both an `access` declaration and a default `(req, res)` handler.
- Preserve the service-worker cache versioning when changing the static app shell.
- Forecast scores are heuristic indicators, not guarantees. Cloud optical thickness, gaps, aerosol optical depth and exact horizon obstructions are not directly measured by the current scoring model.

## Deferred research: Cosma-style Earth imagery

**Status:** Research backlog only. Do not add this work to the active product scope until the current application is stable.

**Objective:** Understand how Cosma transforms astronaut photography into cinematic UHD films, then investigate whether Skywatch can build a lawful, traceable image-discovery and atmospheric-research workflow from original source imagery.

### Reference material
- Cosma channel: https://www.youtube.com/@cosma.
- Pacific Sunglint: https://youtu.be/-o7NC79Wywc
- Does It Exist or Do I Have to Create It: https://youtu.be/0iKrbwZTTZ0
- Additional supplied references:
  - https://youtu.be/kImSZ998wAA
  - https://youtu.be/9HMeuXOOYF8
  - https://youtu.be/rqFPfaNohpU
  - https://youtu.be/5ymBixmEg9A

### Known production method
A supplied production description says Seán Doran used 1,100 astronaut photographs from Chris Williams on ISS Expedition 74, repaired and remastered the images, then used frame interpolation to create 8,160 additional frames for a 4x-real-time UHD sequence. Restoration included hot-pixel, dust and window-artifact repair, denoising, exposure matching, contrast, brightness and colour grading. The supplied credits include Chris Williams, ISS, NASA, ESRS, Seán Doran and music by Chris Zabriskie. This is a description of that specific film, not proof that every Cosma production uses the same workflow.

### Primary source archive to investigate
- NASA Gateway to Astronaut Photography of Earth: https://eol.jsc.nasa.gov/
- Search interface and programmatic search information: https://esrs.jsc.nasa.gov/SearchPhotos/
- Interactive astronaut-photo map: https://eol.jsc.nasa.gov/ExplorePhotos/

The archive supports searches using photo IDs, mission/expedition, date/time, geographic coordinates, solar elevation, focal length, camera, cloud cover and other metadata. Investigate original image availability, sequence continuity, metadata quality, download methods and per-image usage conditions before building an acquisition pipeline.

### Research questions
1. How does Cosma identify and select source sequences from the NASA archive?
2. Which original image formats and resolutions are available for each sequence?
3. How are source photographs aligned, restored, denoised, exposure-matched and colour-graded?
4. Which interpolation and retiming methods produce convincing motion without inventing misleading detail?
5. What are the attribution, copyright, licensing and redistribution conditions for NASA images, third-party contributions, music and Cosma's finished films?
6. Can image timestamps, coordinates, solar geometry and visual cloud characteristics be matched to historical weather, satellite and reanalysis data?
7. Which atmospheric phenomena can be reconstructed and eventually predicted from those combined observations?

### Proposed future experiments
- Build a source-provenance catalogue: source URL, NASA photo ID, photographer/credit, capture timestamp, coordinates, mission, camera metadata, image rights and local asset checksum.
- Select one short, coherent ISS image sequence and reproduce a small restoration + timelapse experiment.
- Compare the visual sequence with independent atmospheric and geospatial datasets.
- Prototype an atmospheric event reference library, keeping observed facts separate from inferred hypotheses.
- Only after validation, consider an event-matching/prediction capability in Skywatch.

**Guardrails:** Publicly viewable YouTube footage is not automatically reusable. Prefer original archive assets and retain attribution and licence information. Never present interpolated frames or inferred cloud classifications as original observations. Do not build or deploy this research feature during the current stability/cleanup phase.

## Troubleshooting

- **Hatchable sign-in appears unexpectedly:** confirm project visibility in Console → Settings. Public visibility and the app's own end-user sign-in are separate controls.
- **Old UI still appears:** hard-refresh the page. If needed, unregister the Skywatch service worker in browser DevTools → Application → Service Workers, then reload.
- **Forecast unavailable:** check the forecast endpoint and Hatchable function logs. The endpoint uses Open-Meteo and can serve a recent cached forecast during temporary provider failures.
- **Changes are not visible:** confirm that the latest deployment completed successfully, then reload the deployed URL.