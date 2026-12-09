const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const DEFAULT_TIMEZONE = "Asia/Kolkata";

function dayOfYear(dateString) {
  const [y,m,d] = dateString.split("-").map(Number);
  return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
}

function solarTerms(dateString) {
  const n = dayOfYear(dateString);
  const g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2*g) - 0.040849 * Math.sin(2*g));
  const dec = 0.006918 - 0.399912*Math.cos(g) + 0.070257*Math.sin(g) - 0.006758*Math.cos(2*g) + 0.000907*Math.sin(2*g) - 0.002697*Math.cos(3*g) + 0.00148*Math.sin(3*g);
  return { eq, dec };
}

export function solarEvent(dateString, lat, lon, altitude = -0.833, evening = false) {
  const { eq, dec } = solarTerms(dateString);
  const phi = lat * RAD;
  const h = altitude * RAD;
  const cosH = (Math.sin(h) - Math.sin(phi)*Math.sin(dec)) / (Math.cos(phi)*Math.cos(dec));
  if (cosH < -1 || cosH > 1) return null;
  const hourAngle = Math.acos(cosH) * DEG;
  const utcMinutes = 720 - 4 * (lon + (evening ? -hourAngle : hourAngle)) - eq;
  const [y,m,d] = dateString.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + utcMinutes * 60000);
}

export function fmtTime(date, timezone = DEFAULT_TIMEZONE) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: true }).format(date);
}

export function fmtDate(dateString, timezone = DEFAULT_TIMEZONE) {
  const [y,m,d] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { timeZone: timezone, weekday: "short", day: "numeric", month: "short" }).format(fromLocalISO(dateString+"T12:00",timezone));
}

export function localDateString(date = new Date(), timezone = DEFAULT_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type,x.value]));
  return p.year + "-" + p.month + "-" + p.day;
}

export function fromLocalISO(s, timezone = DEFAULT_TIMEZONE) {
  const [date, time = "00:00"] = s.split("T");
  const [y,m,d] = date.split("-").map(Number);
  const [h,min] = time.split(":").map(Number);
  const wall = Date.UTC(y,m-1,d,h,min);
  const probe = new Date(wall);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23" }).formatToParts(probe);
  const p = Object.fromEntries(parts.map(x => [x.type,x.value]));
  const represented = Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute));
  return new Date(wall - (represented - wall));
}

function julianDay(date) { return date.getTime() / 86400000 + 2440587.5; }

function moonEquatorial(date) {
  const jd = julianDay(date);
  const d = jd - 2451545.0;
  const L = (218.316 + 13.176396*d) % 360;
  const M = (134.963 + 13.064993*d) * RAD;
  const F = (93.272 + 13.229350*d) * RAD;
  const D = (297.850 + 12.190749*d) * RAD;
  const lon = (L + 6.289*Math.sin(M) + 1.274*Math.sin(2*D-M) + 0.658*Math.sin(2*D) + 0.214*Math.sin(2*M) - 0.186*Math.sin(0.5*RAD*d)) * RAD;
  const lat = (5.128*Math.sin(F) + 0.280*Math.sin(M+F) + 0.277*Math.sin(M-F) + 0.173*Math.sin(2*D-F)) * RAD;
  const eps = (23.439 - 0.0000004*d) * RAD;
  const ra = Math.atan2(Math.sin(lon)*Math.cos(eps) - Math.tan(lat)*Math.sin(eps), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat)*Math.cos(eps) + Math.cos(lat)*Math.sin(eps)*Math.sin(lon));
  return { ra, dec };
}

export function moonPhaseFraction(date = new Date()) {
  return ((julianDay(date) - 2451550.1) / 29.530588853 % 1 + 1) % 1;
}
export function moonIllumination(date = new Date()) {
  const phase = moonPhaseFraction(date);
  return Math.round((1 - Math.cos(2*Math.PI*phase)) * 50);
}
export function moonPhaseName(date = new Date()) {
  const p = moonPhaseFraction(date);
  if (p < 0.035 || p >= 0.965) return "New Moon";
  if (p < 0.22) return "Waxing crescent";
  if (p < 0.28) return "First quarter";
  if (p < 0.47) return "Waxing gibbous";
  if (p < 0.53) return "Full Moon";
  if (p < 0.72) return "Waning gibbous";
  if (p < 0.755) return "Last quarter";
  return "Waning crescent";
}

