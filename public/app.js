const {useState,useEffect,useRef} = React;
const html = htm.bind(React.createElement);
const API = window.__HATCHABLE__?.api || "/api";

function fmtTime(d){
  if(!d)return "—";
  return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(d));
}
function fmtDateTime(d){
  if(!d)return "";
  return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(d));
}
function scoreWord(n){return n>=75?"Strong potential":n>=55?"Worth watching":n>=35?"Limited potential":"Low potential"}
function cap(v){return v==null?"Not available":Math.round(v)+"%"}
function labelFor(k){return ({sunrise_sunset:"Sunrise / sunset",twilight:"Twilight / blue hour",lunar_halo:"Lunar halo",moonlit_cloudscape:"Moonlit cloudscape"})[k]||k}
function cloudReasons(c){
  if(!c)return ["Cloud-layer data is unavailable for this time."];
  const out=[];
  if(c.high!=null)out.push("High cloud: "+Math.round(c.high)+"% — "+(c.high>=12&&c.high<=68?"some high-level texture may catch sunlight":"high-cloud cover is outside the model's preferred band"));
  if(c.mid!=null)out.push("Mid-level cloud: "+Math.round(c.mid)+"% — "+(c.mid>=5&&c.mid<=45?"potential texture in the middle layers":"limited or dense mid-level cloud cover"));
  if(c.low!=null)out.push("Low cloud: "+Math.round(c.low)+"% — "+(c.low<25?"relatively little low-level obstruction":"low cloud may hide the horizon or Moon"));
  if(c.visibility!=null)out.push("Visibility: "+(c.visibility/1000).toFixed(1)+" km");
  if(c.precip!=null)out.push("Precipitation probability: "+Math.round(c.precip)+"%");
  if(!out.length)out.push("The provider returned incomplete cloud data.");
  return out;
}
function recommendationSummary(c,mode="colour"){
  if(!c)return "Cloud-layer details are unavailable, so this recommendation is based on the overall forecast score.";
  const reasons=[];
  if(mode==="visibility"){
    if(c.low!=null&&c.low<25)reasons.push("low cloud is relatively limited near the horizon");
    if(c.visibility!=null&&c.visibility>=8000)reasons.push("forecast visibility is good");
    if(c.precip!=null&&c.precip<=20)reasons.push("rain risk is low");
  }else{
    if(c.high!=null&&c.high>=(mode==="afterglow"?18:12)&&c.high<=(mode==="afterglow"?62:65))reasons.push("high cloud is in a useful range for catching colour");
    if(mode!=="afterglow"&&c.mid!=null&&c.mid>=5&&c.mid<=45)reasons.push("some mid-level cloud may add texture");
    if(c.low!=null&&c.low<25)reasons.push("low-cloud obstruction is relatively limited");
    if(c.visibility!=null&&c.visibility>=8000)reasons.push("forecast visibility is good");
    if(c.precip!=null&&c.precip<=20)reasons.push("rain risk is low");
  }
  if(!reasons.length)reasons.push("its combined forecast score is the strongest among your saved places");
  return "Why this place: "+reasons.join("; ")+".";
}
function Metric({label,value,sub}){return html`<div className="metric"><span>${label}</span><strong>${value}</strong><small>${sub||""}</small></div>`;}
function ReasonList({items}){return html`<div className="reason-list">${items.map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div>`;}


function SkySimulation({phase,conditions,score,cloudDataLabel}){
  const high=Math.max(0,Math.min(100,Number(conditions?.high??0)));
  const mid=Math.max(0,Math.min(100,Number(conditions?.mid??0)));
  const low=Math.max(0,Math.min(100,Number(conditions?.low??0)));
  const warm=phase==="sunset"||phase==="sunrise";
  const night=phase==="night";
  const daylight=phase==="day";
  const strong=Number(score??0)>=65;
  const skyTop=night?"#071426":daylight?"#4e8db4":phase==="sunrise"?"#526d91":"#293b5a";
  const skyMid=night?"#172b49":daylight?"#8db8ce":phase==="sunrise"?(strong?"#e9a17d":"#c58f86"):(strong?"#ed9369":"#b77d75");
  const skyLow=night?"#33445c":daylight?"#d5d8c8":phase==="sunrise"?"#f6c28c":(strong?"#f8b477":"#d5a18a");
  const cloudFill=night?"#9aaabd":warm?"#d8c5c1":"#e9f0ef";
  const cloudOpacity=(v,base)=>Math.min(.92,base+(v/100)*.58);
  const sunX=phase==="sunrise"?300:phase==="sunset"?900:620;
  const sunY=phase==="sunrise"?340:phase==="sunset"?340:daylight?155:500;
  return html`
  <div className="sky-simulation" role="img" aria-label=${"Illustrative "+phase+" sky simulation using forecast cloud cover: high "+high+" percent, middle "+mid+" percent, low "+low+" percent."}>
    <svg viewBox="0 0 1200 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky-gradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color=${skyTop}/><stop offset="55%" stop-color=${skyMid}/><stop offset="100%" stop-color=${skyLow}/></linearGradient>
        <linearGradient id="horizon-glow" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f5c58d" stop-opacity="0"/><stop offset="50%" stop-color=${warm?"#ffd29b":"#d9e5e9"} stop-opacity=${warm?".7":".24"}/><stop offset="100%" stop-color="#f5c58d" stop-opacity="0"/></linearGradient>
        <radialGradient id="sun-glow"><stop offset="0%" stop-color="#fff2cf" stop-opacity=".95"/><stop offset="38%" stop-color=${warm?"#ffcb91":"#fff0c6"} stop-opacity=".42"/><stop offset="100%" stop-color="#ffd29b" stop-opacity="0"/></radialGradient>
        <linearGradient id="cloud-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color=${cloudFill}/><stop offset="100%" stop-color=${night?"#34465c":warm?"#755f68":"#8298a3"}/></linearGradient>
        <filter id="soft-cloud"><feGaussianBlur stdDeviation="2.4"/></filter>
      </defs>
      <rect width="1200" height="480" fill="url(#sky-gradient)"/>
      <rect y="270" width="1200" height="210" fill="url(#horizon-glow)"/>
      ${night?html`<g fill="#f5ead6" opacity=".7">${Array.from({length:34},(_,i)=>html`<circle key=${i} cx=${(i*173+71)%1180} cy=${(i*79+27)%220} r=${i%4===0?1.8:1.1}/>`)}</g><circle cx="930" cy="100" r="54" fill="#e6e9dc" opacity=".09"/><circle cx="930" cy="100" r="23" fill="#e6e9dc" opacity=".8"/>`:null}
      ${!night?html`<circle cx=${sunX} cy=${sunY} r="150" fill="url(#sun-glow)"/><circle cx=${sunX} cy=${sunY} r="39" fill="#ffe5b0" opacity=".96"/><circle cx=${sunX-9} cy=${sunY-10} r="27" fill="#fff1d2" opacity=".52"/>`:null}
      <path d="M0 300 Q170 280 340 306 T680 300 T1020 306 T1200 296 L1200 480 L0 480Z" fill=${night?"#101c2a":warm?"#66545b":"#607d7d"} opacity=".28"/>
      <g fill="url(#cloud-shade)" filter="url(#soft-cloud)" opacity=${cloudOpacity(high,.16)}>
        <path d="M-80 166 C-20 115 45 124 90 150 C128 89 218 92 255 147 C322 120 394 156 395 202 L-80 218Z"/>
        <path d="M380 126 C438 73 518 88 548 129 C606 83 685 98 716 147 C785 123 857 154 870 203 L380 212Z"/>
        <path d="M820 160 C870 109 955 112 991 151 C1051 110 1137 128 1178 177 L1240 215 L820 222Z"/>
      </g>
      <g fill=${warm?"#e9b6a2":night?"#738ba1":"#e5edf0"} opacity=${cloudOpacity(mid,.08)}>
        <path d="M-70 245 C-20 205 45 207 84 231 C132 188 202 197 229 235 C280 213 343 229 362 267 L-70 285Z"/>
        <path d="M410 228 C470 180 535 195 568 229 C626 188 693 203 727 244 C790 219 861 240 882 277 L410 290Z"/>
        <path d="M850 240 C902 202 968 210 1004 243 C1050 207 1127 219 1161 257 L1220 286 L850 290Z"/>
      </g>
      <g fill=${night?"#3d4d62":warm?"#8b6870":"#718995"} opacity=${cloudOpacity(low,.04)}>
        <path d="M-80 326 C-40 278 30 286 62 318 C103 275 171 282 198 323 C244 300 306 317 322 355 L-80 376Z"/>
        <path d="M330 330 C372 285 443 292 475 327 C520 283 592 290 625 333 C676 306 741 326 760 364 L330 382Z"/>
        <path d="M770 333 C816 286 888 293 920 328 C969 285 1040 296 1071 337 C1125 312 1185 334 1218 370 L770 390Z"/>
      </g>
      <path d="M0 420 Q160 393 300 418 T600 414 T900 418 T1200 407 L1200 480 L0 480Z" fill=${night?"#091522":"#293c42"} opacity=".66"/>
    </svg>
    <div className="simulation-caption"><span>SKY SIMULATION · FORECAST-DRIVEN</span><span>HIGH ${Math.round(high)}% · MID ${Math.round(mid)}% · LOW ${Math.round(low)}%</span></div>
    <div className="simulation-disclaimer">Illustrative cloud layers from forecast cover. Cloud height, optical thickness and movement are not yet modelled.</div>
  </div>`;
}