export function moonAltitude(date, lat, lon) {
  const { ra, dec } = moonEquatorial(date);
  const jd = julianDay(date);
  const t = (jd - 2451545.0) / 36525;
  let gmst = 280.46061837 + 360.98564736629*(jd-2451545) + 0.000387933*t*t - t*t*t/38710000;
  gmst = ((gmst % 360) + 360) % 360;
  let ha = (gmst + lon)*RAD - ra;
  while (ha > Math.PI) ha -= 2*Math.PI;
  while (ha < -Math.PI) ha += 2*Math.PI;
  const phi = lat*RAD;
  return Math.asin(Math.sin(phi)*Math.sin(dec) + Math.cos(phi)*Math.cos(dec)*Math.cos(ha))*DEG;
}

function clamp(n, lo=0, hi=100) { return Math.max(lo, Math.min(hi, n)); }
function idealBand(v, low, high) {
  if (v == null) return null;
  if (v >= low && v <= high) return 100;
  const dist = v < low ? low-v : v-high;
  return clamp(100 - dist*2.2);
}
const HOURLY_TIME_INDEX = new WeakMap();

function atOrNearest(hourly, key, targetDate, timezone) {
  const arr = hourly[key];
  if (!arr || !arr.length || !hourly.time?.length) return null;
  let index = HOURLY_TIME_INDEX.get(hourly);
  if (!index || index.timezone !== timezone) {
    index = {
      timezone,
      timestamps: hourly.time.map(value => fromLocalISO(value, timezone).getTime())
    };
    HOURLY_TIME_INDEX.set(hourly, index);
  }
  const times = index.timestamps;
  const target = targetDate.getTime();
  let lo = 0, hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const right = lo;
  const left = Math.max(0, right - 1);
  const best = Math.abs(times[left] - target) <= Math.abs(times[right] - target) ? left : right;
  return best < arr.length ? arr[best] : null;
}
function cloudSnapshot(hourly, date, timezone) {
  return {
    total: atOrNearest(hourly,"cloud_cover",date,timezone),
    low: atOrNearest(hourly,"cloud_cover_low",date,timezone),
    mid: atOrNearest(hourly,"cloud_cover_mid",date,timezone),
    high: atOrNearest(hourly,"cloud_cover_high",date,timezone),
    visibility: atOrNearest(hourly,"visibility",date,timezone),
    humidity: atOrNearest(hourly,"relative_humidity_2m",date,timezone),
    wind: atOrNearest(hourly,"wind_speed_10m",date,timezone),
    precip: atOrNearest(hourly,"precipitation_probability",date,timezone)
  };
}
function confidenceFrom(dataPresent, leadDays, proxyPenalty=0) {
  // This is data completeness, not a calibrated probability of seeing an event.
  // Keep it deliberately conservative until scores are validated against field reports.
  const base = dataPresent >= 7 ? 48 : dataPresent >= 5 ? 40 : 30;
  return clamp(Math.round(base - leadDays*5 - proxyPenalty), 12, 55);
}
function colorScore(s) {
  // A high-cloud-only forecast is not enough to justify a near-perfect sky score.
  // Forecast grid cloud fractions do not resolve local cloud gaps, optical thickness,
  // cloud movement or the observer's western/eastern horizon.
  const high = idealBand(s.high, 12, 58);
  const mid = idealBand(s.mid, 12, 55);
  const low = s.low == null ? null : clamp(100-s.low*1.5);
  const visibility = s.visibility == null ? null : clamp((s.visibility-5000)/150);
  const rain = s.precip == null ? null : clamp(100-s.precip*1.8);
  const humidity = s.humidity == null ? null : clamp(100-Math.max(0,s.humidity-70)*1.4);
  const parts = [[high,0.27],[mid,0.23],[low,0.12],[visibility,0.18],[rain,0.10],[humidity,0.10]].filter(x=>x[0]!=null);
  let score = Math.round(parts.reduce((a,x)=>a+x[0]*x[1],0) / parts.reduce((a,x)=>a+x[1],0));
  // Mostly clear lower/middle layers with only thin/high cloud cover can be beautiful,
  // but the model cannot infer a richly illuminated, textured sky from that alone.
  if ((s.mid ?? 0) < 8 && (s.low ?? 0) < 8 && (s.high ?? 0) >= 10) score = Math.min(score,72);
  // Poor modelled visibility or very moist air should suppress strong colour claims.
  if (s.visibility != null && s.visibility < 8000) score = Math.min(score,55);
  if (s.humidity != null && s.humidity > 90) score = Math.min(score,60);
  return clamp(score);
}
function afterglowScore(s) {
  // Afterglow is a separate experience from seeing the solar disc at the horizon.
  // It depends on clouds that remain illuminated after sunset, not on direct horizon
  // visibility. Keep visibility as a modest atmospheric-clarity influence only.
  const high = idealBand(s.high, 12, 68) ?? 45;
  const mid = idealBand(s.mid, 10, 62) ?? 45;
  const low = s.low == null ? 50 : clamp(100-s.low*0.9);
  const visibility = s.visibility == null ? 50 : clamp((s.visibility-2500)/180);
  const rain = s.precip == null ? 50 : clamp(100-s.precip*1.5);
  const humidity = s.humidity == null ? 50 : clamp(100-Math.max(0,s.humidity-78)*0.9);
  // High/mid cloud layers carry most of the afterglow opportunity; low cloud
  // and visibility are softer modifiers because neither resolves the western horizon.
  const score = high*0.34 + mid*0.30 + low*0.08 + visibility*0.10 + rain*0.10 + humidity*0.08;
  return clamp(Math.round(score));
}
function visibilityScore(s) {
  // This is a modelled cloud-obstruction proxy, NOT horizon-resolved visibility.
  const total = s.total == null ? 50 : clamp(100-s.total*0.8);
  const low = s.low == null ? 50 : clamp(100-s.low*1.1);
  return Math.min(65,Math.round(total*0.45+low*0.55));
}
function scoreLabel(score) {
  return score >= 75 ? "Strong potential" : score >= 55 ? "Worth watching" : score >= 35 ? "Limited potential" : "Low potential";
}
function nearestForecastDate(hourly, target, timezone) {
  const snap = cloudSnapshot(hourly,target,timezone);
  const available = Object.values(snap).filter(v=>v!=null).length;
  return { snap, available };
}
function addMinutes(d, mins) { return new Date(d.getTime()+mins*60000); }

function windowSnapshot(hourly, eventTime, offsets, timezone) {
  const samples = offsets.map(offset => ({
    offsetMinutes: offset,
    time: addMinutes(eventTime, offset),
    ...nearestForecastDate(hourly, addMinutes(eventTime, offset), timezone)
  }));
  const fields = ["total","low","mid","high","visibility","humidity","wind","precip"];
  const aggregate = {};
  for (const field of fields) {
    const values = samples.map(x => x.snap[field]).filter(v => v != null);
    aggregate[field] = values.length ? values.reduce((sum,v)=>sum+v,0)/values.length : null;
  }
  return {
    snapshot: aggregate,
    samples: samples.map(x=>({offsetMinutes:x.offsetMinutes,time:x.time,conditions:x.snap,available:x.available})),
    available: Math.max(0,...samples.map(x=>x.available)),
    sampleCount: samples.filter(x=>x.available>0).length
  };
}

export function buildForecast(loc, weather, now = new Date()) {
  const timezone = loc.timezone || DEFAULT_TIMEZONE;
  const daily = weather.daily;
  const hourly = weather.hourly;
  const today = localDateString(now, timezone);
  const days = [];
  for (let i=0;i<daily.time.length;i++) {
    const date = daily.time[i];
    const sunrise = solarEvent(date,loc.lat,loc.lon,-0.833,false);
    const sunset = solarEvent(date,loc.lat,loc.lon,-0.833,true);
    // Score each event over a time window instead of relying on one hourly snapshot.
    // Open-Meteo is hourly, so requested offsets resolve to the nearest available hour.
    const sunriseVisibilityWindow = windowSnapshot(hourly, sunrise || now, [-60,-30,0], timezone);
    const sunriseColourWindow = windowSnapshot(hourly, sunrise || now, [-45,-15,15], timezone);
    const sunsetVisibilityWindow = windowSnapshot(hourly, sunset || now, [-60,-30,0], timezone);
    const sunsetColourWindow = windowSnapshot(hourly, sunset || now, [-45,-15,15], timezone);
    const afterglowWindow = windowSnapshot(hourly, sunset || now, [15,45,75], timezone);
    const morningCloud = sunriseColourWindow.snapshot;
    const eveningCloud = sunsetColourWindow.snapshot;
    const leadDays = Math.max(0,Math.round((fromLocalISO(date+"T12:00",timezone).getTime()-now.getTime())/86400000));
    const availableInputs = Math.max(
      sunriseVisibilityWindow.available,
      sunriseColourWindow.available,
      sunsetVisibilityWindow.available,
      sunsetColourWindow.available,
      afterglowWindow.available
    );
    const dawn = {
      visibility: visibilityScore(sunriseVisibilityWindow.snapshot),
      colour: colorScore(sunriseColourWindow.snapshot),
      afterglow: null,
      confidence: confidenceFrom(availableInputs,leadDays)
    };
    const dusk = {
      visibility: visibilityScore(sunsetVisibilityWindow.snapshot),
      colour: colorScore(sunsetColourWindow.snapshot),
      afterglow: afterglowScore(afterglowWindow.snapshot),
      confidence: confidenceFrom(availableInputs,leadDays)
    };
    days.push({
      date, label: fmtDate(date,timezone), sunrise, sunset, dawn, dusk,
      conditions: { morning:morningCloud, evening:eveningCloud, afterglow:afterglowWindow.snapshot },
      windows: {
        sunriseVisibility: sunriseVisibilityWindow.samples,
        sunriseColour: sunriseColourWindow.samples,
        sunsetVisibility: sunsetVisibilityWindow.samples,
        sunsetColour: sunsetColourWindow.samples,
        afterglow: afterglowWindow.samples
      },
      isToday: date === today
    });
  }

  const twilight = days.slice(0,3).map(day => {
    const d=day.date;
    const event = (alt, eve) => solarEvent(d,loc.lat,loc.lon,alt,eve);
    return {
      date:d,label:day.label,
      morning:{ astro:event(-18,false), nautical:event(-12,false), civil:event(-6,false), blueStart:event(-6,false), blueEnd:event(-4,false), sunrise:event(-0.833,false), goldenEnd:event(6,false) },
      evening:{ goldenStart:event(6,true), sunset:event(-0.833,true), blueStart:event(-4,true), blueEnd:event(-6,true), civilEnd:event(-6,true), nauticalEnd:event(-12,true), astroEnd:event(-18,true) },
      eveningCloud:day.conditions.evening
    };
  });

  // Moonlit cloudscape: score a luminous, textured night sky independently
  // of lunar halos. Mid-level cloud cover is a texture proxy, not cloud typing.
  const moonlitCloudscapes = days.map(day => {
    let best = null;
    const start = fromLocalISO(day.date+"T18:00",timezone);
    for (let mins=0; mins<=600; mins+=20) {
      const t = addMinutes(start,mins);
      const altitude = moonAltitude(t,loc.lat,loc.lon);
      if (altitude < 8) continue;
      const snap = nearestForecastDate(hourly,t,timezone).snap;
      const illumination = moonIllumination(t);
      const moonAltitudeScore = clamp((altitude-5)*3.2);
      const moonlightScore = Math.round(clamp(Math.pow(illumination/100,0.82)*100));
      const midTexture = snap.mid == null ? null : idealBand(snap.mid,18,72);
      const highTexture = snap.high == null ? null : idealBand(snap.high,8,58);
      const lowObstruction = snap.low == null ? 50 : clamp(100-snap.low*1.45);
      const visibility = snap.visibility == null ? 55 : clamp((snap.visibility-1500)/95);
      const rain = snap.precip == null ? 50 : clamp(100-snap.precip*2.2);
      const terms = [[moonlightScore,0.28],[moonAltitudeScore,0.16],[midTexture,0.30],[highTexture,0.08],[lowObstruction,0.10],[visibility,0.04],[rain,0.04]].filter(x=>x[0]!=null);
      let score = Math.round(clamp(terms.reduce((a,x)=>a+x[0]*x[1],0)/terms.reduce((a,x)=>a+x[1],0)));
      if (illumination < 8) score = Math.min(score,12);
      else if (illumination < 18) score = Math.min(score,32);
      else if (altitude < 12) score = Math.min(score,35);
      const candidate = {time:t,altitude:Math.round(altitude),illumination,moonlightScore,midTextureScore:midTexture,highTextureScore:highTexture,lowObstructionScore:lowObstruction,score,clouds:snap};
      if (!best || candidate.score>best.score) best = candidate;
    }
    const referenceTime = best?.time || start;
    const confidence = best ? confidenceFrom(Object.values(best.clouds).filter(v=>v!=null).length,0,30) : 25;
    return {
      date:day.date,score:best?.score??0,label:scoreLabel(best?.score??0),
      bestTime:best?.time??null,moonAltitude:best?.altitude??null,
      illumination:best?.illumination??moonIllumination(referenceTime),
      phase:moonPhaseName(referenceTime),moonlightScore:best?.moonlightScore??0,
      midTextureScore:best?.midTextureScore??null,highTextureScore:best?.highTextureScore??null,
      lowObstructionScore:best?.lowObstructionScore??0,clouds:best?.clouds??null,confidence,
      caveat:"Mid-level cloud fraction is a texture proxy, not an altocumulus identification. The forecast does not resolve cloud species, optical thickness, local cloud gaps or cloud movement. Treat this as a moonlit-cloudscape watch estimate, not a confirmed observation."
    };
  });

  // Calculate lunar halo conditions independently for every forecast date.
  // Each date represents that local evening and the following overnight period.
  const halos = days.map(day => {
    let bestMoon = null;
    const start = fromLocalISO(day.date+"T18:00",timezone);
    for (let mins=0;mins<=600;mins+=20) {
      const t=addMinutes(start,mins);
      const alt=moonAltitude(t,loc.lat,loc.lon);
      if (alt < 8) continue;
      const snap=nearestForecastDate(hourly,t,timezone).snap;
      const illum=moonIllumination(t);
      const cirrus=idealBand(snap.high,12,68);
      const obstruction=snap.low==null?50:clamp(100-snap.low*1.3);
      const moonFactor=clamp((alt-5)*3.2);
      const cloudFactor=cirrus==null?45:cirrus;
      const formationScore=Math.round(clamp(cloudFactor*0.54+obstruction*0.28+moonFactor*0.18));
      const moonlightFactor=Math.round(clamp(Math.pow(illum/100,0.9)*100));
      let score=Math.round(clamp(formationScore*0.55+moonlightFactor*0.45));
      if (illum < 8) score=Math.min(score,12);
      else if (illum < 15) score=Math.min(score,28);
      else if (illum < 25) score=Math.min(score,42);
      const candidate={time:t,altitude:Math.round(alt),illumination:illum,formationScore,moonlightFactor,score,clouds:snap};
      if (!bestMoon || candidate.score>bestMoon.score) bestMoon=candidate;
    }
    const referenceTime=bestMoon?.time||start;
    const haloConfidence=bestMoon ? confidenceFrom(Object.values(bestMoon.clouds).filter(v=>v!=null).length,0,28) : 25;
    return {
      date:day.date,score:bestMoon?.score ?? 0,label:scoreLabel(bestMoon?.score ?? 0),
      bestTime:bestMoon?.time ?? null,moonAltitude:bestMoon?.altitude ?? null,
      illumination:bestMoon?.illumination ?? moonIllumination(referenceTime),
      phase:moonPhaseName(referenceTime),formationScore:bestMoon?.formationScore ?? 0,
      moonlightFactor:bestMoon?.moonlightFactor ?? 0,clouds:bestMoon?.clouds ?? null,
      confidence:haloConfidence,
      caveat:"High-cloud cover is only a cirrus proxy. Open-Meteo does not provide local ice-crystal phase or cloud optical thickness here; this is a watch-for-conditions estimate, not a halo detection."
    };
  });
  const halo = halos.find(x=>x.date===today) || halos[0];

  return {
    location:loc,
    generatedAt:new Date().toISOString(),
    timezone,
    provider:"Open-Meteo",
    providerAttribution:"Weather data by Open-Meteo",
    days,
    twilight,
    halos,
    halo,
    moonlitCloudscapes,
    moonlitCloudscape: moonlitCloudscapes.find(x=>x.date===today)||moonlitCloudscapes[0]||null,
    methodology:{
      solar:"Solar event times use a compact NOAA-style equation-of-time and declination calculation. Civil, nautical and astronomical twilight use sun-centre altitude thresholds of -6°, -12° and -18°.",
      blueHour:"Skywatch operational definition: sun altitude between -6° and -4°. Actual blue-hour appearance varies with atmosphere, horizon and local conditions.",
      colour:"Sunrise and sunset colour scores aggregate hourly forecast snapshots at -45, -15 and +15 minutes around the solar event. Inputs include high/mid cloud, low-cloud obstruction, visibility, humidity and precipitation. This is not a radiative-transfer or horizon-resolved model.",
      afterglow:"Separate post-sunset score aggregates hourly forecast snapshots at +15, +45 and +75 minutes after sunset, weighted toward high- and mid-level cloud opportunity. Direct horizon visibility is not a hard gate. Cloud illumination, optical thickness, gaps and local horizon are not resolved.",
      halo:"Heuristic score combining moon elevation and illumination with forecast high-cloud cover and lower-cloud obstruction. Cloud ice phase and optical thickness are not observed.",
      confidence:"A conservative, rule-based confidence estimate from input availability, forecast lead time and known proxy limitations. It is not statistically calibrated against a long observation history."
    }
  };
}