function App(){
  const [location,setLocation]=useState("minalur");
  const [data,setData]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [selectedDate,setSelectedDate]=useState("");
  const [active,setActive]=useState("sunset");
  const [navSection,setNavSection]=useState("today");
  const [appearance,setAppearance]=useState("adaptive");
  const [clockNow,setClockNow]=useState(Date.now());
  useEffect(()=>{const timer=setInterval(()=>setClockNow(Date.now()),60000);return ()=>clearInterval(timer);},[]);
  const [profile,setProfile]=useState("aurora");
  const [observations,setObservations]=useState([]);
  const [phenomenon,setPhenomenon]=useState("sunrise_sunset");
  const [rating,setRating]=useState(4);
  const [notes,setNotes]=useState("");
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [locations,setLocations]=useState([]);
  const [locationsLoaded,setLocationsLoaded]=useState(false);
  const [showLocations,setShowLocations]=useState(false);
  const [editingLocation,setEditingLocation]=useState(null);
  const [locationBusy,setLocationBusy]=useState(false);
  const [locationMessage,setLocationMessage]=useState("");
  const [locationQuery,setLocationQuery]=useState("");
  const [locationResults,setLocationResults]=useState([]);
  const [locationSearching,setLocationSearching]=useState(false);
  const [locationSearchError,setLocationSearchError]=useState("");
  const [showArchivedLocations,setShowArchivedLocations]=useState(false);
  const [locationFormOpen,setLocationFormOpen]=useState(false);
  const emptyLocation={name:"",subtitle:"",latitude:"",longitude:"",elevation_m:"0",timezone:"Asia/Kolkata",is_favourite:false,is_primary:false,observation_notes:"",coordinates_verified:false};
  const [locationForm,setLocationForm]=useState(emptyLocation);
  const searchSequence=useRef(0);
  const [discoverTarget,setDiscoverTarget]=useState("sunset-colour");
  const [discoverRegion,setDiscoverRegion]=useState("saved");
  const [discoveryForecasts,setDiscoveryForecasts]=useState({});
  const [photoBusy,setPhotoBusy]=useState(false),[photoError,setPhotoError]=useState("");
  const [photoMeta,setPhotoMeta]=useState(null),[photoName,setPhotoName]=useState(""),[photoDirection,setPhotoDirection]=useState("unknown"),[photoSaving,setPhotoSaving]=useState(false);
  const [locationPhotos,setLocationPhotos]=useState([]),[photosLoading,setPhotosLoading]=useState(false);
  const [account,setAccount]=useState(null),[bookmarks,setBookmarks]=useState([]),[accountBusy,setAccountBusy]=useState(false);
  const [preferences,setPreferences]=useState({preferred_observation:"sunset",units:"metric",timezone_override:""});
  const [preferencesBusy,setPreferencesBusy]=useState(false),[preferencesMessage,setPreferencesMessage]=useState("");
  async function refreshBookmarks(){
    if(!account){setBookmarks([]);return;}
    try{const r=await fetch(API+"/bookmarks",{cache:"no-store"});const j=await r.json();if(r.ok)setBookmarks(j.bookmarks||[]);}
    catch(e){console.warn("Could not load personal bookmarks",e);}
  }
  useEffect(()=>{let live=true;const A=window.hatchable?.auth;if(!A)return;
    A.getSession().then(s=>{if(live){setAccount(s?.user||null);}}).catch(()=>{if(live)setAccount(null);});
    return()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(account){refreshBookmarks();loadPreferences();}else{setBookmarks([]);setPreferences({preferred_observation:"sunset",units:"metric",timezone_override:""});}
    loadObservations();
    loadLocationPhotos();
  },[account?.id]);
  async function loadPreferences(){
    try{const r=await fetch(API+"/account/preferences",{cache:"no-store"});const j=await r.json();if(r.ok&&j.preferences)setPreferences({...j.preferences,timezone_override:j.preferences.timezone_override||""});}
    catch(e){console.warn("Could not load account preferences",e);}
  }
  async function savePreferences(){
    setPreferencesBusy(true);setPreferencesMessage("");
    try{const r=await fetch(API+"/account/preferences",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(preferences)});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not save settings.");setPreferencesMessage("Your preferences have been saved.");}
    catch(e){setPreferencesMessage(e.message||"Could not save settings.");}
    finally{setPreferencesBusy(false);}
  }
  async function saveBookmark(id){
    if(!account){window.location.href="/login?next="+encodeURIComponent("/");return;}
    setAccountBusy(true);
    try{const r=await fetch(API+"/bookmarks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({location_id:id})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not save this place.");await refreshBookmarks();}
    catch(e){setLocationMessage(e.message||"Could not save this place.");}
    finally{setAccountBusy(false);}
  }
  async function removeBookmark(id){
    setAccountBusy(true);
    try{const r=await fetch(API+"/bookmarks",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({location_id:id})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not remove this place.");await refreshBookmarks();}
    catch(e){setLocationMessage(e.message||"Could not remove this place.");}
    finally{setAccountBusy(false);}
  }
  async function setPrimaryBookmark(id){
    if(!account){window.location.href="/login?next="+encodeURIComponent("/");return;}
    setAccountBusy(true);
    try{const r=await fetch(API+"/bookmarks",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({location_id:id})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not set your primary place.");setLocation(id);await refreshBookmarks();}
    catch(e){setLocationMessage(e.message||"Save this place first.");}
    finally{setAccountBusy(false);}
  }
  async function signOut(){
    try{await window.hatchable.auth.signOut();}finally{setAccount(null);setBookmarks([]);setLocation("minalur");}
  }
  const [photoPlaceQuery,setPhotoPlaceQuery]=useState(""),[photoPlaceResults,setPhotoPlaceResults]=useState([]),[photoPlaceBusy,setPhotoPlaceBusy]=useState(false);


  async function loadLocations(includeArchived=true){
    try{
      const r=await fetch(API+"/locations"+(includeArchived?"?archived=true":""));
      const j=await r.json();
      if(!r.ok)throw new Error(j.error||"Could not load locations");
      const nextLocations=j.locations||[];
      setLocations(nextLocations);
      const primary=nextLocations.find(x=>x.is_primary&&!x.is_archived);
      if(!locationsLoaded&&primary){setLocation(primary.id);setLocationsLoaded(true);}
      return nextLocations;
    }catch(e){setLocationMessage(e.message||"Could not load saved locations.");}
  }
  function startNewLocation(){
    setEditingLocation(null);
    setLocationForm({...emptyLocation});
    setLocationMessage("");
    setLocationFormOpen(true);
    setShowLocations(true);
  }
  async function searchLocations(rawQuery=locationQuery){
    const query=String(rawQuery||"").trim();
    const sequence=++searchSequence.current;
    if(query.length<2){setLocationResults([]);setLocationSearchError("");setLocationSearching(false);return;}
    setLocationSearching(true);setLocationSearchError("");
    try{
      const url="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(query)+"&count=8&language=en&format=json";
      const r=await fetch(url);const j=await r.json();
      if(sequence!==searchSequence.current)return;
      if(!r.ok)throw new Error("Place search is temporarily unavailable.");
      const results=(j.results||[]).map(x=>({...x,display:[x.name,x.admin1,x.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(", ")}));
      setLocationResults(results);
      if(!results.length)setLocationSearchError("No matching places found. Try a nearby town or landmark.");
    }catch(e){if(sequence===searchSequence.current)setLocationSearchError(e.message||"Could not search places.");}
    finally{if(sequence===searchSequence.current)setLocationSearching(false);}
  }
  async function chooseSearchResult(place){
    const match=locations.find(x=>!x.is_archived&&(Math.abs(Number(x.latitude)-Number(place.latitude))<0.0001&&Math.abs(Number(x.longitude)-Number(place.longitude))<0.0001||x.name.toLowerCase()===String(place.name||"").toLowerCase()));
    if(match){setLocation(match.id);setLocationSearchError("Switched to "+match.name+".");}
    else setLocationSearchError((place.name||"That place")+" is not in the shared Skywatch catalogue yet. A catalogue administrator can add it.");
    setLocationResults([]);
  }
  function startEditLocation(loc){
    setEditingLocation(loc.id);
    setLocationFormOpen(true);
    setLocationForm({name:loc.name,subtitle:loc.subtitle||"",latitude:String(loc.latitude),longitude:String(loc.longitude),elevation_m:String(loc.elevation_m??0),timezone:loc.timezone||"Asia/Kolkata",is_favourite:Boolean(loc.is_favourite),is_primary:Boolean(loc.is_primary),observation_notes:loc.observation_notes||"",coordinates_verified:Boolean(loc.coordinates_verified)});
    setLocationMessage("");
  }
  async function saveLocation(){
    setLocationBusy(true);setLocationMessage("");
    try{
      const payload={...locationForm,latitude:Number(locationForm.latitude),longitude:Number(locationForm.longitude),elevation_m:Number(locationForm.elevation_m)};
      const r=await fetch(API+"/admin/locations",{method:editingLocation?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(editingLocation?{...payload,id:editingLocation}:{...payload})});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not save location");
      await loadLocations(true);setEditingLocation(null);setLocationForm({...emptyLocation});setLocationFormOpen(false);setLocationMessage("Location saved.");
      if(j.location?.id)setLocation(j.location.id);
    }catch(e){setLocationMessage(e.message||"Could not save location.");}
    finally{setLocationBusy(false);}
  }
  async function locationAction(id,action,value){
    setLocationBusy(true);setLocationMessage("");
    try{
      const r=await fetch(API+"/admin/locations",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,action,value})});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not update location");
      const refreshed=await loadLocations(true);
      if(action==="primary"||action==="restore")setLocation(id);
      if(action==="archive"&&location===id){const primary=refreshed.find(x=>x.is_primary&&!x.is_archived);if(primary)setLocation(primary.id);else setLocation(refreshed.find(x=>!x.is_archived)?.id||"");setShowLocations(false);}
    }catch(e){setLocationMessage(e.message||"Could not update location.");}
    finally{setLocationBusy(false);}
  }

  useEffect(()=>{
    if(!locations.length)return;
    let cancelled=false;
    const activeLocations=locations.filter(x=>!x.is_archived);
    Promise.all(activeLocations.map(async loc=>{
      try{const r=await fetch(API+"/forecast?location="+encodeURIComponent(loc.id));const j=await r.json();return [loc.id,r.ok?j:null];}
      catch(e){return [loc.id,null];}
    })).then(entries=>{if(!cancelled)setDiscoveryForecasts(Object.fromEntries(entries));});
    return ()=>{cancelled=true;};
  },[locations]);
  async function loadLocationPhotos(){
    setPhotosLoading(true);
    try{const r=await fetch(API+"/photos?limit=100",{cache:"no-store"});const j=await r.json();if(r.ok)setLocationPhotos(j.photos||[]);}
    catch(e){}
    finally{setPhotosLoading(false);}
  }
  useEffect(()=>{if(navSection==="discover"||navSection==="places")loadLocationPhotos();},[navSection]);
  const discoverIsSunrise=discoverTarget.startsWith("sunrise");
  const discoverMetric=discoverTarget.endsWith("visibility")?"visibility":discoverTarget==="sunset-afterglow"?"afterglow":"colour";
  const discoverRanked=locations.filter(x=>!x.is_archived&&Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude))&&!(Number(x.latitude)===0&&Number(x.longitude)===0)).map(loc=>{
    const f=discoveryForecasts[loc.id];const d=f?.days?.find(x=>x.isToday)||f?.days?.[0];
    const phase=discoverIsSunrise?d?.dawn:d?.dusk;
    let score=0,label="Forecast unavailable",reason="Forecast has not loaded yet.",confidence="No data";
    if(d&&phase){
      score=Math.round(phase[discoverMetric]??0);
      label=score>=75?"Strong potential":score>=55?"Worth watching":score>=35?"Limited potential":"Low potential";
      const conditions=discoverIsSunrise?d.conditions?.morning:d.conditions?.evening;
      const focus=discoverIsSunrise?"Sunrise":discoverMetric==="afterglow"?"Afterglow":discoverMetric==="visibility"?"Direct-Sun visibility":"Sunset colour";
      reason=focus+" · "+recommendationSummary(conditions,discoverMetric).replace("Why this place: ","");
      confidence=(phase.confidence??0)+"% model confidence";
    }
    const photo=locationPhotos.find(p=>p.location_id===loc.id);
    return {loc,forecast:d,score,label,reason,confidence,photo,eventTime:discoverIsSunrise?d?.sunrise:d?.sunset};
  }).sort((a,b)=>b.score-a.score);

  function tagValue(tag){
    if(tag==null)return null;
    if(typeof tag==="number"||typeof tag==="string")return tag;
    if(Array.isArray(tag))return tag;
    if(tag.value!==undefined)return tag.value;
    return tag.description??null;
  }
  function rationalNumber(value){
    if(typeof value==="number")return value;
    if(typeof value==="string"){const n=Number(value);return Number.isFinite(n)?n:null;}
    if(value&&typeof value==="object"&&value.numerator!==undefined)return Number(value.numerator)/Number(value.denominator||1);
    return null;
  }
  function dmsToDecimal(value){
    if(!Array.isArray(value)||value.length<3)return null;
    const parts=value.map(x=>{
      if(Array.isArray(x)&&x.length>=2)return Number(x[0])/Number(x[1]||1);
      return rationalNumber(x);
    });
    if(parts.some(x=>x==null||!Number.isFinite(x)))return null;
    return parts[0]+parts[1]/60+parts[2]/3600;
  }
  function gpsFromExif(tags){
    const expanded=tags.gps||{};
    let latitude=tagValue(expanded.Latitude),longitude=tagValue(expanded.Longitude);
    if(typeof latitude!=="number")latitude=null;
    if(typeof longitude!=="number")longitude=null;
    if(latitude==null||longitude==null){
      const latTag=tags.GPSLatitude,lonTag=tags.GPSLongitude;
      latitude=dmsToDecimal(tagValue(latTag));
      longitude=dmsToDecimal(tagValue(lonTag));
      const latRef=String(tagValue(tags.GPSLatitudeRef)||"N").toUpperCase();
      const lonRef=String(tagValue(tags.GPSLongitudeRef)||"E").toUpperCase();
      if(latitude!=null&&latRef==="S")latitude=-latitude;
      if(longitude!=null&&lonRef==="W")longitude=-longitude;
    }
    if(latitude==null||longitude==null||!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return {latitude:null,longitude:null};
    return {latitude,longitude};
  }
  async function handlePhotoSelect(event){
    const file=event.target.files?.[0];if(!file)return;
    setPhotoBusy(true);setPhotoError("");setPhotoMeta(null);setPhotoPlaceResults([]);setPhotoPlaceQuery("");
    if(file.size>25*1024*1024){setPhotoError("This photo is larger than 25 MB. Choose a smaller image.");setPhotoBusy(false);return;}
    try{
      if(!window.ExifReader)throw new Error("The photo reader did not load. Refresh the page and try again.");
      const tags=await ExifReader.load(file,{expanded:true,includeUnknown:true});
      const gps=gpsFromExif(tags);
      const exif=tags.exif||{};
      const date=tagValue(exif.DateTimeOriginal)||tagValue(exif.DateTimeDigitized)||tagValue(exif.DateTime)||"";
      const captureTime=String(date).replace(/^([0-9]{4}):([0-9]{2}):([0-9]{2})/,"$1-$2-$3");
      const camera=[tagValue(exif.Make),tagValue(exif.Model)].filter(Boolean).join(" ");
      const focal=tagValue(exif.FocalLength)||"";
      const preview=URL.createObjectURL(file);
      setPhotoMeta({file,filename:file.name,...gps,captureTime,camera:String(camera),focalLength:String(focal),preview});
      setPhotoName(file.name.replace(/\.[^.]+$/,"").slice(0,70));
      if(gps.latitude!=null)setPhotoError("GPS location found. Check the map position before saving.");
      else setPhotoError("No GPS coordinates found in this file. This is common when photos are shared through messaging or social apps. Search for the place below, or use your current location.");
    }catch(e){setPhotoError(e.message||"Could not read this photograph.");}
    finally{setPhotoBusy(false);event.target.value="";}
  }
  async function searchPhotoPlace(){
    const q=photoPlaceQuery.trim();if(q.length<2)return;
    setPhotoPlaceBusy(true);setPhotoError("");
    try{
      const url="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(q)+"&count=6&language=en&format=json";
      const r=await fetch(url);const j=await r.json();if(!r.ok)throw new Error("Place search is temporarily unavailable.");
      setPhotoPlaceResults((j.results||[]).map(x=>({...x,display:[x.name,x.admin1,x.country].filter(Boolean).join(", ")})));
      if(!(j.results||[]).length)setPhotoError("No place found. Try a nearby town or landmark.");
    }catch(e){setPhotoError(e.message||"Could not search for that place.");}
    finally{setPhotoPlaceBusy(false);}
  }
  function choosePhotoPlace(place){
    setPhotoMeta(prev=>({...prev,latitude:Number(place.latitude),longitude:Number(place.longitude),placeLabel:place.display,timezone:place.timezone||"Asia/Kolkata"}));
    setPhotoPlaceResults([]);setPhotoError("Place selected. You can now save this viewpoint.");
  }
  function useDeviceLocation(){
    if(!navigator.geolocation){setPhotoError("Location access is not available in this browser.");return;}
    setPhotoPlaceBusy(true);setPhotoError("Waiting for location permission…");
    navigator.geolocation.getCurrentPosition(pos=>{
      setPhotoMeta(prev=>({...prev,latitude:pos.coords.latitude,longitude:pos.coords.longitude,placeLabel:"Device location (±"+Math.round(pos.coords.accuracy)+" m)",timezone:"Asia/Kolkata"}));
      setPhotoPlaceBusy(false);setPhotoError("Device location attached. Check that this is the photo viewpoint before saving.");
    },err=>{
      setPhotoPlaceBusy(false);setPhotoError(err.code===1?"Location permission was denied. You can search for the place instead.":"Could not get your device location. Search for the place instead.");
    },{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
  }

  async function optimizePhoto(file){
    if(!file)return null;
    try{
      const bitmap=await createImageBitmap(file);
      const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d",{alpha:false});
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.84));
      return blob||file;
    }catch(e){return file;}
  }
  async function savePhotoViewpoint(){
    if(!photoMeta||photoMeta.latitude==null||photoMeta.longitude==null||!photoName.trim())return;
    setPhotoSaving(true);setPhotoError("");
    let locationId="";
    try{
      const duplicate=locations.find(x=>!x.is_archived&&Math.abs(Number(x.latitude)-photoMeta.latitude)<0.0005&&Math.abs(Number(x.longitude)-photoMeta.longitude)<0.0005);
      if(duplicate){locationId=duplicate.id;}
      else{
        const payload={
          name:photoName.trim(),subtitle:photoMeta.placeLabel||"Imported from photograph",
          latitude:photoMeta.latitude,longitude:photoMeta.longitude,elevation_m:0,
          timezone:photoMeta.timezone||"Asia/Kolkata",is_favourite:true,is_primary:false,
          observation_notes:"Viewpoint added from photo metadata or user-selected location. Capture time: "+(photoMeta.captureTime||"not available")+". Viewing direction: "+photoDirection+". Verify exact viewpoint and elevation.",
          coordinates_verified:false
        };
        const r=await fetch(API+"/locations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const j=await r.json();if(!r.ok)throw new Error(j.error||"Could not save viewpoint.");
        locationId=j.location?.id||"";
      }
      if(!locationId)throw new Error("The viewpoint was saved but its ID was not returned.");
      const blob=await optimizePhoto(photoMeta.file);
      if(!blob)throw new Error("The viewpoint was saved, but the photograph could not be prepared.");
      const form=new FormData();
      form.append("file",blob,photoMeta.filename.replace(/\.[^.]+$/,"")+".jpg");
      form.append("location_id",locationId);form.append("caption",photoName.trim());
      form.append("captured_at",photoMeta.captureTime?new Date(photoMeta.captureTime.replace(" ","T")).toISOString():"");
      form.append("latitude",String(photoMeta.latitude));form.append("longitude",String(photoMeta.longitude));
      form.append("camera",photoMeta.camera||"");form.append("viewing_direction",photoDirection);
      const upload=await fetch(API+"/photos",{method:"POST",body:form});
      const uploaded=await upload.json();if(!upload.ok)throw new Error(uploaded.error||"Viewpoint saved, but photo upload failed.");
      await loadLocations(true);await loadLocationPhotos();setLocation(locationId);
      clearPhoto();setPhotoError(duplicate?"Photograph added to your existing viewpoint.":"Viewpoint and photograph saved.");
    }catch(e){setPhotoError(e.message||"Could not save viewpoint and photograph.");}
    finally{setPhotoSaving(false);}
  }
  function clearPhoto(){
    if(photoMeta?.preview)URL.revokeObjectURL(photoMeta.preview);
    setPhotoMeta(null);setPhotoName("");setPhotoDirection("unknown");
  }
  async function loadForecast(loc){
    setLoading(true);setError("");
    try{
      const r=await fetch(API+"/forecast?location="+loc);
      const j=await r.json();
      if(!r.ok)throw new Error(j.error||"Forecast unavailable");
      setData(j);
      const responseDays=Array.isArray(j.days)?j.days:[];
      if(!responseDays.length)throw new Error("Forecast response did not include any forecast days.");
      const today=responseDays.find(x=>x.isToday)||responseDays[0];
      setSelectedDate(today?.date||"");
    }catch(e){setError(e.message||"Could not load forecast");}
    finally{setLoading(false);}
  }
  async function loadObservations(){
    try{const r=await fetch(API+"/observations",{cache:"no-store"});if(r.ok){const j=await r.json();setObservations(j.observations||[]);}}catch(e){}
  }
  useEffect(()=>{loadForecast(location);},[location]);
  useEffect(()=>{if(!showLocations)return;const q=locationQuery.trim();searchSequence.current+=1;if(q.length<2){setLocationResults([]);setLocationSearchError("");setLocationSearching(false);return;}const timer=setTimeout(()=>searchLocations(q),300);return ()=>clearTimeout(timer);},[locationQuery,showLocations]);
  useEffect(()=>{loadLocations(true);loadObservations();},[]);
  const forecastDays=Array.isArray(data?.days)?data.days:[];
  const twilightDays=Array.isArray(data?.twilight)?data.twilight:[];
  const haloDays=Array.isArray(data?.halos)?data.halos:[];
  const moonlitDays=Array.isArray(data?.moonlitCloudscapes)?data.moonlitCloudscapes:[];
  const day=forecastDays.find(x=>x.date===selectedDate)||forecastDays[0]||null;
  const twilight=twilightDays.find(x=>x.date===selectedDate)||twilightDays[0]||null;
  const halo=haloDays.find(x=>x.date===selectedDate)||data?.halo||null;
  const moonlit=moonlitDays.find(x=>x.date===selectedDate)||data?.moonlitCloudscape||null;
  const locName=data?.location?.name||"Skywatch";
  const localTime=(d)=>!d?"—":new Intl.DateTimeFormat("en-IN",{timeZone:data?.timezone||"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(d));
  const sunsetScore=day?.dusk?.colour??0;
  const haloScore=halo?.score??0;
  const moonlitScore=moonlit?.score??0;
  const scene = active==="halo" && haloScore>=50 ? "lunar" : active==="moonlit" && moonlitScore>=45 ? "moonlit" : active==="twilight" ? "twilight" : active==="sun" && sunsetScore>=55 ? "sunset" : (moonlitScore>=72 ? "moonlit" : haloScore>=72 ? "lunar" : sunsetScore>=55 ? "sunset" : "twilight");
  const sceneLabel = scene==="sunset" ? "Sunset colours" : scene==="moonlit" ? "Moonlit cloudscape" : scene==="lunar" ? "Lunar atmosphere" : "Blue-hour atmosphere";
  const localHour=Number(new Intl.DateTimeFormat("en-IN",{timeZone:data?.timezone||"Asia/Kolkata",hour:"2-digit",hourCycle:"h23"}).format(new Date()));
  const currentDay=forecastDays.find(x=>x.isToday)||forecastDays[0]||null;
  const adaptiveMode=currentDay?.sunrise&&currentDay?.sunset&&new Date()>=new Date(currentDay.sunrise)&&new Date()<=new Date(currentDay.sunset)?"light":"dark";
  const appearanceMode=appearance==="adaptive"?adaptiveMode:appearance;
  const nowMs=clockNow;
  const nextSkyEvent=(data?.days||[]).flatMap(d=>[
    {type:"sunrise",at:d.sunrise,date:d.date,score:d.dawn?.colour??0,confidence:d.dawn?.confidence??0,day:d},
    {type:"sunset",at:d.sunset,date:d.date,score:d.dusk?.colour??0,afterglow:d.dusk?.afterglow??0,confidence:d.dusk?.confidence??0,day:d}
  ]).filter(e=>e.at&&new Date(e.at).getTime()>nowMs).sort((a,b)=>new Date(a.at)-new Date(b.at))[0];
  const eventHours=nextSkyEvent?(new Date(nextSkyEvent.at).getTime()-nowMs)/3600000:null;
  const eventClose=eventHours!=null&&eventHours<=12;
  const eventTitle=nextSkyEvent?.type==="sunrise"?"Sunrise colours":nextSkyEvent?.type==="sunset"?"Sunset & afterglow":"Sky conditions";
  const eventTime=nextSkyEvent?.at?fmtTime(nextSkyEvent.at):"";
  const eventDateLabel=nextSkyEvent?.date===currentDay?.date?"Today":nextSkyEvent?.date||"";
  const eventScoreLabel=nextSkyEvent?.score>=75?"Strong potential":nextSkyEvent?.score>=55?"Worth watching":nextSkyEvent?.score>=35?"Limited potential":"Low potential";
  const eventTarget=nextSkyEvent?.type==="sunrise"?"sunrise":"sunset";
  const regionalChoices=locations.filter(x=>!x.is_archived&&Number.isFinite(Number(x.latitude))&&Number.isFinite(Number(x.longitude))&&!(Number(x.latitude)===0&&Number(x.longitude)===0)).map(loc=>{
    const f=discoveryForecasts[loc.id]||(loc.id===location?data:null);
    const fd=f?.days?.find(x=>x.date===nextSkyEvent?.date);
    const score=nextSkyEvent?.type==="sunrise"?(fd?.dawn?.colour??0):(fd?.dusk?.colour??0);
    return {loc,score,forecast:fd,confidence:nextSkyEvent?.type==="sunrise"?(fd?.dawn?.confidence??0):(fd?.dusk?.confidence??0)};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
  const recommendedPlace=regionalChoices[0]||{loc:locations.find(x=>x.id===location)||data?.location,score:nextSkyEvent?.score??0,confidence:nextSkyEvent?.confidence??0};
  const recommendationDay=recommendedPlace.forecast||nextSkyEvent?.day;
  const recommendedConditions=nextSkyEvent?.type==="sunrise"?recommendationDay?.conditions?.morning:recommendationDay?.conditions?.evening;
  const recommendedWhy=recommendationSummary(recommendedConditions);
  const recommendedIsOther=recommendedPlace?.loc?.id&&recommendedPlace.loc.id!==location;
  const visualScene=eventClose?(nextSkyEvent?.type==="sunrise"?"sunrise":"sunset"):(localHour>=5&&localHour<18?"day":"night");

  const simulationDay=eventClose?(recommendedPlace?.forecast||nextSkyEvent?.day):currentDay;
  const simulationConditions=eventClose?(nextSkyEvent?.type==="sunrise"?simulationDay?.conditions?.morning:simulationDay?.conditions?.evening):(localHour<12?currentDay?.conditions?.morning:currentDay?.conditions?.evening);
  const simulationPhase=visualScene;
  const simulationScore=eventClose?recommendedPlace?.score:localHour<12?currentDay?.dawn?.colour:currentDay?.dusk?.colour;

  const countdownText=eventHours==null?"No upcoming event in forecast":eventHours<1?Math.max(1,Math.round(eventHours*60))+" min":Math.floor(eventHours)+"h "+Math.round((eventHours%1)*60)+"m";

  async function saveObservation(){
    if(!account){window.location.href="/login?next="+encodeURIComponent("/");return;}
    setSaving(true);setMessage("");
    try{
      const r=await fetch(API+"/observations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({location,phenomenon,rating,notes})});
      const j=await r.json();
      if(!r.ok)throw new Error(j.error||"Could not save");
      setMessage("Observation saved to your journal.");
      setNotes("");
      await loadObservations();
    }catch(e){setMessage(e.message||"Could not save observation.");}
    finally{setSaving(false);}
  }

  return html`
  <main className=${"shell theme-"+active+" profile-"+profile+" scene-"+scene+" appearance-"+appearanceMode}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark">✳</div><div><div className="brand-name">SKYWATCH</div><div className="brand-sub">Atmospheric intelligence</div></div></div>
      <a className="research-nav-link" href="/research">Research ↗</a>
      <div className="header-location"><div className="station-select-wrap"><label htmlFor="header-location-select">OBSERVING FROM</label><select id="header-location-select" value=${location} onChange=${e=>setLocation(e.target.value)}>${locations.filter(x=>!x.is_archived).map(x=>html`<option value=${x.id}>${x.name}${x.is_primary?" · Primary":""}</option>`)}</select></div><div className="appearance-select-wrap"><label htmlFor="appearance-select">APPEARANCE</label><select id="appearance-select" value=${appearance} onChange=${e=>setAppearance(e.target.value)}><option value="adaptive">Adaptive</option><option value="dark">Dark</option><option value="light">Light</option></select></div><button className="manage-locations-button" onClick=${()=>{setShowLocations(true);setEditingLocation(null);setLocationMessage("");}}>Locations ↗</button><div className="account-control">${account?html`<span className="account-email">${account.email}</span><button className="manage-locations-button" onClick=${signOut}>Sign out</button>`:html`<button className="manage-locations-button" onClick=${()=>window.location.href="/login?next="+encodeURIComponent("/")}>Sign in</button>`}</div></div>
    </header>

    ${showLocations?html`
      <section className="locations-screen observatory-locations" aria-label="Location management">
        <div className="locations-heading">
          <div><div className="eyebrow">FIELD OBSERVATORY / STATIONS</div><h2>Your observing locations</h2><p>Choose where Skywatch looks at the sky. Each station keeps its own coordinates, elevation and local time.</p></div>
          <button className="location-close" onClick=${()=>{setShowLocations(false);setLocationFormOpen(false);}}>Close ×</button>
        </div>
        <div className="location-toolbar">
          <div className="location-count"><strong>${locations.filter(x=>!x.is_archived).length}</strong><span>SHARED PLACES</span><i>·</i><strong>${bookmarks.length}</strong><span>YOUR SAVED PLACES</span></div>
          <span className="location-catalogue-note">SHARED CATALOGUE · SAVE PLACES TO YOUR ACCOUNT</span>
        </div>
        <div className="location-search">
          <div><span className="eyebrow">FIND A PLACE</span><p>Type to see live results. Select a place to add it directly to your stations.</p></div>
          <div className="location-search-input"><input aria-label="Search places" placeholder="Start typing a town, city or landmark…" value=${locationQuery} onChange=${e=>setLocationQuery(e.target.value)}/><span className="location-search-status">${locationSearching?"Searching…":locationQuery.trim().length>=2?"LIVE SEARCH":"TYPE TO SEARCH"}</span></div>
          ${locationSearchError?html`<p className="location-feedback">${locationSearchError}</p>`:null}
          ${locationResults.length?html`<div className="location-search-results">${locationResults.map((place,i)=>html`<button key=${place.id||i} disabled=${locationBusy} onClick=${()=>chooseSearchResult(place)}><strong>${place.name}</strong><span>${place.display}</span><small>${Number(place.latitude).toFixed(4)}, ${Number(place.longitude).toFixed(4)} · ${place.timezone||"Timezone unavailable"}</small><em>${locationBusy?"ADDING…":"＋ ADD STATION"}</em></button>`)}</div>`:null}
        </div>
        <div className="locations-section-label"><span>YOUR STATIONS</span><span>SELECT A STATION TO OBSERVE FROM</span></div>
        <div className="saved-locations-list">
          ${locations.filter(loc=>!loc.is_archived).map(loc=>html`
            <article key=${loc.id} className=${"saved-location-card observatory-location-card "+(location===loc.id?"is-current":"")}>
              <div className="location-card-top"><div className="location-card-tags">${location===loc.id?html`<span className="location-tag tag-current">CURRENT STATION</span>`:null}${loc.is_primary?html`<span className="location-tag">PRIMARY</span>`:null}${loc.is_favourite?html`<span className="location-tag tag-favourite">★ FAVOURITE</span>`:null}</div>null</div>
              <h3>${loc.name}</h3><p className="location-subtitle">${loc.subtitle||"Saved observation location"}</p>
              ${locationPhotos.some(p=>p.location_id===loc.id)?html`<div className="location-photo-gallery"><span>VIEWPOINT PHOTOGRAPHS</span><div>${locationPhotos.filter(p=>p.location_id===loc.id).slice(0,5).map(photo=>html`<a href=${photo.url} target="_blank" rel="noopener" title=${photo.caption||photo.filename}><img src=${photo.url} alt=${photo.caption||("Photograph of "+loc.name)} loading="lazy"/></a>`)}</div></div>`:null}
              <div className="location-coordinates"><span>LAT <strong>${Number(loc.latitude).toFixed(4)}°</strong></span><span>LON <strong>${Number(loc.longitude).toFixed(4)}°</strong></span><span>ELEV <strong>${loc.elevation_m??0} m</strong></span></div>
              <div className="location-card-bottom"><span className="location-zone">${loc.timezone||"Timezone not set"} · ${loc.coordinates_verified?"Coordinates verified":"Approximate coordinates"}</span><div className="location-card-actions">${bookmarks.some(b=>b.id===loc.id)?html`<button disabled=${accountBusy} onClick=${()=>removeBookmark(loc.id)}>★ Saved</button>`:html`<button disabled=${accountBusy} onClick=${()=>saveBookmark(loc.id)}>☆ Save place</button>`}${bookmarks.some(b=>b.id===loc.id)?html`<button disabled=${accountBusy} onClick=${()=>setPrimaryBookmark(loc.id)}>${bookmarks.find(b=>b.id===loc.id)?.is_primary?"Primary ✓":"Set primary"}</button>`:null}
                ${location!==loc.id?html`<button className="location-use" disabled=${locationBusy} onClick=${()=>{setLocation(loc.id);setShowLocations(false);}}>Observe here</button>`:html`<span className="location-active-label">Observing here ✓</span>`}
                ${account?(bookmarks.some(b=>b.id===loc.id)?html`<button disabled=${accountBusy} onClick=${()=>removeBookmark(loc.id)}>Saved · Remove</button>`:html`<button disabled=${accountBusy} onClick=${()=>saveBookmark(loc.id)}>＋ Save to my places</button>`):html`<button onClick=${()=>window.location.href="/login?next="+encodeURIComponent("/")}>Sign in to save</button>`}
              </div></div>
            </article>`)}
        </div>
        <div className="archived-locations">
          <button className="archive-toggle" onClick=${()=>setShowArchivedLocations(!showArchivedLocations)}>${showArchivedLocations?"Hide":"Show"} archived locations (${locations.filter(x=>x.is_archived).length})</button>
          ${showArchivedLocations?html`<div className="archived-list">${locations.filter(x=>x.is_archived).map(loc=>html`<div key=${loc.id}><span><strong>${loc.name}</strong><small>${loc.subtitle||"Archived station"}</small></span><button disabled=${locationBusy} onClick=${()=>locationAction(loc.id,"restore")}>Restore</button></div>`)}</div>`:null}
        </div>
        ${locationFormOpen?html`
          <div className="location-editor observatory-location-editor">
            <div className="editor-heading"><div><div className="eyebrow">STATION CONFIGURATION</div><h3>${editingLocation?"Edit station":"Add an observing station"}</h3><p>Coordinates drive the forecast, solar and lunar calculations, and event times.</p></div><button onClick=${()=>{setLocationFormOpen(false);setEditingLocation(null);}}>Cancel</button></div>
            <div className="location-form-grid">
              <label>Station name<input placeholder="e.g. Peruvanmala" value=${locationForm.name} onChange=${e=>setLocationForm({...locationForm,name:e.target.value})}/></label>
              <label>Area / region<input placeholder="e.g. Thrissur, Kerala" value=${locationForm.subtitle} onChange=${e=>setLocationForm({...locationForm,subtitle:e.target.value})}/></label>
              <label>Latitude<input type="number" step="any" min="-90" max="90" placeholder="10.6250" value=${locationForm.latitude} onChange=${e=>setLocationForm({...locationForm,latitude:e.target.value,coordinates_verified:false})}/></label>
              <label>Longitude<input type="number" step="any" min="-180" max="180" placeholder="76.2167" value=${locationForm.longitude} onChange=${e=>setLocationForm({...locationForm,longitude:e.target.value,coordinates_verified:false})}/></label>
              <label>Elevation (metres)<input type="number" min="-500" max="9000" value=${locationForm.elevation_m} onChange=${e=>setLocationForm({...locationForm,elevation_m:e.target.value})}/></label>
              <label>Time zone (IANA)<input placeholder="Asia/Kolkata" value=${locationForm.timezone} onChange=${e=>setLocationForm({...locationForm,timezone:e.target.value})}/></label>
              <label className="location-notes-field">Observation notes<textarea placeholder="Horizon direction, obstructions, favourite viewpoints…" value=${locationForm.observation_notes} onChange=${e=>setLocationForm({...locationForm,observation_notes:e.target.value})}/></label>
            </div>
            <div className="location-form-options">
              <label><input type="checkbox" checked=${locationForm.is_favourite} onChange=${e=>setLocationForm({...locationForm,is_favourite:e.target.checked})}/> Favourite station</label>
              <label><input type="checkbox" checked=${locationForm.is_primary} onChange=${e=>setLocationForm({...locationForm,is_primary:e.target.checked})}/> Make primary</label>
              <label><input type="checkbox" checked=${locationForm.coordinates_verified} onChange=${e=>setLocationForm({...locationForm,coordinates_verified:e.target.checked})}/> I have verified these coordinates</label>
            </div>
            <div className="location-editor-footer"><p>${locationMessage||"Please verify the pin coordinates before relying on precise event times."}</p><button disabled=${locationBusy||!locationForm.name.trim()||!locationForm.latitude||!locationForm.longitude} onClick=${saveLocation}>${locationBusy?"Saving…":editingLocation?"Save station":"Save location"}</button></div>
          </div>`:null}
        ${locationMessage&&!locationFormOpen?html`<p className="location-feedback">${locationMessage}</p>`:null}
      </section>`:null}
<section className="app-screen ${navSection==="today"?"screen-active":"screen-hidden"}" id="screen-today">


<!-- Philosophy section moved below today's sky content. -->

<section className="sky-canvas live-sky-hero sky-simulator-hero">
  <div className="simulation-art"><SkySimulation phase=${simulationPhase} conditions=${simulationConditions} score=${simulationScore} cloudDataLabel="Open-Meteo"/></div>
  <div className="sky-canvas-copy">
    <div className="eyebrow">${eventClose?"NEXT SKY OPPORTUNITY":"SKY RIGHT NOW"} · ${visualScene.toUpperCase()}</div>
    <div className="sky-canvas-title">${eventClose?eventTitle:(visualScene==="night"?"A quiet night under the sky":"The sky, as it is now")}</div>
    <p>${eventClose?"A forecast-driven visual simulation for the next observation window.":"A live scene built from the selected location's current forecast."}</p>
    <div className="canvas-tags"><span>${recommendedPlace?.loc?.name||locName}</span><span>${eventClose?eventScoreLabel:"LIVE ATMOSPHERE"}</span><span>${eventClose?countdownText:"ADAPTIVE SCENE"}</span></div>
  </div>
  <div className="sky-canvas-score opportunity-card">
    <span>${eventClose?"RECOMMENDED VIEW":"NEXT EVENT"}</span>
    <strong>${eventClose?recommendedPlace.score:(nextSkyEvent?.score??"—")}<small>/100</small></strong>
    <div className="sky-canvas-time">${eventClose?(recommendedPlace.loc?.name||locName):eventTime}</div>
    <div className="canvas-confidence">${eventClose?eventTime+" · "+(nextSkyEvent?.type||"").toUpperCase():eventTitle+" · "+countdownText}</div>
    ${eventClose&&recommendedIsOther?html`<button className="hero-recommend-button" onClick=${()=>setLocation(recommendedPlace.loc.id)}>VIEW AT ${recommendedPlace.loc.name.toUpperCase()} ↗</button>`:null}
    ${eventClose?html`<div className="hero-recommend-note">${recommendedWhy}</div>`:null}
  </div>
</section>
${loading?html`<div className="loading">Reading the latest atmospheric forecast…</div>`:error?html`<div className="error">${error}<br/><button onClick=${()=>loadForecast(location)}>Try again</button></div>`:data?html`
<section className="next-events" id="timeline-section"><div className="section-kicker"><span>NEXT SKY EVENTS</span><span>LOCAL TIME · ${data?.timezone||"Asia/Kolkata"}</span></div><div className="event-row"><article className="event-item event-sunset"><div className="event-icon">☼</div><div><span>Sunset</span><strong>${localTime(day?.sunset)}</strong><small>Colour & afterglow window</small></div><b>01</b></article><article className="event-item event-blue"><div className="event-icon">◒</div><div><span>Blue hour</span><strong>${localTime(twilight?.evening.blueStart)}</strong><small>Twilight photography</small></div><b>02</b></article><article className="event-item event-moon"><div className="event-icon">☾</div><div><span>Moonlit cloudscape</span><strong>${localTime(moonlit?.bestTime)}</strong><small>${moonlit?.label||"No estimate"}</small></div><b>03</b></article><article className="event-item event-moon"><div className="event-icon">◎</div><div><span>Lunar halo</span><strong>${localTime(halo?.bestTime)}</strong><small>${halo?.label||"No estimate"}</small></div><b>04</b></article></div></section>
      <div className="date-strip">
        ${forecastDays.map(d=>html`<button key=${d.date} className=${selectedDate===d.date?"active":""} onClick=${()=>setSelectedDate(d.date)}><strong>${d.isToday?"Today":d.label}</strong><span>${d.date}</span></button>`)}
      </div>

      <section className="module-grid" id="explore-section"><div className="section-kicker module-kicker"><span>FIVE SKY EXPERIENCES</span><span>SELECT TO EXPLORE</span></div>
        <button className=${"module-card "+(active==="sunrise"?"active":"")} onClick=${()=>setActive("sunrise")}>
          <div className="module-top"><span className="module-icon">🌅</span><span className="module-number">01 / MORNING</span></div>
          <div className="module-label">Sunrise colour potential</div>
          <div className="module-score">${day?.dawn?.colour??"—"}<small>/ 100</small></div>
          <div className="module-status">${scoreWord(day?.dawn?.colour??0)}</div>
          <div className="module-meter"><span style=${{width:(day?.dawn?.colour??0)+"%"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="sunset"?"active":"")} onClick=${()=>setActive("sunset")}>
          <div className="module-top"><span className="module-icon">🌇</span><span className="module-number">02 / EVENING</span></div>
          <div className="module-label">Sunset colour potential</div>
          <div className="module-score">${day?.dusk?.colour??"—"}<small>/ 100</small></div>
          <div className="module-status">${scoreWord(day?.dusk?.colour??0)}</div>
          <div className="module-meter"><span style=${{width:(day?.dusk?.colour??0)+"%"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="twilight"?"active":"")} onClick=${()=>setActive("twilight")}>
          <div className="module-top"><span className="module-icon">☾</span><span className="module-number">02 / TWILIGHT</span></div>
          <div className="module-label">Twilight & blue hour</div>
          <div className="module-score">${day?.dusk.confidence??"—"}<small>% data confidence</small></div>
          <div className="module-status">Blue-hour times calculated astronomically</div>
          <div className="module-meter"><span style=${{width:(day?.dusk.confidence??0)+"%",background:"var(--blue)"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="moonlit"?"active":"")} onClick=${()=>setActive("moonlit")}>
          <div className="module-top"><span className="module-icon">☾</span><span className="module-number">03 / MOONLIGHT</span></div>
          <div className="module-label">Moonlit cloudscape · viewing potential</div>
          <div className="module-score">${moonlit?.score??"—"}<small>/ 100</small></div>
          <div className="module-status">${moonlit?.label||"No estimate yet"}</div>
          <div className="module-meter"><span style=${{width:(moonlit?.score??0)+"%",background:"var(--blue)"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="halo"?"active":"")} onClick=${()=>setActive("halo")}>
          <div className="module-top"><span className="module-icon">◎</span><span className="module-number">04 / LUNAR OPTICS</span></div>
          <div className="module-label">22° lunar halo · viewing potential</div>
          <div className="module-score">${halo?.score??"—"}<small>/ 100</small></div>
          <div className="module-status">${halo?.label||"No estimate yet"}</div>
          <div className="module-meter"><span style=${{width:(halo?.score??0)+"%",background:"var(--pink)"}}></span></div>
        </button>
      </section>

      <section className="content-panel" id="explore-details">
        ${active==="moonlit"?html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 03 · Moonlight & cloud texture</div><h2>Moonlit cloudscape watch</h2><p>Look for a bright Moon illuminating broken layers of cloud. Mid-level cloud cover can indicate texture, but cannot identify altocumulus by itself.</p></div>
            <div className="confidence">${moonlit?.confidence??0}% data confidence · not event probability</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Most favourable sampled moment</h3>
              <div className="big-times">
                <div className="time-block"><span>Local time</span><strong>${localTime(moonlit?.bestTime)}</strong></div>
                <div className="time-block"><span>Moon altitude</span><strong>${moonlit?.moonAltitude==null?"—":moonlit.moonAltitude+"°"}</strong></div>
              </div>
              <div className="metrics">
                <div className="metric"><span>Moon phase</span><strong>${moonlit?.phase||"—"}</strong><small>${(moonlit?.illumination??0)+"% illuminated"}</small></div>
                <div className="metric"><span>Moonlight</span><strong>${moonlit?.moonlightScore??0}/100</strong><small>Brightness contribution</small></div>
                <div className="metric"><span>Mid-level cloud</span><strong>${cap(moonlit?.clouds?.mid)}</strong><small>Texture proxy · not cloud type</small></div>
                <div className="metric"><span>Low-cloud obstruction</span><strong>${cap(moonlit?.clouds?.low)}</strong><small>Lower can mean clearer Moon</small></div>
              </div>
            </div>
            <div className="detail-card"><h3>Signals behind this estimate</h3><div className="reason-list">${(moonlit?.clouds?cloudReasons(moonlit.clouds):["Moon altitude and cloud data are not sufficient to estimate tonight's conditions."]).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div></div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Moonlit cloudscape</span><strong>${moonlit?.score??0}/100</strong><small>${moonlit?.label||"—"}</small></div>
            <div className="metric"><span>Mid-cloud texture signal</span><strong>${moonlit?.midTextureScore==null?"Unknown":moonlit.midTextureScore+"/100"}</strong><small>Forecast cover proxy</small></div>
            <div className="metric"><span>Moon altitude</span><strong>${moonlit?.moonAltitude==null?"—":moonlit.moonAltitude+"°"}</strong><small>Above local horizon</small></div>
            <div className="metric"><span>Viewing confidence</span><strong>${moonlit?.confidence??0}%</strong><small>Input completeness and proxy penalty</small></div>
          </div>
          <div className="note"><span className="pill warn">Important limitation</span><br/>${moonlit?.caveat||"Cloud species, thickness and movement are not directly forecast here."}</div>
        `:active==="sun"?html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 01 · Solar colour</div><h2>${locName} · ${day?.label}</h2><p>Separate estimates for direct Sun visibility and colour potential. Colour can still develop after the solar disc disappears.</p></div>
            <div className="confidence">${day?.dusk.confidence??0}% confidence estimate</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Sunrise and sunset · local time</h3>
              <div className="big-times">
                <div className="time-block sunrise"><span>Sunrise</span><strong>${localTime(day?.sunrise)}</strong></div>
                <div className="time-block sunset"><span>Sunset</span><strong>${fmtTime(day?.sunset)}</strong></div>
              </div>
            </div>
            <div className="detail-card">
              <h3>What the atmosphere suggests · sunset</h3>
              <div className="reason-list">${cloudReasons(day?.conditions.evening).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div>
            </div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Sun visibility</span><strong>${day?.dusk.visibility+"/100"}</strong><small>Horizon obstruction proxy</small></div>
            <div className="metric"><span>Colour potential</span><strong>${day?.dusk.colour+"/100"}</strong><small>Golden · pink · peach</small></div>
            <div className="metric"><span>Afterglow potential</span><strong>${day?.dusk.afterglow+"/100"}</strong><small>Post-sunset colour</small></div>
            <div className="metric"><span>Dawn colour</span><strong>${day?.dawn.colour+"/100"}</strong><small>Eastern-sky estimate</small></div>
          </div>
          <button className="score-explain-link" onClick=${()=>setNavSection("scores")}>How were these scores calculated? <span>Explore the scoring method →</span></button>
          <div className="note">Confidence estimates are conservative and rule-based, not statistically calibrated. The current model samples forecast cloud layers at the location, not a full east/west horizon scan. Local terrain, distant cloud banks and aerosol optical depth can materially change the actual view. Treat this as a planning signal, not a guaranteed colourful sunset.</div>
          <div className="detail-card forecast-provenance">
            <h3>Forecast provenance · ${data?.scoring?.version||"legacy model"}</h3>
            <p>Requested station: ${data?.provenance?.requested?.latitude?.toFixed?.(4)??"—"}°, ${data?.provenance?.requested?.longitude?.toFixed?.(4)??"—"}° · ${data?.provenance?.requested?.elevation_m??"—"} m</p>
            <p>Open-Meteo grid: ${data?.provenance?.providerGrid?.latitude?.toFixed?.(4)??"—"}°, ${data?.provenance?.providerGrid?.longitude?.toFixed?.(4)??"—"}° · ${data?.provenance?.providerGrid?.elevation_m??"—"} m</p>
            <p>Model: ${data?.provenance?.model||"Provider model not specified"} · Generated: ${data?.generatedAt?fmtDateTime(data.generatedAt):"—"}</p>
            <p>${data?.scoring?.note||"Scoring methodology metadata unavailable."}</p>
          </div>
        `:active==="twilight"?html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 02 · Light transitions</div><h2>Twilight and blue hour</h2><p>Solar timing is calculated from location and date. The visual blue-hour window is an operational photographic definition.</p></div>
            <div className="confidence">${day?.dusk.confidence??0}% confidence estimate</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card"><h3>Morning transitions</h3><div className="timeline">
              <div className="timepoint"><span>Astro begins</span><strong>${localTime(twilight?.morning.astro)}</strong><small>−18°</small></div>
              <div className="timepoint"><span>Nautical</span><strong>${localTime(twilight?.morning.nautical)}</strong><small>−12°</small></div>
              <div className="timepoint"><span>Civil</span><strong>${localTime(twilight?.morning.civil)}</strong><small>−6°</small></div>
              <div className="timepoint"><span>Blue hour</span><strong>${localTime(twilight?.morning.blueStart)}–${localTime(twilight?.morning.blueEnd)}</strong><small>−6° to −4°</small></div>
              <div className="timepoint"><span>Sunrise</span><strong>${localTime(twilight?.morning.sunrise)}</strong><small>−0.833°</small></div>
            </div></div>
            <div className="detail-card"><h3>Evening transitions</h3><div className="timeline">
              <div className="timepoint"><span>Golden starts</span><strong>${localTime(twilight?.evening.goldenStart)}</strong><small>+6°</small></div>
              <div className="timepoint"><span>Sunset</span><strong>${localTime(twilight?.evening.sunset)}</strong><small>−0.833°</small></div>
              <div className="timepoint"><span>Blue hour</span><strong>${localTime(twilight?.evening.blueStart)}–${localTime(twilight?.evening.blueEnd)}</strong><small>−4° to −6°</small></div>
              <div className="timepoint"><span>Nautical ends</span><strong>${localTime(twilight?.evening.nauticalEnd)}</strong><small>−12°</small></div>
              <div className="timepoint"><span>Astro ends</span><strong>${localTime(twilight?.evening.astroEnd)}</strong><small>−18°</small></div>
            </div></div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Civil twilight</span><strong>0° → −6°</strong><small>Sun below horizon</small></div>
            <div className="metric"><span>Nautical twilight</span><strong>−6° → −12°</strong><small>Horizon often visible at sea</small></div>
            <div className="metric"><span>Astronomical</span><strong>−12° → −18°</strong><small>Dark-sky transition</small></div>
            <div className="metric"><span>Blue hour</span><strong>−6° ↔ −4°</strong><small>Skywatch definition</small></div>
          </div>
          <div className="note">Golden hour is shown as the interval while the Sun is between +6° and the horizon. Blue hour is not a formal astronomical twilight class; cameras, humidity, aerosols and the local horizon shift its perceived start and end.</div>
        `:html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 03 · Ice-crystal optics</div><h2>Tonight's lunar halo watch</h2><p>Conditions for a possible 22° halo around the Moon. This is distinct from a lunar corona, which forms by diffraction in much smaller cloud droplets or particles.</p></div>
            <div className="confidence">${halo?.confidence??0}% data confidence · not event probability</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Most favourable sampled moment</h3>
              <div className="big-times">
                <div className="time-block"><span>Local time</span><strong>${localTime(halo?.bestTime)}</strong></div>
                <div className="time-block"><span>Moon altitude</span><strong>${halo?.moonAltitude==null?"—":halo.moonAltitude+"°"}</strong></div>
              </div>
              <div className="metrics">
                <div className="metric"><span>Moon phase</span><strong>${halo?.phase||"—"}</strong><small>${(halo?.illumination??0)+"% illuminated"}</small></div>
                <div className="metric"><span>Atmospheric formation</span><strong>${(halo?.formationScore??0)+"/100"}</strong><small>Cloud and altitude setup</small></div>
                <div className="metric"><span>Moonlight contribution</span><strong>${(halo?.moonlightFactor??0)+"/100"}</strong><small>Visibility-limiting factor</small></div>
                <div className="metric"><span>High cloud</span><strong>${cap(halo?.clouds?.high)}</strong><small>Possible ice-cloud proxy</small></div>
              </div>
            </div>
            <div className="detail-card"><h3>Signals behind this estimate</h3><div className="reason-list">${(halo?.clouds?cloudReasons(halo.clouds):["Moon altitude and cloud data are not sufficient to estimate tonight's viewing conditions."]).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div></div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Halo conditions</span><strong>${(halo?.score??0)+"/100"}</strong><small>${halo?.label||"—"}</small></div>
            <div className="metric"><span>Moon visibility</span><strong>${halo?.moonAltitude!=null&&halo.moonAltitude>10?"Possible":"Unfavourable"}</strong><small>Altitude-based estimate</small></div>
            <div className="metric"><span>Cloud phase</span><strong>Unknown</strong><small>No direct ice-phase data</small></div>
            <div className="metric"><span>Optical thickness</span><strong>Unknown</strong><small>Not supplied by provider</small></div>
          </div>
          <div className="note"><span className="pill warn">How to read this score</span><br/>The viewing score combines cloud/altitude conditions with available moonlight. A halo can form around a crescent Moon, but it will be dimmer and harder to see. ${halo?.caveat}</div>
        `}
      </section>
    
`:null}
<div className="today-phenomena">
<button onClick=${()=>setNavSection("sunrise")}>Open sunrise forecast ↗</button>
<button onClick=${()=>setNavSection("sunset")}>Open sunset forecast ↗</button>
<button onClick=${()=>setNavSection("explore")}>Twilight and lunar halo ↗</button>
</div>

<section className="skywatch-manifesto" aria-label="The Skywatch philosophy">
  <div className="manifesto-orbit" aria-hidden="true"><span className="manifesto-sun"></span><span className="manifesto-moon"></span></div>
  <div className="manifesto-copy">
    <div className="eyebrow">A REASON TO LOOK UP</div>
    <h1>Chase the Sun. Follow the Moon.<br/><em>Find your connection to nature.</em></h1>
    <p>Wake up for the first light. Follow the Moon through passing clouds. Notice the colours, the quiet transitions, and the extraordinary moments above us. Skywatch helps you know when to look and where to go — so you can step outside and experience them for yourself.</p>
    <span className="manifesto-signoff">LOOK UP. THE SKY IS ALWAYS CHANGING.</span>
  </div>
</section>
</section>
<section className="app-screen ${navSection==="sunrise"?"screen-active":"screen-hidden"}" id="screen-sunrise">
<section className="screen-detail">
<div className="screen-title"><span className="eyebrow">MORNING OBSERVATORY</span><h1>Sunrise</h1><p>Eastern horizon · ${locName}</p></div>
<div className="event-feature sunrise-feature"><div><span>LOCAL SUNRISE</span><strong>${localTime(day?.sunrise)}</strong></div><div><span>COLOUR POTENTIAL</span><strong>${day?.dawn?.colour??"—"}/100</strong></div></div>
<div className="detail-card"><h3>Morning atmosphere</h3><p>Sun visibility: ${day?.dawn?.visibility??"—"}/100 · Confidence: ${day?.dawn?.confidence??"—"}%</p><p>${cloudReasons(day?.conditions?.morning).join(" · ")}</p></div>
<div className="detail-card"><h3>Observation window</h3><p>Blue hour: ${localTime(twilight?.morning?.blueStart)} · Sunrise: ${localTime(day?.sunrise)} · Golden hour ends: ${localTime(twilight?.morning?.goldenEnd)}</p></div>
<p className="note">Experimental potential estimates, not calibrated probabilities.</p>
</section></section>
<section className="app-screen ${navSection==="sunset"?"screen-active":"screen-hidden"}" id="screen-sunset">
<section className="screen-detail">
<div className="screen-title"><span className="eyebrow">EVENING OBSERVATORY</span><h1>Sunset</h1><p>Western horizon · ${locName}</p></div>
<div className="event-feature sunset-feature"><div><span>LOCAL SUNSET</span><strong>${localTime(day?.sunset)}</strong></div><div><span>COLOUR POTENTIAL</span><strong>${day?.dusk?.colour??"—"}/100</strong></div></div>
<div className="detail-card"><h3>Evening atmosphere</h3><p>Sun visibility: ${day?.dusk?.visibility??"—"}/100 · Afterglow: ${day?.dusk?.afterglow??"—"}/100</p><p>${cloudReasons(day?.conditions?.evening).join(" · ")}</p></div>
<div className="detail-card"><h3>Observation window</h3><p>Golden hour: ${localTime(twilight?.evening?.goldenStart)} · Sunset: ${localTime(day?.sunset)} · Blue hour: ${localTime(twilight?.evening?.blueStart)}–${localTime(twilight?.evening?.blueEnd)}</p></div>
<p className="note">Experimental potential estimates, not calibrated probabilities.</p>
</section></section>
<section className="app-screen ${navSection==="discover"?"screen-active":"screen-hidden"}" id="screen-discover">    <section className="discover-screen" aria-label="Regional sky discovery">
      <div className="discover-hero">
        <div className="eyebrow">SKYWATCH DISCOVER / REGIONAL INTELLIGENCE</div>
        <h1>Find the sky.<br/><em>Choose the view.</em></h1>
        <p>Compare the places you follow and find the most promising viewpoint for the light you want to photograph.</p>
        <div className="discover-controls">
          <label>SKY EXPERIENCE / RANKING <select value=${discoverTarget} onChange=${e=>setDiscoverTarget(e.target.value)}>
            <optgroup label="Sunrise · eastern horizon"><option value="sunrise-colour">Morning sky colour</option><option value="sunrise-visibility">Direct Sun visibility</option></optgroup>
            <optgroup label="Sunset · western horizon"><option value="sunset-colour">Evening sky colour</option><option value="sunset-afterglow">Afterglow potential</option><option value="sunset-visibility">Direct Sun visibility</option></optgroup>
          </select></label>
        </div>
      </div>
      <div className="discover-summary"><span className="eyebrow">YOUR LOCATION SHORTLIST</span><strong>${discoverRanked.length} places compared</strong><small>Rankings use each saved location's forecast. They are heuristic potential scores, not calibrated success probabilities.</small></div>
      <div className="discover-list">
        ${discoverRanked.map((item,index)=>html`
          <article className="discover-card" key=${item.loc.id}>
            <div className="discover-thumb">${item.photo?.url?html`<img src=${item.photo.url} alt=${"Photograph of "+item.loc.name} loading="lazy"/>`:html`<span>☼</span>`}<small>${String(index+1).padStart(2,"0")}</small></div>
            <div className="discover-main">
              <div className="discover-place-head"><div><h3>${item.loc.name}</h3><p>${item.loc.subtitle||Number(item.loc.latitude).toFixed(3)+", "+Number(item.loc.longitude).toFixed(3)}</p></div><span className="discover-score">${item.score}<small>/100</small></span></div>
              <div className="discover-track"><i style=${{width:item.score+"%"}}></i></div>
              <div className="discover-reason">${item.reason}</div>
              <div className="discover-meta"><span>${item.label}</span><span>${discoverIsSunrise?"Sunrise":"Sunset"} ${item.eventTime?localTime(item.eventTime):"—"}</span><span>${item.confidence}</span></div>
            </div>
            <button className="discover-open" onClick=${()=>{setLocation(item.loc.id);setNavSection("today");document.querySelector(".sky-canvas")?.scrollIntoView({behavior:"smooth"});}}>View forecast ↗</button>
          </article>`)}
        ${discoverRanked.length===0?html`<div className="discover-empty">Add a few locations to start comparing regional sky conditions.</div>`:null}
      </div>
      
      <div className="photo-import">
        <div className="eyebrow">BUILD YOUR VIEWPOINT LIBRARY</div>
        <h2>Add a place from a photograph</h2>
        <p>Choose a photo. Skywatch reads its GPS and capture details on your device, then saves an optimized photograph with the viewpoint so it can appear in your recommendations.</p>
        <label className="photo-drop">
          <input type="file" accept="image/*" onChange=${handlePhotoSelect}/>
          <span className="photo-drop-icon">＋</span><strong>Choose photo</strong><small>Original camera photos work best. Shared or edited copies may have location data removed.</small>
        </label>
        ${photoBusy?html`<p className="photo-feedback">Reading photo…</p>`:null}
        ${photoError?html`<p className="photo-feedback">${photoError}</p>`:null}
        ${photoMeta?html`
          <div className="photo-review">
            <img src=${photoMeta.preview} alt="Selected photograph preview"/>
            <div className="photo-review-data">
              <strong>${photoMeta.filename}</strong>
              <span>${photoMeta.captureTime||"Capture time not available"}</span>
              <span>${photoMeta.latitude!=null?photoMeta.latitude.toFixed(5)+", "+photoMeta.longitude.toFixed(5):"Location not attached yet"}</span>
              <span>${photoMeta.placeLabel||photoMeta.camera||"Camera details unavailable"}</span>
            </div>
            ${photoMeta.latitude==null?html`
              <div className="photo-location-recovery">
                <strong>Where was this photo taken?</strong>
                <div className="photo-place-search"><input value=${photoPlaceQuery} onChange=${e=>setPhotoPlaceQuery(e.target.value)} onKeyDown=${e=>{if(e.key==="Enter")searchPhotoPlace();}} placeholder="Search town, beach, hill or landmark"/><button onClick=${searchPhotoPlace} disabled=${photoPlaceBusy||photoPlaceQuery.trim().length<2}>${photoPlaceBusy?"…":"Find place"}</button></div>
                ${photoPlaceResults.map((place,i)=>html`<button className="photo-place-result" key=${i} onClick=${()=>choosePhotoPlace(place)}>${place.display} <span>Use this place →</span></button>`)}
                <button className="photo-device-location" onClick=${useDeviceLocation} disabled=${photoPlaceBusy}>◎ Use my device location</button>
              </div>`:null}
            <div className="photo-confirm">
              <label>NAME THIS VIEWPOINT<input value=${photoName} onChange=${e=>setPhotoName(e.target.value)} placeholder="e.g. Hilltop sunset point"/></label>
              <label>BEST VIEWING DIRECTION<select value=${photoDirection} onChange=${e=>setPhotoDirection(e.target.value)}><option value="unknown">Not sure</option><option value="east">East · sunrise</option><option value="west">West · sunset / afterglow</option><option value="north">North</option><option value="south">South</option></select></label>
              <button disabled=${photoSaving||photoMeta.latitude==null||!photoName.trim()} onClick=${savePhotoViewpoint}>${photoSaving?"Saving…":"Add viewpoint"}</button>
              <button className="photo-cancel" onClick=${clearPhoto}>Cancel</button>
            </div>
          </div>`:null}
      </div>
<div className="discover-note">Privacy: EXIF metadata is read in your browser. Skywatch stores an optimized JPEG in private project storage and keeps its metadata with the saved viewpoint. Images are served through expiring signed URLs.</div>
    </section>

</section>
<section className="app-screen ${navSection==="places"?"screen-active":"screen-hidden"}" id="screen-places">    ${(showLocations||navSection==="places")?html`
      <section className="locations-screen observatory-locations" aria-label="Location management">
        <div className="locations-heading">
          <div><div className="eyebrow">FIELD OBSERVATORY / STATIONS</div><h2>Your observing locations</h2><p>Choose where Skywatch looks at the sky. Each station keeps its own coordinates, elevation and local time.</p></div>
          <button className="location-close" onClick=${()=>{setShowLocations(false);setLocationFormOpen(false);}}>Close ×</button>
        </div>
        <div className="location-toolbar">
          <div className="location-count"><strong>${locations.filter(x=>!x.is_archived).length}</strong><span>ACTIVE STATIONS</span><i>·</i><strong>${locations.filter(x=>x.is_favourite&&!x.is_archived).length}</strong><span>FAVOURITES</span></div>
          <span className="location-catalogue-note">SHARED CATALOGUE · SAVE PLACES TO YOUR ACCOUNT</span>
        </div>
        <div className="location-search">
          <div><span className="eyebrow">FIND A PLACE</span><p>Type to see live results. Select a place to add it directly to your stations.</p></div>
          <div className="location-search-input"><input aria-label="Search places" placeholder="Start typing a town, city or landmark…" value=${locationQuery} onChange=${e=>setLocationQuery(e.target.value)}/><span className="location-search-status">${locationSearching?"Searching…":locationQuery.trim().length>=2?"LIVE SEARCH":"TYPE TO SEARCH"}</span></div>
          ${locationSearchError?html`<p className="location-feedback">${locationSearchError}</p>`:null}
          ${locationResults.length?html`<div className="location-search-results">${locationResults.map((place,i)=>html`<button key=${place.id||i} disabled=${locationBusy} onClick=${()=>chooseSearchResult(place)}><strong>${place.name}</strong><span>${place.display}</span><small>${Number(place.latitude).toFixed(4)}, ${Number(place.longitude).toFixed(4)} · ${place.timezone||"Timezone unavailable"}</small><em>${locationBusy?"ADDING…":"＋ ADD STATION"}</em></button>`)}</div>`:null}
        </div>
        <div className="locations-section-label"><span>YOUR STATIONS</span><span>SELECT A STATION TO OBSERVE FROM</span></div>
        <div className="saved-locations-list">
          ${locations.filter(loc=>!loc.is_archived).map(loc=>html`
            <article key=${loc.id} className=${"saved-location-card observatory-location-card "+(location===loc.id?"is-current":"")}>
              <div className="location-card-top"><div className="location-card-tags">${location===loc.id?html`<span className="location-tag tag-current">CURRENT STATION</span>`:null}${loc.is_primary?html`<span className="location-tag">PRIMARY</span>`:null}${loc.is_favourite?html`<span className="location-tag tag-favourite">★ FAVOURITE</span>`:null}</div>null</div>
              <h3>${loc.name}</h3><p className="location-subtitle">${loc.subtitle||"Saved observation location"}</p>
              <div className="location-coordinates"><span>LAT <strong>${Number(loc.latitude).toFixed(4)}°</strong></span><span>LON <strong>${Number(loc.longitude).toFixed(4)}°</strong></span><span>ELEV <strong>${loc.elevation_m??0} m</strong></span></div>
              <div className="location-card-bottom"><span className="location-zone">${loc.timezone||"Timezone not set"} · ${loc.coordinates_verified?"Coordinates verified":"Approximate coordinates"}</span><div className="location-card-actions">
                ${location!==loc.id?html`<button className="location-use" disabled=${locationBusy} onClick=${()=>{setLocation(loc.id);setShowLocations(false);}}>Observe here</button>`:html`<span className="location-active-label">Observing here ✓</span>`}
                null
              </div></div>
            </article>`)}
        </div>
        <div className="archived-locations">
          <button className="archive-toggle" onClick=${()=>setShowArchivedLocations(!showArchivedLocations)}>${showArchivedLocations?"Hide":"Show"} archived locations (${locations.filter(x=>x.is_archived).length})</button>
          ${showArchivedLocations?html`<div className="archived-list">${locations.filter(x=>x.is_archived).map(loc=>html`<div key=${loc.id}><span><strong>${loc.name}</strong><small>${loc.subtitle||"Archived station"}</small></span><button disabled=${locationBusy} onClick=${()=>locationAction(loc.id,"restore")}>Restore</button></div>`)}</div>`:null}
        </div>
        ${locationFormOpen?html`
          <div className="location-editor observatory-location-editor">
            <div className="editor-heading"><div><div className="eyebrow">STATION CONFIGURATION</div><h3>${editingLocation?"Edit station":"Add an observing station"}</h3><p>Coordinates drive the forecast, solar and lunar calculations, and event times.</p></div><button onClick=${()=>{setLocationFormOpen(false);setEditingLocation(null);}}>Cancel</button></div>
            <div className="location-form-grid">
              <label>Station name<input placeholder="e.g. Peruvanmala" value=${locationForm.name} onChange=${e=>setLocationForm({...locationForm,name:e.target.value})}/></label>
              <label>Area / region<input placeholder="e.g. Thrissur, Kerala" value=${locationForm.subtitle} onChange=${e=>setLocationForm({...locationForm,subtitle:e.target.value})}/></label>
              <label>Latitude<input type="number" step="any" min="-90" max="90" placeholder="10.6250" value=${locationForm.latitude} onChange=${e=>setLocationForm({...locationForm,latitude:e.target.value,coordinates_verified:false})}/></label>
              <label>Longitude<input type="number" step="any" min="-180" max="180" placeholder="76.2167" value=${locationForm.longitude} onChange=${e=>setLocationForm({...locationForm,longitude:e.target.value,coordinates_verified:false})}/></label>
              <label>Elevation (metres)<input type="number" min="-500" max="9000" value=${locationForm.elevation_m} onChange=${e=>setLocationForm({...locationForm,elevation_m:e.target.value})}/></label>
              <label>Time zone (IANA)<input placeholder="Asia/Kolkata" value=${locationForm.timezone} onChange=${e=>setLocationForm({...locationForm,timezone:e.target.value})}/></label>
              <label className="location-notes-field">Observation notes<textarea placeholder="Horizon direction, obstructions, favourite viewpoints…" value=${locationForm.observation_notes} onChange=${e=>setLocationForm({...locationForm,observation_notes:e.target.value})}/></label>
            </div>
            <div className="location-form-options">
              <label><input type="checkbox" checked=${locationForm.is_favourite} onChange=${e=>setLocationForm({...locationForm,is_favourite:e.target.checked})}/> Favourite station</label>
              <label><input type="checkbox" checked=${locationForm.is_primary} onChange=${e=>setLocationForm({...locationForm,is_primary:e.target.checked})}/> Make primary</label>
              <label><input type="checkbox" checked=${locationForm.coordinates_verified} onChange=${e=>setLocationForm({...locationForm,coordinates_verified:e.target.checked})}/> I have verified these coordinates</label>
            </div>
            <div className="location-editor-footer"><p>${locationMessage||"Please verify the pin coordinates before relying on precise event times."}</p><button disabled=${locationBusy||!locationForm.name.trim()||!locationForm.latitude||!locationForm.longitude} onClick=${saveLocation}>${locationBusy?"Saving…":editingLocation?"Save station":"Save location"}</button></div>
          </div>`:null}
        ${locationMessage&&!locationFormOpen?html`<p className="location-feedback">${locationMessage}</p>`:null}
      </section>`:null}</section>
<section className="app-screen ${navSection==="journal"?"screen-active":"screen-hidden"}" id="screen-journal">    <section className="content-panel journal" id="journal-section"><div className="journal-heading"><div className="eyebrow">PERSONAL FIELD ARCHIVE</div><h2>What did the sky actually do?</h2><p>Predictions are only useful when compared with what you observe.</p></div>
      <div className="journal-intro"><div className="eyebrow">Field notes · Prediction versus observation</div><h2>Build your sky archive.</h2><p>Record what appeared in the sky. These observations will become the ground truth for evaluating and improving Skywatch's simple scoring rules over time.</p><span className="pill">Latest ${observations.length} entries shown</span>
        <div className="observation-list">
          ${observations.slice(0,5).map(o=>html`<div className="observation" key=${o.id}><div><strong>${locations.find(x=>x.id===o.location)?.name||o.location} · ${labelFor(o.phenomenon)}</strong><p>${"★".repeat(o.rating)}${"☆".repeat(5-o.rating)} ${o.notes||"No notes added"}</p></div><time>${fmtDateTime(o.observed_at)}</time></div>`)}
          ${observations.length===0?html`<div className="observation"><div><strong>No observations yet</strong><p>Your first field note will appear here.</p></div></div>`:null}
        </div>
      </div>
      <div>
        <div className="form-grid">
          <div className="field"><label>Phenomenon</label><select value=${phenomenon} onChange=${e=>setPhenomenon(e.target.value)}><option value="sunrise_sunset">Sunrise / sunset</option><option value="twilight">Twilight / blue hour</option><option value="moonlit_cloudscape">Moonlit cloudscape</option><option value="lunar_halo">Lunar halo</option></select></div>
          <div className="field"><label>Location</label><select value=${location} onChange=${e=>setLocation(e.target.value)}>${locations.filter(x=>!x.is_archived).map(x=>html`<option value=${x.id}>${x.name}</option>`)}</select></div>
          <div className="field full"><label>Observed quality · 1 poor to 5 exceptional</label><div className="rating">${[1,2,3,4,5].map(n=>html`<button type="button" className=${rating===n?"selected":""} onClick=${()=>setRating(n)}>${n} ★</button>`)}</div></div>
          <div className="field full"><label>What did you observe?</label><textarea value=${notes} onChange=${e=>setNotes(e.target.value)} placeholder="Cloud shape, colour, halo clarity, duration, direction…"></textarea></div>
          <div className="field full"><button className="save-button" disabled=${saving} onClick=${saveObservation}>${saving?"Saving…":"Save field observation"}</button>${message?html`<div className="form-message">${message}</div>`:null}</div>
        </div>
      </div>
    </section>

</section>
<section className="app-screen ${navSection==="explore"?"screen-active":"screen-hidden"}" id="screen-explore"><section className="next-events" id="timeline-section"><div className="section-kicker"><span>NEXT SKY EVENTS</span><span>LOCAL TIME · ${data?.timezone||"Asia/Kolkata"}</span></div><div className="event-row"><article className="event-item event-sunset"><div className="event-icon">☼</div><div><span>Sunset</span><strong>${localTime(day?.sunset)}</strong><small>Colour & afterglow window</small></div><b>01</b></article><article className="event-item event-blue"><div className="event-icon">◒</div><div><span>Blue hour</span><strong>${localTime(twilight?.evening.blueStart)}</strong><small>Twilight photography</small></div><b>02</b></article><article className="event-item event-moon"><div className="event-icon">☾</div><div><span>Lunar halo watch</span><strong>${localTime(halo?.bestTime)}</strong><small>${halo?.label||"No estimate"}</small></div><b>03</b></article></div></section>
      <div className="date-strip">
        ${forecastDays.map(d=>html`<button key=${d.date} className=${selectedDate===d.date?"active":""} onClick=${()=>setSelectedDate(d.date)}><strong>${d.isToday?"Today":d.label}</strong><span>${d.date}</span></button>`)}
      </div>

      <section className="module-grid" id="explore-section"><div className="section-kicker module-kicker"><span>THE THREE PHENOMENA</span><span>SELECT TO EXPLORE</span></div>
        <button className=${"module-card "+(active==="sun"?"active":"")} onClick=${()=>setActive("sun")}>
          <div className="module-top"><span className="module-icon">◉</span><span className="module-number">01 / SOLAR</span></div>
          <div className="module-label">Sunrise & sunset colour</div>
          <div className="module-score">${day?.dusk.colour??"—"}<small>/ 100</small></div>
          <div className="module-status">${scoreWord(day?.dusk.colour??0)}</div>
          <div className="module-meter"><span style=${{width:(day?.dusk.colour??0)+"%"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="twilight"?"active":"")} onClick=${()=>setActive("twilight")}>
          <div className="module-top"><span className="module-icon">☾</span><span className="module-number">02 / TWILIGHT</span></div>
          <div className="module-label">Twilight & blue hour</div>
          <div className="module-score">${day?.dusk.confidence??"—"}<small>% data confidence</small></div>
          <div className="module-status">Blue-hour times calculated astronomically</div>
          <div className="module-meter"><span style=${{width:(day?.dusk.confidence??0)+"%",background:"var(--blue)"}}></span></div>
        </button>
        <button className=${"module-card "+(active==="halo"?"active":"")} onClick=${()=>setActive("halo")}>
          <div className="module-top"><span className="module-icon">◎</span><span className="module-number">03 / LUNAR OPTICS</span></div>
          <div className="module-label">22° lunar halo · viewing potential</div>
          <div className="module-score">${halo?.score??"—"}<small>/ 100</small></div>
          <div className="module-status">${halo?.label||"No estimate yet"}</div>
          <div className="module-meter"><span style=${{width:(halo?.score??0)+"%",background:"var(--pink)"}}></span></div>
        </button>
      </section>

      <section className="content-panel" id="explore-details">
        ${active==="sunrise"?html`
          <div className="panel-heading"><div><div className="eyebrow">Module 01 · Eastern horizon</div><h2>${locName} · Sunrise · ${day?.label}</h2><p>Morning colour and eastern-horizon visibility, calculated from morning atmospheric conditions.</p></div><div className="confidence">${day?.dawn?.confidence??0}% confidence estimate</div></div>
          <div className="detail-grid">
            <div className="detail-card"><h3>Morning observation window</h3><div className="big-times"><div className="time-block sunrise"><span>Sunrise · local time</span><strong>${localTime(day?.sunrise)}</strong></div><div className="time-block"><span>Blue hour begins</span><strong>${localTime(twilight?.morning?.blueStart)}</strong></div></div><div className="metrics"><div className="metric"><span>Colour potential</span><strong>${day?.dawn?.colour??0}/100</strong></div><div className="metric"><span>Sun visibility</span><strong>${day?.dawn?.visibility??0}/100</strong></div></div></div>
            <div className="detail-card"><h3>Morning atmospheric signals</h3><div className="reason-list">${cloudReasons(day?.conditions?.morning).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div></div>
          </div><div className="note">Sunrise is scored independently using morning forecast conditions. Evening cloud conditions do not affect this score.</div>
        `:active==="sunset"?html`
          <div className="panel-heading"><div><div className="eyebrow">Module 02 · Western horizon</div><h2>${locName} · Sunset · ${day?.label}</h2><p>Evening colour, direct Sun visibility and post-sunset afterglow, calculated from evening atmospheric conditions.</p></div><div className="confidence">${day?.dusk?.confidence??0}% confidence estimate</div></div>
          <div className="detail-grid">
            <div className="detail-card"><h3>Evening observation window</h3><div className="big-times"><div className="time-block sunset"><span>Sunset · local time</span><strong>${localTime(day?.sunset)}</strong></div><div className="time-block"><span>Golden hour begins</span><strong>${localTime(twilight?.evening?.goldenStart)}</strong></div></div><div className="metrics"><div className="metric"><span>Colour potential</span><strong>${day?.dusk?.colour??0}/100</strong></div><div className="metric"><span>Sun visibility</span><strong>${day?.dusk?.visibility??0}/100</strong></div><div className="metric"><span>Afterglow potential</span><strong>${day?.dusk?.afterglow??0}/100</strong></div></div></div>
            <div className="detail-card"><h3>Evening atmospheric signals</h3><div className="reason-list">${cloudReasons(day?.conditions?.evening).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div></div>
          </div><div className="note">This is a regional cloud-and-atmosphere estimate, not a live view of the western horizon. Local low-cloud banks, haze, cloud gaps and illumination can differ from the forecast grid; treat the score as a watch suggestion, not a promise.</div>        `:active==="twilight"?html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 02 · Light transitions</div><h2>Twilight and blue hour</h2><p>Solar timing is calculated from location and date. The visual blue-hour window is an operational photographic definition.</p></div>
            <div className="confidence">${day?.dusk.confidence??0}% confidence estimate</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card"><h3>Morning transitions</h3><div className="timeline">
              <div className="timepoint"><span>Astro begins</span><strong>${localTime(twilight?.morning.astro)}</strong><small>−18°</small></div>
              <div className="timepoint"><span>Nautical</span><strong>${localTime(twilight?.morning.nautical)}</strong><small>−12°</small></div>
              <div className="timepoint"><span>Civil</span><strong>${localTime(twilight?.morning.civil)}</strong><small>−6°</small></div>
              <div className="timepoint"><span>Blue hour</span><strong>${localTime(twilight?.morning.blueStart)}–${localTime(twilight?.morning.blueEnd)}</strong><small>−6° to −4°</small></div>
              <div className="timepoint"><span>Sunrise</span><strong>${localTime(twilight?.morning.sunrise)}</strong><small>−0.833°</small></div>
            </div></div>
            <div className="detail-card"><h3>Evening transitions</h3><div className="timeline">
              <div className="timepoint"><span>Golden starts</span><strong>${localTime(twilight?.evening.goldenStart)}</strong><small>+6°</small></div>
              <div className="timepoint"><span>Sunset</span><strong>${localTime(twilight?.evening.sunset)}</strong><small>−0.833°</small></div>
              <div className="timepoint"><span>Blue hour</span><strong>${localTime(twilight?.evening.blueStart)}–${localTime(twilight?.evening.blueEnd)}</strong><small>−4° to −6°</small></div>
              <div className="timepoint"><span>Nautical ends</span><strong>${localTime(twilight?.evening.nauticalEnd)}</strong><small>−12°</small></div>
              <div className="timepoint"><span>Astro ends</span><strong>${localTime(twilight?.evening.astroEnd)}</strong><small>−18°</small></div>
            </div></div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Civil twilight</span><strong>0° → −6°</strong><small>Sun below horizon</small></div>
            <div className="metric"><span>Nautical twilight</span><strong>−6° → −12°</strong><small>Horizon often visible at sea</small></div>
            <div className="metric"><span>Astronomical</span><strong>−12° → −18°</strong><small>Dark-sky transition</small></div>
            <div className="metric"><span>Blue hour</span><strong>−6° ↔ −4°</strong><small>Skywatch definition</small></div>
          </div>
          <div className="note">Golden hour is shown as the interval while the Sun is between +6° and the horizon. Blue hour is not a formal astronomical twilight class; cameras, humidity, aerosols and the local horizon shift its perceived start and end.</div>
        `:html`
          <div className="panel-heading">
            <div><div className="eyebrow">Module 03 · Ice-crystal optics</div><h2>Tonight's lunar halo watch</h2><p>Conditions for a possible 22° halo around the Moon. This is distinct from a lunar corona, which forms by diffraction in much smaller cloud droplets or particles.</p></div>
            <div className="confidence">${halo?.confidence??0}% data confidence · not event probability</div>
          </div>
          <div className="detail-grid">
            <div className="detail-card">
              <h3>Most favourable sampled moment</h3>
              <div className="big-times">
                <div className="time-block"><span>Local time</span><strong>${localTime(halo?.bestTime)}</strong></div>
                <div className="time-block"><span>Moon altitude</span><strong>${halo?.moonAltitude==null?"—":halo.moonAltitude+"°"}</strong></div>
              </div>
              <div className="metrics">
                <div className="metric"><span>Moon phase</span><strong>${halo?.phase||"—"}</strong><small>${(halo?.illumination??0)+"% illuminated"}</small></div>
                <div className="metric"><span>Atmospheric formation</span><strong>${(halo?.formationScore??0)+"/100"}</strong><small>Cloud and altitude setup</small></div>
                <div className="metric"><span>Moonlight contribution</span><strong>${(halo?.moonlightFactor??0)+"/100"}</strong><small>Visibility-limiting factor</small></div>
                <div className="metric"><span>High cloud</span><strong>${cap(halo?.clouds?.high)}</strong><small>Possible ice-cloud proxy</small></div>
              </div>
            </div>
            <div className="detail-card"><h3>Signals behind this estimate</h3><div className="reason-list">${(halo?.clouds?cloudReasons(halo.clouds):["Moon altitude and cloud data are not sufficient to estimate tonight's viewing conditions."]).map((x,i)=>html`<div className="reason" key=${i}><i className="reason-dot"></i><span>${x}</span></div>`)}</div></div>
          </div>
          <div className="metrics">
            <div className="metric"><span>Halo conditions</span><strong>${(halo?.score??0)+"/100"}</strong><small>${halo?.label||"—"}</small></div>
            <div className="metric"><span>Moon visibility</span><strong>${halo?.moonAltitude!=null&&halo.moonAltitude>10?"Possible":"Unfavourable"}</strong><small>Altitude-based estimate</small></div>
            <div className="metric"><span>Cloud phase</span><strong>Unknown</strong><small>No direct ice-phase data</small></div>
            <div className="metric"><span>Optical thickness</span><strong>Unknown</strong><small>Not supplied by provider</small></div>
          </div>
          <div className="note"><span className="pill warn">How to read this score</span><br/>The viewing score combines cloud/altitude conditions with available moonlight. A halo can form around a crescent Moon, but it will be dimmer and harder to see. ${halo?.caveat}</div>
        `}
      </section>
    </section>
    <footer className="footer">
      <div>SKYWATCH · ${locations.filter(x=>!x.is_archived).map(x=>x.name).join(" + ")}<br/>Solar calculations: compact NOAA-style approximation · Times in ${data?.timezone||"Asia/Kolkata"}</div>
      <div>Weather: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · CC BY 4.0<br/>Forecast scores are heuristic estimates, not official warnings.</div>
    </footer>
<section className=${"app-screen "+(navSection==="scores"?"screen-active":"screen-hidden")} id="screen-scores">
<section className="content-panel score-methodology">
<div className="journal-heading"><div className="eyebrow">OPEN METHODOLOGY / SCORE TRANSPARENCY</div><h2>How Skywatch calculates its scores</h2><p>Every score is an estimate built from forecast signals. Explore the ingredients, their influence and what the model cannot yet know.</p></div>
<div className="score-method-intro"><strong>${data?.scoring?.version||"Current scoring model"}</strong><span>Location: ${locName} · ${day?.label||"Selected forecast day"}</span><p>Scores are heuristic indicators of observing potential, not probabilities, guarantees or a measure of how beautiful the sky will be.</p></div>
<div className="score-method-block"><div className="eyebrow">01 / SUNSET COLOUR</div><h3>${day?.dusk?.colour??"—"}/100 · ${scoreWord(day?.dusk?.colour??0)}</h3><p>Estimates the opportunity for colourful illumination around sunset. Uses hourly samples at 45 minutes before, 15 minutes before and 15 minutes after sunset.</p><div className="score-weight-list">
<div><span>High cloud</span><b>27%</b><small>${cap(day?.conditions?.evening?.high)} · Potential illuminated cloud texture</small></div>
<div><span>Mid-level cloud</span><b>23%</b><small>${cap(day?.conditions?.evening?.mid)} · Cloud structure and colour-catching surfaces</small></div>
<div><span>Low cloud</span><b>12%</b><small>${cap(day?.conditions?.evening?.low)} · Can obstruct the sun and horizon</small></div>
<div><span>Modelled visibility</span><b>18%</b><small>${day?.conditions?.evening?.visibility!=null?(day.conditions.evening.visibility/1000).toFixed(1)+" km":"Unavailable"} · Regional clarity proxy</small></div>
<div><span>Precipitation probability</span><b>10%</b><small>${cap(day?.conditions?.evening?.precip)}</small></div>
<div><span>Relative humidity</span><b>10%</b><small>${cap(day?.conditions?.evening?.humidity)}</small></div></div><p className="score-caveat">Weights are normalized over available inputs. Missing inputs are omitted, not treated as zero.</p></div>
<div className="score-method-block"><div className="eyebrow">02 / POST-SUNSET AFTERGLOW</div><h3>${day?.dusk?.afterglow??"—"}/100 · ${scoreWord(day?.dusk?.afterglow??0)}</h3><p>Calculated separately from direct sun visibility. Uses hourly samples at 15, 45 and 75 minutes after sunset. Distant or higher clouds may remain illuminated after sunset.</p><div className="score-weight-list">
<div><span>High cloud</span><b>34%</b><small>${cap(day?.conditions?.evening?.high)} · Main potential surface for lingering illumination</small></div>
<div><span>Mid-level cloud</span><b>30%</b><small>${cap(day?.conditions?.evening?.mid)} · Important cloud structure contribution</small></div>
<div><span>Low cloud</span><b>8%</b><small>${cap(day?.conditions?.evening?.low)} · Soft modifier, not a direct-sunset veto</small></div>
<div><span>Modelled visibility</span><b>10%</b><small>${day?.conditions?.evening?.visibility!=null?(day.conditions.evening.visibility/1000).toFixed(1)+" km":"Unavailable"} · Modest clarity influence</small></div>
<div><span>Precipitation probability</span><b>10%</b><small>${cap(day?.conditions?.evening?.precip)}</small></div>
<div><span>Relative humidity</span><b>8%</b><small>${cap(day?.conditions?.evening?.humidity)}</small></div></div><p className="score-caveat">A good afterglow can still occur when low clouds hide the solar disc.</p></div>
<div className="score-method-block"><div className="eyebrow">03 / SUN VISIBILITY</div><h3>${day?.dusk?.visibility??"—"}/100</h3><p>Regional obstruction proxy: total cloud cover (45%) and low-cloud cover (55%). It is not a west-facing horizon scan.</p><div className="score-weight-list"><div><span>Total cloud cover</span><b>45%</b><small>${cap(day?.conditions?.evening?.total)}</small></div><div><span>Low cloud cover</span><b>55%</b><small>${cap(day?.conditions?.evening?.low)}</small></div></div></div>
<div className="score-method-block"><div className="eyebrow">04 / CONFIDENCE</div><h3>${day?.dusk?.confidence??"—"}% · Data confidence estimate</h3><p>Not the probability that a prediction will come true. It is a conservative rule-based indicator based on available forecast inputs, forecast lead time and known model limitations. It is not statistically calibrated.</p></div>
<div className="score-method-block"><div className="eyebrow">05 / WHAT THE MODEL CANNOT SEE YET</div><h3>Why reality can differ</h3><ul className="score-limit-list"><li>Exact cloud height, species, optical thickness and movement.</li><li>Local cloud banks on the eastern or western horizon.</li><li>Terrain, buildings, trees and the observer's viewing direction.</li><li>Detailed aerosol composition and reliable local haze measurements.</li><li>Cloud illumination and colour as they evolve minute by minute.</li></ul><p>Weather data is supplied by Open-Meteo. The forecast grid may differ from conditions at your exact observing point.</p></div>
<div className="score-method-footer"><strong>Help Skywatch learn from the real sky.</strong><p>Record what you observed in Journal — including when the sun was hidden but the afterglow was beautiful.</p><button className="save-button" onClick=${()=>setNavSection("journal")}>Open observation journal</button></div>
</section></section>
<section className=${"app-screen "+(navSection==="settings"?"screen-active":"screen-hidden")} id="screen-settings">
  <section className="content-panel account-settings">
    <div className="journal-heading"><div className="eyebrow">YOUR SKYWATCH ACCOUNT</div><h2>Settings & preferences</h2><p>Personalise the observing experience across your saved places.</p></div>
    ${account?html`
      <div className="settings-account-row"><div><span className="eyebrow">SIGNED IN AS</span><strong>${account.email||"Skywatch member"}</strong></div><button className="manage-locations-button" onClick=${signOut}>Sign out</button></div>
      <div className="settings-grid">
        <label className="field"><span>Preferred sky event</span><select value=${preferences.preferred_observation} onChange=${e=>setPreferences({...preferences,preferred_observation:e.target.value})}><option value="sunrise">Sunrise</option><option value="sunset">Sunset</option><option value="twilight">Twilight / blue hour</option><option value="moonlit_cloudscape">Moonlit cloudscape</option><option value="lunar_halo">Lunar halo</option></select></label>
        <label className="field"><span>Measurement units</span><select value=${preferences.units} onChange=${e=>setPreferences({...preferences,units:e.target.value})}><option value="metric">Metric (km, metres, °C)</option><option value="imperial">Imperial (miles, feet, °F)</option></select></label>
        <label className="field"><span>Timezone override (optional)</span><input value=${preferences.timezone_override} placeholder=${data?.timezone||"Asia/Kolkata"} onChange=${e=>setPreferences({...preferences,timezone_override:e.target.value})}/><small>Leave blank to use each observing location timezone.</small></label>
      </div>
      <button className="save-button" disabled=${preferencesBusy} onClick=${savePreferences}>${preferencesBusy?"Saving…":"Save preferences"}</button>
      ${preferencesMessage?html`<p className="form-message">${preferencesMessage}</p>`:null}
      <div className="settings-account-row"><div><span className="eyebrow">SAVED PLACES</span><strong>${bookmarks.length} places in your personal list</strong></div><button className="manage-locations-button" onClick=${()=>setNavSection("places")}>View places</button></div>
      <p className="settings-note">Your observations, saved places and uploaded photographs are associated with this account. Shared forecasts and the public location catalogue remain available without signing in.</p>
    `:html`<div className="account-empty"><h3>Your personal observatory starts here.</h3><p>Sign in to save places, keep a private field journal, upload sky photographs and sync your preferences.</p><button className="save-button" onClick=${()=>window.location.href="/login?next="+encodeURIComponent("/")}>Sign in / create account</button></div>`}
  </section>
</section>
<nav className="main-nav native-nav" aria-label="Main navigation">
<button className=${navSection==="today"?"nav-active":""} onClick=${()=>setNavSection("today")}><span className="nav-icon">⌂</span><span>Today</span></button>
<button className=${navSection==="discover"?"nav-active":""} onClick=${()=>setNavSection("discover")}><span className="nav-icon">◎</span><span>Discover</span></button>
<button className=${navSection==="places"?"nav-active":""} onClick=${()=>setNavSection("places")}><span className="nav-icon">⌖</span><span>Places</span></button>
<button className=${navSection==="journal"?"nav-active":""} onClick=${()=>setNavSection("journal")}><span className="nav-icon">▤</span><span>Journal</span></button>
<button className=${navSection==="scores"?"nav-active":""} onClick=${()=>setNavSection("scores")}><span className="nav-icon">∑</span><span>Scores</span></button>
<button className=${navSection==="settings"?"nav-active":""} onClick=${()=>setNavSection("settings")}><span className="nav-icon">⚙</span><span>Settings</span></button>
</nav>
  </main>`;
}

ReactDOM.createRoot(document.getElementById("root")).render(html`<${App}/>`);