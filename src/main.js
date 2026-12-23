import * as THREE from 'three';
import { Land, toLocal, distance, bearing } from './geo.js';
import { skyBodies, bodyDir, equatorialToLocal } from './astro.js';
import { newVoyage, loadVoyage, saveVoyage, clearVoyage, step, catchUp, catchUpGently, useStorageKey } from './voyage.js';
import { createShore } from './shore.js';
import { createAshore } from './ashore.js';
import { createAdaptiveResolution } from './adaptive-resolution.js';
import { createBackupPanel } from './backup-panel.js';
import { createQuietInterface } from './quiet-interface.js';
import { createSky, palette, LAYER_FAR, LAYER_NEAR } from './sky.js';
import {createFishing} from './fishing.js';
import {createMarineLife} from './marine-life.js';
import {oceanTemperature} from './fishing-ecology.js';
import { createOcean } from './ocean.js';
import { createIslands, createBirds } from './islands.js';
import { createCanoe, HULL_MASK } from './canoe.js';
import {createPaddlerHands} from './paddler-hands.js';
import {createPaddleFeedback,paddleDrive} from './paddle-feedback.js';
import { createRain } from './rain.js';
import {createSeaRain} from './sea-rain.js';
import { createLensRain } from './lens-rain.js';
import { createHullRain } from './hull-rain.js';
import { createWildlife } from './wildlife.js';
import {createMarineEncounters} from './marine-encounters.js';import {createWhaleWater} from './whale-water.js';import {flagUniforms} from './sa-flag.js';import {createPuzzleBook} from './puzzle-book.js';import {createFeedingBirds,FLOCK} from './feeding-birds.js';
import {createMeteors} from './meteors.js';
import {createWeatherFronts} from './weather-fronts.js';
import {createSkyOptics} from './sky-optics.js';
import {createExceptionalWaves} from './exceptional-waves.js';
import { createAudio } from './audio.js';
import { createEnvironmentPreview, previewWeather } from './environment-preview.js';
import { createRadio } from './radio.js';
import { createCompass } from './compass.js';
import { drawVoyageChart } from './landfall.js';
import { createMinimap } from './minimap.js';
import {createBoatReflections} from './boat-reflections.js';
import {createBoatWater} from './boat-water.js';
import { createSpray } from './spray.js';
import {createHullSpray} from './hull-spray.js';
import { createLog } from './log.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {loadMarineAssets,applyMarineDetails} from './marine-assets.js';
import {bakeMarineFoam} from './marine-foam.js';
import {createMarineLighting} from './marine-lighting.js';
import {createWorldArrival} from './world-arrival.js';
import {createBoatProps} from './boat-props.js';
import {createLiveWeather} from './live-weather.js';
import {skyTime,skyDescription} from './world-clock.js';
import {createEquipmentInspection,EQUIPMENT} from './equipment-inspection.js';
import {createGPS} from './gps.js';
import {createAnbernic} from './anbernic.js';
import {journeyWeather} from './weather-journey.js';
import {createVoyageGuidance} from './voyage-guidance.js';
import {createVoyageCamera,CAMERA_VIEWS} from './voyage-camera.js';
import {onceLoader,loadPackedJSON,loadPackedModel} from './asset-loading.js';
import {createBinoculars} from './binoculars.js';
import {createPlayerModes,createThrottle,actionFor,held as heldAction,helpFor} from './player-modes.js';
import {createDeckWalker,toCanoeLocal,HELM_EYE,EYE as STAND_EYE} from './deck-walker.js';
import {createUiShell} from './ui-shell.js';
import {createLaunchInstruments,defaultSwitches,radarEcho,SWITCHES,RADAR_RANGE_NM} from './launch-instruments.js';

THREE.ColorManagement.enabled = false;
const DEG = Math.PI / 180;
const params = new URLSearchParams(window.__pdStart || location.search); // a test page may choose the start
const PREVIEW = params.has('environment');
const DEBUG = params.has('debug') || PREVIEW;
let environment=null;
if (DEBUG) useStorageKey(PREVIEW?'pacific-drift-environment':'pacific-drift-debug'); // test runs never touch a player's real voyage
const $ = (id) => document.getElementById(id);
const BASE = import.meta.env.BASE_URL;

function fail(msg) {
  const el = $('fail');
  el.textContent = msg;
  el.hidden = false;
  throw new Error(msg);
}

/* ---------- Clock (debug can shift it) ---------- */
let timeShift = 0;
if (DEBUG && params.get('time')) {
  const t = Date.parse(params.get('time'));
  if (Number.isFinite(t)) timeShift = t - Date.now();
}
const now = () => Date.now() + timeShift;
// Reproducible visual QA controls never affect normal voyages.
if (DEBUG && params.has('sea')) {
  const speed = Math.max(0, Math.min(35, Number(params.get('sea')) || 0));
  window.__sea = { speed, swellH: speed / 5, precip: speed > 18 ? 0.7 : 0, cover: speed > 18 ? 0.85 : 0.25 };
}
if (DEBUG && params.has('view')) {
  const view = params.get('view').split(',').map(Number);
  if (view.length === 3 && view.every(Number.isFinite)) window.__cam = view;
}


/* ---------- Renderer ---------- */
const canvas = $('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fail('This browser could not start WebGL, which Pacific Drift needs. Try a current version of Chrome, Edge, Firefox or Safari.');
}
if (!renderer.capabilities.isWebGL2) fail('This browser lacks WebGL 2, which the clouds need. Try a current version of Chrome, Edge, Firefox or Safari.');
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const isTouch = window.matchMedia('(pointer: coarse)').matches;
const fullRatio = Math.min(window.devicePixelRatio || 1, isTouch ? 1.4 : 1.75);
renderer.setPixelRatio(fullRatio);
const resolution = createAdaptiveResolution({ max: fullRatio, min: Math.min(fullRatio, isTouch ? .7 : .8), onChange(ratio) { renderer.setPixelRatio(ratio); lensRain.resize(); rain.resize(); } });
renderer.setSize(window.innerWidth, window.innerHeight, false);

const scene = new THREE.Scene();
const aspect = window.innerWidth / window.innerHeight;
const camNear = new THREE.PerspectiveCamera(68, aspect, 0.08, 16000);
camNear.layers.set(LAYER_NEAR);
const camFar = new THREE.PerspectiveCamera(68, aspect, 30, 420000);
camFar.layers.set(LAYER_FAR);

const hemi = new THREE.HemisphereLight(0xffffff, 0x223344, 1);
hemi.layers.enableAll();
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffffff, 1);
sunLight.layers.enableAll();
scene.add(sunLight, sunLight.target);
sunLight.castShadow=true;sunLight.shadow.mapSize.set(isTouch?512:1024,isTouch?512:1024);
Object.assign(sunLight.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:130});sunLight.shadow.bias=-.0003;sunLight.shadow.normalBias=.025;sunLight.shadow.radius=2;
sunLight.shadow.camera.layers.enableAll();

const sky = createSky(renderer, scene, isTouch);
const marineLighting=createMarineLighting(renderer,sky,isTouch);
const ocean = createOcean(renderer, scene, sky.uniforms);
let marineAssets=null,marineBoat=null;
let boatProps=null,inspection=null,binoculars=null;
let pointerPosition=null,itemUnderPointer=null;
const marineReview={loaded:false,failed:[],materials:0};
const foamBake=bakeMarineFoam(renderer);
ocean.uniforms.tFoamDetail.value=foamBake.texture;
const loadSurfaceDetails=onceLoader(()=>loadMarineAssets(renderer,BASE).then(assets=>{
 marineAssets=assets;marineReview.loaded=true;marineReview.failed=assets.failures;
 if(assets.water){ocean.uniforms.tImportedNormal.value=assets.water.normal;ocean.uniforms.tImportedRoughness.value=assets.water.roughness;}
 if(marineBoat)marineReview.materials=applyMarineDetails(marineBoat,assets);
}).catch(error=>{marineReview.failed=['surface details'];console.warn('Surface details unavailable; original materials retained',error);}));
const meteors=createMeteors(scene);
meteors.setCloudTexture(sky.uniforms.tClouds.value);
const fronts=createWeatherFronts(scene);
const skyOptics=createSkyOptics(scene,sky);
const exceptionalWaves=createExceptionalWaves(ocean,{onApproach(){if(started&&!paused){toast('An unusually large swell is approaching.');log.add('An unusually large swell passed through the sea.','weather');}}});
const wildlife = createWildlife(scene,ocean,{base:BASE});
const whaleWater=createWhaleWater(ocean.uniforms.uWhaleMarks);let blowView=false;
const whales = createMarineEncounters(scene,ocean,{base:BASE,marks:whaleWater,spray:()=>spray,onBlowSpray(amount){if(!blowView)return;boatWater.addWet(amount*.6);for(let n=0;n<3;n++)if(Math.random()<amount*30)lensRain.addDrop(.08+Math.random()*.84,.15+Math.random()*.8,.0016+Math.random()*.0026);},register:root=>marineLighting.register(root),onShip(position){if(!position){audio.ship();return;}lastShip={p:position.clone(),t:clock.elapsedTime};const d=position.clone().sub(camNear.position),right=new THREE.Vector3(1,0,0).applyQuaternion(camNear.quaternion),range=d.length();audio.ship(range,d.dot(right)/Math.max(1,range));},onSound(event){if(event.type==='surface'&&event.kind==='orca')return;const d=new THREE.Vector3(event.x,event.y,event.z).sub(camNear.position),range=d.length(),right=new THREE.Vector3(1,0,0).applyQuaternion(camNear.quaternion),strength=Math.min(.75,event.size/12)*Math.pow(25/Math.max(25,range),1.3);if(strength>.015)audio.marine(event.type==='breath'?'orca':event.kind,strength,d.dot(right)/Math.max(1,range));},isWater(x,z){if(!origin||!land)return true;const lat=origin.lat-z/111320,lng=((origin.lng+x/(111320*Math.cos(origin.lat*Math.PI/180))+540)%360)-180;return !land.landAt(lat,lng);},onEncounter(kind,preview){if(preview){toast('Encounter ready');const status=$('whaleStatus');if(status)status.textContent='Preview: '+kind+' · authored textures and metre scale. Try the binoculars for a closer look.';}}});
const canoe = createCanoe(scene);
const cameraPanel=document.createElement('details');cameraPanel.className='camera-controls';cameraPanel.innerHTML=`<summary id="cameraSummary">View · Aboard</summary><div><label>Camera<select id="voyageCamera">${Object.entries(CAMERA_VIEWS).map(([id,v])=>`<option value="${id}">${v.label}</option>`).join('')}</select></label><label>View range<input id="cameraRange" type="range" min=".55" max="2.2" step=".05" value="1"></label><p>Drag to look around · scroll to change range<br>V changes camera · steering stays the same</p></div>`;document.body.append(cameraPanel);
const voyageCamera=createVoyageCamera({reducedMotion:()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,onChange:syncCameraControls});
function syncCameraControls(){cameraPanel.querySelector('select').value=voyageCamera.mode;cameraPanel.querySelector('input').value=voyageCamera.zoom;cameraPanel.querySelector('summary').textContent='View · '+CAMERA_VIEWS[voyageCamera.mode].label;}
syncCameraControls();cameraPanel.querySelector('select').onchange=e=>{voyageCamera.select(e.target.value);yawRel=0;pitch=0;canvas.focus({preventScroll:true});};cameraPanel.querySelector('input').oninput=e=>voyageCamera.setZoom(Number(e.target.value));
canvas.addEventListener('wheel',e=>{if(!started||paused||inspection?.active||binoculars?.active)return;e.preventDefault();voyageCamera.setZoom(voyageCamera.zoom*Math.exp(e.deltaY*.001*(voyageCamera.external?1:-1)));},{passive:false});
const paddlerHands=createPaddlerHands(canoe.group);
const hullRain = createHullRain(canoe);
ocean.uniforms.uHullSeg.value.set(...HULL_MASK.seg, 0);
ocean.uniforms.uAmaSeg.value.set(...HULL_MASK.ama);
const rain = createRain(scene,renderer);
const seaRain=createSeaRain(scene,ocean,canoe);
const lensRain = createLensRain(renderer,{low:isTouch});
let darkAdaptation = 0.8;
const spray = createSpray(scene,{max:isTouch?1400:2400});
const feedingBirds=createFeedingBirds(scene,ocean,{spray:()=>spray});let flockNoticed=false;
spray.setSurfaceSampler(ocean.sample,(x,z,t,strength)=>ocean.addRipple(x,z,t,strength));
const log = createLog();
const birds = createBirds(scene);
const audio = createAudio({base:BASE});
const paddleListenerRight=new THREE.Vector3();
const paddleFeedback=createPaddleFeedback({ocean,spray,audio,panAt(event){
  paddleListenerRight.set(1,0,0).applyQuaternion(camNear.quaternion);
  const dx=event.x-camNear.position.x,dy=event.y-camNear.position.y,dz=event.z-camNear.position.z;
  return THREE.MathUtils.clamp((dx*paddleListenerRight.x+dy*paddleListenerRight.y+dz*paddleListenerRight.z)/Math.max(.7,Math.hypot(dx,dy,dz)),-.8,.8);
}});
const compass = createCompass($('compass'));

/* ---------- UI helpers ---------- */
let toastTimer = 0;
function toast(msg, ms = 2600) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
function humanDuration(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  const parts = [];
  if (d) parts.push(`${d} ${d === 1 ? 'day' : 'days'}`);
  if (h) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
  if (!d && mm) parts.push(`${mm} ${mm === 1 ? 'minute' : 'minutes'}`);
  return parts.length ? parts.join(' and ').replace(/ and (?=.* and )/, ', ') : 'a moment';
}

/* ---------- Player modes and the coordinated interface ---------- */
const compactLayout=()=>isTouch||window.innerWidth<=700||window.innerHeight<=500;
const shell=createUiShell({compact:compactLayout,onChange(id){if(id)keys.clear();}});
const modes=createPlayerModes({onChange(mode,prev){keys.clear();syncModeUi(mode,prev);}});
const throttle=createThrottle();
const walker=createDeckWalker({onStep(){}});
let instruments=null,seatBlend=1;const seatFrom=new THREE.Vector3(),seatTo=new THREE.Vector3(),seatNow=new THREE.Vector3(),helmEyeLocal=toCanoeLocal(HELM_EYE);
let yawEase=null;
const modeHud=document.createElement('section');modeHud.className='mode-hud';modeHud.setAttribute('aria-label','Current activity');
modeHud.innerHTML=`<p class="context-hint" role="status" aria-live="polite" hidden></p>
<div class="helm-panel" hidden><div class="helm-readout"><span class="helm-throttle-label">Neutral</span><div class="helm-throttle" role="meter" aria-label="Throttle" aria-valuemin="-50" aria-valuemax="100" aria-valuenow="0"><i></i><b></b></div><span class="helm-speed">0.0 kn</span>
<button type="button" class="helm-switch-toggle" aria-expanded="false" aria-controls="helmSwitches">Switches</button><button type="button" class="helm-leave">Stand up <kbd>E</kbd></button></div>
<div class="helm-switches" id="helmSwitches" role="group" aria-label="Helm switches" hidden>${SWITCHES.map(s=>`<button type="button" data-switch="${s.id}" aria-pressed="false">${s.label}</button>`).join('')}</div></div>`;
document.body.append(modeHud);modeHud.prepend($('toast'),$('itemHint'));
for(const b of modeHud.querySelectorAll('[data-switch]'))b.onclick=()=>{instruments?.toggle(b.dataset.switch);syncSwitches();};
modeHud.querySelector('.helm-leave').onclick=()=>leaveHelm();
{const toggle=modeHud.querySelector('.helm-switch-toggle'),list=modeHud.querySelector('.helm-switches');toggle.onclick=()=>{list.hidden=!list.hidden;toggle.setAttribute('aria-expanded',String(!list.hidden));};}
let hintTimer=0;
function hint(text,ms=6000){const el=modeHud.querySelector('.context-hint');el.textContent=text;el.hidden=!text;clearTimeout(hintTimer);if(text&&ms)hintTimer=setTimeout(()=>{el.hidden=true;},ms);}
function launchSwitches(){return voyage.launchSwitches??=defaultSwitches();}
function syncSwitches(){const sw=launchSwitches();for(const b of modeHud.querySelectorAll('[data-switch]'))b.setAttribute('aria-pressed',String(!!sw[b.dataset.switch]));}

/* ---------- Voyage ---------- */
let voyage = loadVoyage();
let land = null;
let started = false;
let paused = true;
let fishing=null,motorboat=null,selectedVessel='rowboat';
const marineLife=createMarineLife(renderer,ocean,{mobile:isTouch});
let worldArrival=null,arrivalPlayed=false;
let returningVoyage=false,playHintShown=false;
// Unattended, the boat waits off a coast; the landing belongs to the player.
const simCache = { holdOffshore: true };
let shore = null, ashore = null, catchingUp = false;
const liveWeather=createLiveWeather();
let conditionsMode='journey';
try{const saved=localStorage.getItem('pacific-drift-conditions-mode');if(['live','experience','journey'].includes(saved))conditionsMode=saved;}catch{}
const liveEnabled=()=>!PREVIEW&&conditionsMode==='live'&&!(DEBUG&&params.has('time'));
simCache.resolveWeather=(fallback,lat,lng,t)=>{
  if(!PREVIEW&&conditionsMode==='journey')return journeyWeather(fallback,lat,lng,t,voyage?.start??t,(voyage?.start??1)|0,voyage.weatherClimateLat??(voyage.weatherClimateLat=lat));
  if(!liveEnabled())return fallback;
  const data=liveWeather.sample(lat,lng,t);
  return {...fallback,...data.atmosphere,...data.marine};
};
for(const id of ['conditionsMode','homeConditionsMode']){
  $(id).value=conditionsMode;
  $(id).addEventListener('change',event=>{
    conditionsMode=['experience','journey'].includes(event.target.value)?event.target.value:'live';
    for(const other of ['conditionsMode','homeConditionsMode'])$(other).value=conditionsMode;
    try{localStorage.setItem('pacific-drift-conditions-mode',conditionsMode);}catch{}
    if(voyage&&liveEnabled())liveWeather.refresh(voyage.lat,voyage.lng);
    toast(conditionsMode==='live'?'Real-world time and regional forecasts.':conditionsMode==='journey'?'A regional weather journey, with gradual changes.':'Experience mode: your local time and simulated weather.');
  });
}
if(PREVIEW){$('conditions').hidden=true;}
let nextWeatherCheck=0;
let cond = null;
let nightNow = false;

const radio = createRadio({
  audio,
  toast,
  getState: () => (voyage ? { lat: voyage.lat, lng: voyage.lng, heading: voyage.heading, night: nightNow, playlist: voyage.playlist } : { lat: 0, lng: 0, heading: 0, night: false, playlist: '' }),
  onPlaylist: (p) => { voyage.playlist = p; saveVoyage(voyage); },
  onStation: (name, country) => log.radio(name, country)
});

/* ---------- Equipment: one model, a close-up view, and real controls ---------- */
const anbernic=createAnbernic({base:BASE,getVoyage:()=>voyage,save:saveVoyage});
const gps=createGPS({base:BASE,getVoyage:()=>voyage,getConditions:()=>cond,save:saveVoyage,toast});
const prepareGPS=onceLoader(async()=>{gps.loading();const chart=await loadPackedJSON(BASE+'data/navigation-world.json');gps.setup(land,chart,gpsLandData);});let gpsLandData=null;
inspection=createEquipmentInspection({renderer,radio,gps,anbernic,
  getWorld:()=>({camera:camNear,hemi,key:sunLight,environment:marineLighting.environment,root:boatProps?.getRoot(inspection?.current)}),
  onHeld:(id,value)=>boatProps?.setHeld(id,value),onSelect:id=>{if(id==='gps')prepareGPS().catch(()=>toast('Chart could not load. Open the GPS to retry.'));},getTapeState:()=>boatProps?.tapeState??{phase:0},
  onOpen(){keys.clear();dragging=false;dragMode=true;if(document.pointerLockElement)document.exitPointerLock();radio.setOpen(false);},
  onClose(){dragMode=true;},onLantern:toggleLantern,lanternOn:()=>lanternOn,
  onBinoculars(){binoculars.open();},
  isStowed:name=>boatProps?.isStowed(name)??false,
  stow(name,value){boatProps?.setStowed(name,value);voyage.stowedEquipment=['walkman','binoculars','radio','anbernic'].filter(id=>boatProps?.isStowed(id));saveVoyage(voyage);}
});
binoculars=createBinoculars({
  onRaise(){keys.clear();dragging=false;dragMode=true;window.__cam=null;window.__moonCam=false;window.__birdCam=false;pitch=.015;if(document.pointerLockElement)document.exitPointerLock();const root=boatProps?.getRoot('binoculars');if(root)root.visible=false;},
  onLower(){const root=boatProps?.getRoot('binoculars');if(root)root.visible=!boatProps.isStowed('binoculars');camNear.fov=camFar.fov=68;camNear.updateProjectionMatrix();camFar.updateProjectionMatrix();},
  onAim(dx,dy,zoom){look(dx,dy,.004/zoom);}
});
const guidance=createVoyageGuidance({onChart(){shell.toggle('map');},onInspect:()=>inspectEquipment('gps')});
const playingChip=document.createElement('button');playingChip.className='now-playing';playingChip.hidden=true;playingChip.onclick=()=>inspectEquipment(radio.mediaState().mode==='TAPE'?'walkman':'radio');document.body.append(playingChip);

const vesselOptions=document.createElement('details');vesselOptions.className='vessel-options';vesselOptions.innerHTML='<summary>Choose your boat</summary><label>Vessel<select data-vessel aria-label="Vessel" disabled><option value="rowboat">Wooden rowboat · 5.2 m</option><option value="launch">Fishing launch · 8.2 m</option></select></label><p>The rowboat uses oars and sail. Hold forward to power the launch; release to coast.</p><output role="status"></output>';$('homeStudioLink').before(vesselOptions);
const liveVessel=document.createElement('label');liveVessel.innerHTML='Vessel<select data-vessel aria-label="Vessel aboard" disabled><option value="rowboat">Wooden rowboat</option><option value="launch">Fishing launch</option></select>';cameraPanel.querySelector('div').append(liveVessel);
async function chooseVessel(id){
 if(!fishing||!['launch','rowboat'].includes(id))return;
 document.querySelectorAll('[data-vessel]').forEach(el=>el.disabled=true);vesselOptions.querySelector('output').textContent='Preparing vessel…';
 try{fishing.equip(false);canoe.fishingSeat(false);if(id==='launch'&&!motorboat){const {createMotorboat}=await import('./motorboat.js');motorboat=createMotorboat({low:isTouch,base:BASE});marineLighting.register(motorboat.root);}
 canoe.setMotorVessel(id==='launch'?motorboat:null);const outline=canoe.waterOutline;ocean.uniforms.uHullSeg.value.set(outline.halfLength,id==='launch'?motorboat.halfBeam:.86,1,0);ocean.uniforms.uHullProfile.value=outline.profile;
 await boatProps?.setVessel(id==='launch');fishing.reposition(id==='launch');voyage.boat=id;voyage.sail=false;voyage.speed=0;selectedVessel=id;voyageCamera.reset();yawRel=0;pitch=-.1;
 throttle.neutral();
 if(id==='launch'){if(!instruments)instruments=createLaunchInstruments({uniforms:motorboat.uniforms,getSwitches:launchSwitches,setSwitch(key,value){launchSwitches()[key]=value;saveVoyage(voyage);syncSwitches();}});syncSwitches();walker.place(-0.05,-0.15);seatNow.copy(helmEyeLocal);setSeatTarget(helmEyeLocal,0);canoe.setSeat(helmEyeLocal);}
 modes.setVessel(id);syncModeUi();saveVoyage(voyage);document.querySelectorAll('[data-vessel]').forEach(el=>el.value=id);vesselOptions.querySelector('output').textContent=id==='launch'?'Fishing launch ready.':'Wooden rowboat ready.';
 }catch(error){console.warn('Vessel could not load',error);toast('The vessel could not load. Your current boat is still available.');vesselOptions.querySelector('output').textContent='Could not prepare vessel.';}finally{document.querySelectorAll('[data-vessel]').forEach(el=>el.disabled=false);}
}
document.querySelectorAll('[data-vessel]').forEach(el=>el.onchange=()=>chooseVessel(el.value));

// Utility panels share one drawer (a bottom sheet on phones). The radio is not moved: its
// Spotify iframe must keep its DOM position.
const menuPanel=document.createElement('div');menuPanel.className='menu-panel';
menuPanel.innerHTML='<div class="menu-tools" role="group" aria-label="Boat"></div><div class="menu-links" role="group" aria-label="More panels"></div>';
for(const id of ['tSail','tLamp','tRadio','tStars','tLog','tSound','tTilt'])menuPanel.querySelector('.menu-tools').append($(id));
$('tMap').hidden=true;
const conditionsBox=$('conditions');conditionsBox.open=true;
shell.register('menu',{title:'Boat',buttonLabel:'Boat',el:menuPanel,priority:0});
shell.register('view',{title:'View',el:cameraPanel,priority:2,key:'V',onShow(){cameraPanel.open=true;}});
shell.register('weather',{title:'Conditions',buttonLabel:'Weather',el:conditionsBox,priority:2,onShow(){conditionsBox.open=true;}});
shell.register('map',{title:'Chart',buttonLabel:'Map',el:$('mapWrap'),priority:0,key:'N',onShow(){if(minimap&&voyage)minimap.update(voyage,true,gps);}});
shell.register('help',{title:'Controls',buttonLabel:'Help',el:$('controlsHud'),priority:2,key:'H',onShow:renderHelp});
const fishButton=shell.addAction('fish','Fish',()=>startFishing(),{priority:0,key:'G'});
shell.addAction('journal','Journal',()=>fishing?.showJournal(),{priority:2,key:'K'});
shell.addAction('puzzles','Puzzles',()=>openPuzzles(),{priority:2,key:'P'});
const inspectButton=$('equipmentToggle');inspectButton.className='utility-btn action';inspectButton.dataset.priority='0';inspectButton.innerHTML='<span>Inspect</span><kbd aria-hidden="true">I</kbd>';shell.bar.append(inspectButton);
$('helpToggle').hidden=true;
for(const [id,label]of [['view','View settings'],['weather','Weather and sky'],['help','Controls'],['journal','Catch journal'],['puzzles','Puzzle book']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>id==='journal'?(shell.close(),fishing?.showJournal()):id==='puzzles'?(shell.close(),openPuzzles()):shell.open(id,b);menuPanel.querySelector('.menu-links').append(b);}
for(const el of [$('touch'),canvas,document.querySelector('.compass-wrap'),modeHud])el?.setAttribute('data-sheet-inert','');

function renderHelp(){
  const h=helpFor(modes.mode,voyage?.boat),panel=$('controlsHud'),touch=compactLayout();
  const touchRows={row:[['Hold Row','row'],['◂ ▸','steer'],['Drag','look around']],walk:[['▴ ▾ ◂ ▸','walk the deck'],['Drag','look around'],['Use','the helm or the rod when beside them']],helm:[['+ −','throttle'],['◂ ▸','steer'],['Neutral','stop the engine pushing']],shore:[['▴ ▾ ◂ ▸','walk'],['Drag','look around'],['Use','the boat, the fire or a shell beside you']],fish:[['Hold Cast','wind up, release to cast'],['Strike','when the float dives'],['Hold Reel','reel; release to ease']]}[modes.mode]||[];
  const rows=touch?touchRows:h.rows,common=touch?[]:h.common;
  const status=voyage?.boat==='launch'?`<span>${throttle.label()}</span><span>${lanternOn?'Lantern lit':'Lantern out'}</span>`:`<span id="sailOut">${voyage?.sail?'Sail up':'Sail down'}</span><span id="lampOut">${lanternOn?'Lantern lit':'Lantern out'}</span>`;
  panel.innerHTML=`<p class="help-mode">${h.title}</p><div class="ch-status">${status}</div><ul class="ch-keys">${[...rows,...common].map(([k,t])=>`<li><kbd>${k}</kbd> ${t}</li>`).join('')}</ul><p class="help-links"><a href="./credits.html" target="_blank" rel="noopener">Sound credits</a> · <a class="help-studio-link" href="?environment">Environment studio</a></p>`;
}
function syncModeUi(mode=modes.mode,prev=null){
  // On foot ashore uses the same on-screen controls as walking the deck.
  document.body.dataset.mode=mode==='shore'?'walk':mode;document.body.classList.toggle('ashore',mode==='shore');document.body.dataset.vessel=voyage?.boat==='launch'?'launch':'rowboat';
  modeHud.querySelector('.helm-panel').hidden=mode!=='helm';
  const paddle=document.querySelector('.paddle-btn');if(paddle)paddle.hidden=mode!=='row';
  $('tSail').hidden=voyage?.boat==='launch';
  fishButton.querySelector('span').textContent=mode==='fish'?'Put rod away':'Fish';fishButton.setAttribute('aria-pressed',String(mode==='fish'));
  if(shell.isOpen('help'))renderHelp();
  if(!started||paused)return;
  const msg={row:'W to row · A D to steer · E for the sail · drag to look',walk:compactLayout()?'Use the arrows to walk the deck. Drag to look.':'WASD to walk the deck · E beside the wheel to take the helm · G to fish from the open deck',helm:compactLayout()?'Use + and − for the throttle and ◂ ▸ to steer.':'W S throttle · A D steer · X neutral · E to stand up',fish:compactLayout()?'Hold Cast, release to throw. Strike when the float dives.':'Hold Space to wind up and release to cast. Strike when the float dives.'}[mode];
  if(msg&&prev!==null)hint(msg,7000);
}
function setSeatTarget(v,duration=.6){seatFrom.copy(seatNow.lengthSq()?seatNow:v);seatTo.copy(v);seatBlend=duration>0?0:1;seatDuration=duration;}
let seatDuration=.6;
function takeHelm(){
  if(voyage.boat!=='launch'||modes.mode==='helm')return;
  throttle.neutral();modes.helm();setSeatTarget(helmEyeLocal,.7);yawEase={to:0,rate:4};pitch=Math.max(-.3,Math.min(.15,pitch));
  if(document.pointerLockElement==null&&!dragMode&&!isTouch)requestLock();
}
function leaveHelm(after=null){
  if(modes.mode!=='helm')return;
  throttle.neutral();walker.place(-0.05,-0.15);modes.walk();
  const stand=walker.eyeLocal(new THREE.Vector3());setSeatTarget(stand,.6);
  if(after)setTimeout(after,650);else hint(compactLayout()?'The engine is in neutral. Walk the deck, or tap Use beside the wheel.':'The engine is in neutral. WASD to walk · E beside the wheel to take the helm.',6000);
}
function startFishing(){
  if(!fishing||!started||paused||modes.mode==='shore')return;
  if(fishing.active){fishing.equip(false);return;}
  if(voyage.boat==='launch'){
    if(modes.mode==='helm'){leaveHelm(()=>walker.glideTo(-0.05,-1.75,1.1,()=>fishing.equip(true)));hint('Engine to neutral. Heading for the open deck.',3000);return;}
    if(!walker.onOpenDeck()){walker.glideTo(-0.05,-1.75,1.1,()=>fishing.equip(true));return;}
  }
  fishing.equip(true);
}
function canFishHere(){
  if(voyage.boat!=='launch')return{ok:true};
  if(modes.mode==='helm')return{ok:false,reason:'Leave the helm first.'};
  return walker.onOpenDeck()?{ok:true}:{ok:false,reason:'Step out of the wheelhouse onto the open deck to cast.'};
}

let previousRoute=null;
let puzzleBook=null;
function openPuzzles(){if(!started||paused)return;fishing?.equip(false);puzzleBook??=createPuzzleBook({toast});puzzleBook.open();}
function inspectEquipment(name='backpack'){if(name==='puzzles'){openPuzzles();return;}fishing?.equip(false);if(!started||paused||worldArrival?.active)return;binoculars.close();inspection.open(name);}
$('equipmentToggle').addEventListener('click',()=>inspectEquipment());

/* ---------- Input ---------- */
const keys = new Set();
let yawRel = 0, pitch = -4 * DEG;
let locked = false, dragMode = false, dragging = false, lastX = 0, lastY = 0;
const touchInput = { paddle: false, left: false, right: false, forward: false, back: false, throttleUp: false, throttleDown: false };
const LIMIT = 80 * DEG;
function look(dx, dy, sens) {
  yawRel -= dx * sens;
  yawEase=null;
  yawRel = voyageCamera.external || modes.mode==='shore' || modes.mode==='walk' || (modes.mode==='fish'&&voyage?.boat==='launch') ? Math.atan2(Math.sin(yawRel),Math.cos(yawRel)) : Math.max(-170 * DEG, Math.min(170 * DEG, yawRel));
  pitch = Math.max(-LIMIT, Math.min(LIMIT, pitch - dy * sens));
}
function resetStudioCamera(angle=-.07){
  fronts.cancelPreview();canoe.fishingSeat(false);if(environment)Object.assign(sm,previewWeather(environment));firstFrame=true;
  window.__moonCam=false;window.__birdCam=false;window.__cam=null;pitch=angle;yawRel=0;
  voyageCamera.select('seated');voyageCamera.reset();camNear.fov=camFar.fov=68;camNear.updateProjectionMatrix();camFar.updateProjectionMatrix();
  const direction=new THREE.Vector3(0,Math.sin(angle),-Math.cos(angle)).applyAxisAngle(new THREE.Vector3(0,1,0),-voyage.heading*DEG);
  camNear.lookAt(camNear.position.clone().add(direction));camFar.quaternion.copy(camNear.quaternion);
}
function requestLock() {
  if (isTouch) return;
  try {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => { dragMode = true; });
    setTimeout(() => { if (!locked) dragMode = true; }, 400);
  } catch (e) { dragMode = true; }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { dragMode = false; return; }
  // Escape releases the mouse first. If it was ending an interaction (a panel, the rod, the
  // helm), do that and keep playing with drag-to-look instead of pausing.
  if (started && !paused && !dragMode && (shell.current || fishing?.active || modes.mode==='helm')) { escapeInteraction(); dragMode = true; return; }
  if (started && !radio.open && !inspection.active && !binoculars.active && $('logbook').hidden && !dragMode) pause();
});
document.addEventListener('pointerlockerror', () => { dragMode = true; });
document.addEventListener('mousemove', (e) => {
  if(inspection.active||binoculars.active||heldItem)return;
  if (locked) look(e.movementX, e.movementY, 0.0021);
  else if (dragging) { look(e.clientX - lastX, e.clientY - lastY, 0.0042); lastX = e.clientX; lastY = e.clientY; }
});
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointerPosition={x:e.clientX-r.left,y:e.clientY-r.top};});
canvas.addEventListener('pointerleave',()=>{pointerPosition=null;itemUnderPointer=null;});
let heldItem=null;
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||!started||paused||inspection.active||binoculars.active||fishing?.active)return;
 const r=canvas.getBoundingClientRect(),name=boatProps?.pick(camNear,locked?r.width/2:e.clientX-r.left,locked?r.height/2:e.clientY-r.top,r.width,r.height);if(!name)return;
 heldItem={name,x:e.clientX,y:e.clientY,moved:false,yaw:boatProps.getRoot(name)?.rotation.y||0};dragging=false;keys.clear();
 if(locked){dragMode=true;document.exitPointerLock();}canvas.setPointerCapture(e.pointerId);e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{if(!heldItem)return;const r=canvas.getBoundingClientRect();if(Math.hypot(e.clientX-heldItem.x,e.clientY-heldItem.y)>6)heldItem.moved=true;if(heldItem.moved){const p=boatProps.dragPoint(camNear,e.clientX-r.left,e.clientY-r.top,r.width,r.height);if(p)boatProps.move(heldItem.name,p.x,p.z,heldItem.yaw);}});
canvas.addEventListener('pointerup',e=>{if(!heldItem)return;const held=heldItem;heldItem=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(!held.moved)inspectEquipment(held.name);else saveVoyage(voyage);});
canvas.addEventListener('pointercancel',()=>{heldItem=null;dragging=false;});
canvas.addEventListener('mousedown', (e) => {
  if (!started || paused || inspection.active || binoculars.active || heldItem) return;
  if(fishing?.active){if(e.button===0){dragging=true;lastX=e.clientX;lastY=e.clientY;}return;}
  if (radio.open) { radio.setOpen(false); }
  const rect=canvas.getBoundingClientRect();

  if (!locked && !dragMode) { requestLock(); return; }
  if (dragMode) { dragging = true; lastX = e.clientX; lastY = e.clientY; }
});
window.addEventListener('mouseup', () => { dragging = false; });

function toggleSail() {
  if(voyage.landfall){toast('The boat is on the sand. Put to sea first.');return;}
  if(voyage.boat==='launch'){toast('Use W or the forward control to power the launch. Release to coast.');return;}
  voyage.sail = !voyage.sail;
  log.add(voyage.sail ? `Raised the sail and lashed the steering, heading ${Math.round(voyage.heading)}°.` : 'Lowered the sail and let her drift.', 'canoe');
  toast(voyage.sail ? 'Sail raised. With the rudder secured, the boat holds its heading.' : 'Sail lowered. The boat will drift with the wind and current.');
  saveVoyage(voyage);
}
function toggleStars() {
  sky.setLines(!sky.linesOn);
  toast(sky.linesOn ? 'Star chart on: constellations and navigation stars are named.' : 'Star chart off.');
}
function toggleLantern() {
  voyage.lantern = !lanternOn;
  lanternOn=voyage.lantern;
  log.add(voyage.lantern ? 'Lit the lantern.' : 'Put the lantern out to see the stars.', 'canoe');
  toast(voyage.lantern ? 'Lantern lit.' : 'Lantern out. Your eyes will adjust to the starlight.');
  saveVoyage(voyage);
}
function toggleRadio() {
  if(started&&!paused){inspectEquipment('radio');return;}
  radio.toggle();
  if (radio.open && locked) document.exitPointerLock();
}

// Escape, top of the stack down: dialog, panel, then the current interaction.
function escapeInteraction(){
  if(shell.escape())return true;
  if(fishing?.active){fishing.equip(false);return true;}
  if(modes.mode==='helm'){leaveHelm();return true;}
  return false;
}
const HOLD_ACTIONS=new Set(['row','steerLeft','steerRight','forward','back','left','right','brisk','throttleUp','throttleDown','fishAction']);
function runAction(action){
  switch(action){
    case 'camera':if(modes.mode!=='fish'){voyageCamera.cycle();yawRel=0;pitch=0;toast(CAMERA_VIEWS[voyageCamera.mode].label);}break;
    case 'radio':toggleRadio();break;
    case 'stars':toggleStars();break;
    case 'lantern':toggleLantern();break;
    case 'map':shell.toggle('map');break;
    case 'log':openLog($('logbook').hidden);break;
    case 'help':shell.toggle('help');break;
    case 'sound':toggleSound();break;
    case 'inspect':inspectEquipment();break;
    case 'journal':fishing?.showJournal();break;
    case 'puzzles':openPuzzles();break;
    case 'mapZoomIn':minimap?.zoom(-1);break;
    case 'mapZoomOut':minimap?.zoom(1);break;
    case 'sail':if(voyage.landfall)ashore?.interact();else toggleSail();break;
    case 'putToSea':if(voyage.landfall)ashore?.depart();break;
    case 'inspectPointed':if(itemUnderPointer)inspectEquipment(itemUnderPointer);break;
    case 'fish':startFishing();break;
    case 'stowRod':fishing?.equip(false);break;
    case 'reelIn':fishing?.retrieve();break;
    case 'fishAction':fishing?.actionDown();break;
    case 'interact':if(voyage.landfall&&(modes.mode==='shore'||!walker.nearHelm())){ashore?.interact();break;}if(walker.nearHelm())takeHelm();else if(itemUnderPointer)inspectEquipment(itemUnderPointer);else hint(walker.onOpenDeck()?'Press G to fish from here, or walk forward to the wheel.':'Walk up beside the wheel to take the helm.',3500);break;
    case 'leaveHelm':leaveHelm();break;
    case 'neutral':throttle.neutral();break;
  }
}
window.addEventListener('keydown', (e) => {
  if(inspection.active||binoculars.active||heldItem)return;
  if(e.code==='Escape'&&started&&!paused){if(escapeInteraction()){if(!document.querySelector('dialog[open]'))e.preventDefault();return;}if(dragMode)pause();return;}
  if (e.target?.closest('input,textarea,select,button,.environment-panel,dialog,.utility-drawer')) return;
  if (!started || paused) {
    if (e.code === 'Enter' && !$('begin').hidden && document.activeElement === document.body) begin();
    return;
  }
  if(shell.modalOpen)return;
  if (radio.key(e.code)) { e.preventDefault(); return; }
  const action=actionFor(modes.mode,e.code);
  if(!action)return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  if(!HOLD_ACTIONS.has(action)||action==='fishAction')runAction(action);
});
window.addEventListener('keyup', (e) => {keys.delete(e.code);if(modes.mode==='fish'&&e.code==='Space')fishing?.actionUp();});
window.addEventListener('blur',()=>{fishing?.actionUp();keys.clear();});

// Touch: on-screen controls plus drag to look
const lookTouch = { id: null, x: 0, y: 0 };
window.addEventListener('touchstart', (e) => {
  if (!started || paused || heldItem) return;
  for (const t of e.changedTouches) {
    if (t.target.closest && t.target.closest('.touch, .radio, .hud-btn, .utility-bar, .utility-drawer, .mode-hud, .fishing-controls, .sheet-scrim, button')) continue;
    if (lookTouch.id === null) { lookTouch.id = t.identifier; lookTouch.x = t.clientX; lookTouch.y = t.clientY; }
  }
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if(heldItem)return;
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouch.id) {
      if (tilt && tilt.yaw0 !== null) tilt.yaw0 += (t.clientX - lookTouch.x) * 0.005;
      else look(t.clientX - lookTouch.x, t.clientY - lookTouch.y, 0.005);
      lookTouch.x = t.clientX; lookTouch.y = t.clientY;
    }
  }
}, { passive: true });
const endTouch = (e) => { for (const t of e.changedTouches) if (t.identifier === lookTouch.id) lookTouch.id = null; };
window.addEventListener('touchend', endTouch);
window.addEventListener('touchcancel', endTouch);
for (const btn of document.querySelectorAll('[data-hold]')) {
  const k = btn.dataset.hold;
  const on = (ev) => { ev.preventDefault(); touchInput[k] = true; btn.classList.add('held'); };
  const off = () => { touchInput[k] = false; btn.classList.remove('held'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
}
for (const btn of document.querySelectorAll('[data-tap]')) btn.addEventListener('click', () => runAction(btn.dataset.tap));
function toggleSound() {
  audio.setMuted(!audio.muted);
  $('tSound').setAttribute('aria-pressed',String(!audio.muted));
  toast(audio.muted ? 'Environment sound off.' : 'Environment sound on.');
}
$('tSound').addEventListener('click',toggleSound);
$('tSail').addEventListener('click', toggleSail);
$('tRadio').addEventListener('click', toggleRadio);
$('tStars').addEventListener('click', toggleStars);
$('tLamp').addEventListener('click', toggleLantern);
$('tMap').addEventListener('click', () => shell.toggle('map'));

/* ---------- Tilt to look (phone motion sensor) ---------- */
let tilt = null;
const devQ = new THREE.Quaternion(), devE = new THREE.Euler(), zAxis = new THREE.Vector3(0, 0, 1);
const qScreen = new THREE.Quaternion(), qUpright = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function onOrient(ev) {
  if (!tilt || ev.alpha == null) return;
  const orient = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * DEG;
  devE.set(ev.beta * DEG, ev.alpha * DEG, -ev.gamma * DEG, 'YXZ');
  devQ.setFromEuler(devE).multiply(qUpright).multiply(qScreen.setFromAxisAngle(zAxis, -orient));
  const e = new THREE.Euler().setFromQuaternion(devQ, 'YXZ');
  if (tilt.yaw0 === null) tilt.yaw0 = e.y - yawRel;
  let y = e.y - tilt.yaw0;
  y = Math.atan2(Math.sin(y), Math.cos(y));
  yawRel = Math.max(-170 * DEG, Math.min(170 * DEG, y));
  pitch = Math.max(-LIMIT, Math.min(LIMIT, e.x));
}
async function toggleTilt() {
  const btn = $('tTilt');
  if (tilt) {
    window.removeEventListener('deviceorientation', onOrient);
    tilt = null;
    btn.setAttribute('aria-pressed', 'false');
    return;
  }
  try {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') { toast('Motion access was declined, so drag to look around instead.'); return; }
    }
  } catch (e) { toast('This browser does not share motion, so drag to look around instead.'); return; }
  if (!('DeviceOrientationEvent' in window)) { toast('This device has no motion sensor, so drag to look around instead.'); return; }
  tilt = { yaw0: null };
  window.addEventListener('deviceorientation', onOrient);
  btn.setAttribute('aria-pressed', 'true');
  toast('Hold your phone up and turn to look around. Drag to turn your view.');
}
$('tTilt').addEventListener('click', toggleTilt);
$('tLog').addEventListener('click', () => openLog(true));
function openLog(open) {
  if (open) { shell.close(); log.render($('logBody')); if (locked) { dragMode = true; document.exitPointerLock(); } shell.openModal($('logbook'),{initialFocus:$('logClose')}); }
  else shell.closeModal($('logbook'));
}
$('logClose').addEventListener('click', () => openLog(false));
$('readLog').addEventListener('click', () => openLog(true));

/* ---------- Overlays ---------- */
function pause() {
  paused = true;
  document.body.classList.add('at-home');$('intro').classList.add('is-paused');
  $('arrivalHint').hidden=true;
  keys.clear();
  $('intro').hidden = false;
  $('introTitle').textContent = 'Paused';
  $('introLede').textContent = 'Take a breath. The ocean keeps moving.';
  $('awayNote').hidden = true;
  $('begin').textContent = modes.mode==='shore' ? 'Return to the shore' : 'Return to the boat';
}
function syncControlLayout() {
  const compact = compactLayout();
  $('touch').hidden = !started || !compact;
  document.body.classList.toggle('touch-layout', compact);
  document.body.classList.toggle('short-window', window.innerHeight <= 620);
  shell.applyMode();
}
let setOut;const settingOut=new Promise(r=>{setOut=r;});
function begin() {
  if (!land) return;
  setOut();
  loadSurfaceDetails();
  if(worldArrival?.active)return;
  if(!PREVIEW&&!arrivalPlayed&&worldArrival){
    arrivalPlayed=true;$('intro').hidden=true;keys.clear();paused=true;started=false;
    audio.setArrivalMix(0);audio.start();
    worldArrival.start(voyage,()=>enterBoat(false),{returning:returningVoyage,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches,at:DEBUG&&params.has('arrivalAt')?Number(params.get('arrivalAt')):null});
    return;
  }
  enterBoat(true);
}
function enterBoat(lock){
  document.body.classList.remove('at-home');$('intro').classList.remove('is-paused');
  audio.setArrivalMix(1);
  started = true;
  paused = false;
  $('intro').hidden = true;
  audio.start();
  if(voyage.holding){const h=voyage.holding;voyage.holding=null;voyage.t=now();ashore?.showCard(h.name==='an unnamed shore'?'Land':h.name,'The boat hove to and waited for you. Bring her in.');hint(compactLayout()?'Land is close. Hold Row and steer for the beach.':'Land is close. W to row in, A and D to steer for the beach.',9000);}
  ashore?.sync();quiet.wake();
  if(PREVIEW)document.querySelector('.environment-panel').hidden=false;
  syncControlLayout();
  if(!PREVIEW&&!playHintShown){playHintShown=true;syncModeUi(modes.mode,'start');}
  if (!PREVIEW){if(lock)requestLock();else dragMode=true;}
}
function previewWorldArrival(){
  if(!worldArrival||worldArrival.active)return;
  const previous={started,paused};keys.clear();started=false;paused=true;
  audio.setArrivalMix(0);audio.start();
  worldArrival.start(voyage,()=>{started=previous.started;paused=previous.paused;audio.setArrivalMix(1);syncControlLayout();},{at:DEBUG&&params.has('arrivalAt')?Number(params.get('arrivalAt')):null});
}
$('begin').addEventListener('click', begin);
function toggleHelp(){shell.toggle('help');}
function syncNav() {
  const on = !!(voyage && voyage.nav);
  $('navToggle').setAttribute('aria-pressed', String(on));
  $('navState').textContent = on ? 'On' : 'Off';
}
$('navToggle').addEventListener('click', () => {
  if (!voyage) return;
  voyage.nav = !voyage.nav;
  // Start the reckoning honestly from where the boat really is
  if (voyage.nav) voyage.est = { lat: voyage.lat, lng: voyage.lng, track: [[voyage.t, +voyage.lat.toFixed(4), +voyage.lng.toFixed(4)]] };
  saveVoyage(voyage);
  syncNav();
  if (minimap) minimap.update(voyage, true);
});

function showLandfall() {
  if(!voyage.landfall)return;
  shell.close();keys.clear();
  radio.setOpen(false);
  if (locked) { dragMode = true; document.exitPointerLock(); }
  const L = voyage.landfall;
  const days = Math.max(0, (L.t - voyage.start) / 864e5);
  $('landfallPlace').textContent = L.name === 'an unnamed shore' ? 'An unnamed shore' : L.name;
  $('landfallText').textContent = `After ${humanDuration(L.t - voyage.start)} at sea you have reached land. The boat travelled ${Math.round(voyage.dist / 1000).toLocaleString()} km from Point Nemo, and this is the course it actually took.`;
  $('landfallStats').innerHTML = '';
  const stats = [['Days at sea', days.toFixed(1)], ['Distance', `${Math.round(voyage.dist / 1000).toLocaleString()} km`], ['Landfall', `${Math.abs(L.lat).toFixed(2)}° ${L.lat < 0 ? 'S' : 'N'}, ${Math.abs(L.lng).toFixed(2)}° ${L.lng < 0 ? 'W' : 'E'}`]];
  for (const [k, v] of stats) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    $('landfallStats').append(dt, dd);
  }
  if ((voyage.landings?.length ?? 0) > 1) $('landfallText').textContent += ` It is landing number ${voyage.landings.length} of this voyage.`;
  shell.openModal($('landfall'), { initialFocus: $('stayAshore') });
  requestAnimationFrame(() => drawVoyageChart($('chart'), land, voyage));
}
$('stayAshore').addEventListener('click', () => shell.closeModal($('landfall')));
$('chartLeave').addEventListener('click', () => { shell.closeModal($('landfall')); ashore?.depart(); });
let endArmed = 0;
$('newVoyage').addEventListener('click', () => {
  // Ending weeks at sea takes a second, deliberate press.
  if (!endArmed) { $('newVoyage').textContent = 'Press again to end this voyage'; endArmed = setTimeout(() => { endArmed = 0; $('newVoyage').textContent = 'End this voyage and start again'; }, 5000); return; }
  clearTimeout(endArmed); endArmed = 0; $('newVoyage').textContent = 'End this voyage and start again';
  shell.closeModal($('landfall')); if (modes.mode === 'shore') modes.aboard();
  const keep = voyage.playlist;
  clearVoyage();
  voyage = newVoyage(now());
  voyage.playlist = keep;
  log.attach(voyage);
  saveVoyage(voyage);
  origin = null;
  arrivalPlayed=false;returningVoyage=false;started=false;paused=true;
  begin();
});

/* ---------- World state ---------- */
let origin = null;
let islands = null;
const sm = {};
const SMOOTH_KEYS = ['cover', 'precip', 'dark', 'cirrus', 'cloudBase', 'cloudTop', 'visibility', 'gradE', 'gradN', 'speed', 'u', 'v', 'swellH','heat','temperature'];
const tmpLocal = {};
const eyePos = new THREE.Vector3(), paddlerLocalEye=new THREE.Vector3(), eyeQuat = new THREE.Quaternion(), lookQuat = new THREE.Quaternion(), lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const fwd = new THREE.Vector3();
const lampPos = new THREE.Vector3();
let lanternOn = false;
const boatWater=createBoatWater({canoe,ocean,spray,lensRain,audio});
const hullSpray=createHullSpray({canoe,ocean,spray});
const boatReflections=createBoatReflections(renderer,scene,canoe,ocean,{mobile:isTouch});
let flash = 0;
let minimap = null;
const boatSpot = {};
const sunV = new THREE.Vector3(), moonV = new THREE.Vector3();

// Distance to the nearest land, searched outward in widening rings and refreshed every few seconds.
// In navigator mode it is measured from where you reckon you are, not where the boat really is.
let landDist = { at: -Infinity, text: '' }, nearestLand = null;
function updateLandDistance(elapsed) {
  if (!land || elapsed - landDist.at < 4) return;
  landDist.at = elapsed;
  const reckon = voyage.nav && voyage.est;
  const lat = reckon ? voyage.est.lat : voyage.lat, lng = reckon ? voyage.est.lng : voyage.lng;
  let best = { d: Infinity };
  for (const r of [300e3, 1200e3, 3500e3, 8000e3]) {
    best = land.nearestCoast(lat, lng, r);
    if (best.d <= r) break;
  }
  // The launch's plotter is a GPS instrument: it always uses the boat's true position.
  let truth = best;
  if (reckon) for (const r of [300e3, 1200e3, 3500e3, 8000e3]) { truth = land.nearestCoast(voyage.lat, voyage.lng, r); if (truth.d <= r) break; }
  nearestLand = Number.isFinite(truth.d) && Number.isFinite(truth.lat) ? { d: truth.d, bearing: bearing(voyage.lat, voyage.lng, truth.lat, truth.lng) } : null;
  const out = $('landOut');
  if (!Number.isFinite(best.d)) { out.textContent = ''; return; }
  if (voyage.landfall && !reckon) { out.textContent = `Ashore · ${voyage.landfall.name === 'an unnamed shore' ? 'unnamed shore' : voyage.landfall.name}`; return; }
  const km = best.d / 1000;
  const n = km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString();
  out.textContent = `${reckon ? '≈ ' : ''}${n} km to land`;
  out.title = best.poly && best.poly.name ? `Nearest land: ${best.poly.name}${reckon ? ' (by your reckoning)' : ''}` : 'Distance to the nearest land';
}

const clock = new THREE.Clock();
let lastSave = 0, lastHud = 0, firstFrame = true, prevHeave = 0, lastHelmUi = 0, lastShip = null, lastFishContext = null;
const off = new THREE.Vector2();
let evolve = 0;

function foldStudioForReview(){const body=document.getElementById('environmentBody');if(body&&!body.hidden)document.getElementById('foldEnvironment')?.click();}
function previewSmallLife(kind){foldStudioForReview();fishing?.equip(false);resetStudioCamera(-.65);canoe.fishingSeat(true);yawRel=1.35;const c=camNear.clone();if(voyage.boat==='launch')c.position.set(.85,1.85,2.3).applyMatrix4(canoe.group.matrixWorld);const d=new THREE.Vector3(-1,0,-.2).applyAxisAngle(new THREE.Vector3(0,1,0),-voyage.heading*DEG);c.lookAt(c.position.clone().add(d));const context=environment?.fishHabitat==='reef'?{lat:-20,temperature:26,depth:18,coastKm:.5,reef:true}:environment?.fishHabitat==='warm'?{lat:-20,temperature:26,depth:3000,coastKm:1000}:{lat:voyage.lat};marineLife.preview(kind,c,clock.elapsedTime,context);}
function prepareFishingPreview(){if(voyage.boat!=='launch')return;throttle.neutral();modes.walk();walker.place(-0.05,-1.75);seatBlend=1;walker.eyeLocal(seatTo);seatNow.copy(seatTo);yawRel=2.4;}
function lerp3(a, b, f) { return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * f); }
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.1);
  worldArrival?.update(document.hidden?0:dt);
  if(worldArrival?.active)audio.setArrivalMix(worldArrival.state.audio);
  const elapsed = clock.elapsedTime;
  if (started && !paused && !document.hidden && !worldArrival?.active) resolution.update(rawDt);
  const seaReview=PREVIEW&&params.has('waveAt')&&Number.isFinite(Number(params.get('waveAt')));
  const waveTime=seaReview?Number(params.get('waveAt')):elapsed;
  const tNow = now();
  if(liveEnabled()&&!document.hidden&&elapsed>=nextWeatherCheck){nextWeatherCheck=elapsed+30;liveWeather.refresh(voyage.lat,voyage.lng);}

  /* ----- Simulation ----- */
  if (catchingUp) { cond ??= calmConditions(); }
  else if (!voyage.landfall && !(voyage.holding && !started)) {
    const gap = (tNow - voyage.t) / 1000;
    if (gap > 5) {
      const r = catchUp(voyage, tNow, land, (conditions) => log.tick(conditions.w),simCache);
      if (r.held) noteHolding();
      if (r.away > 30 * 60e3) log.add(`Away from the boat for ${humanDuration(r.away)} and travelled ${(r.distance / 1000).toFixed(1)} km. ${voyage.sail ? 'She sailed on by herself.' : 'She drifted on the wind and current.'}`, 'away');
      if (started && r.away > 60000) toast(`You were away for ${humanDuration(r.away)} and travelled ${(r.distance / 1000).toFixed(1)} km. ${voyage.sail ? 'The boat kept sailing on its heading.' : 'The boat drifted with the wind and current.'}`, 5000);
      // A short absence (a hidden tab, a stalled frame) keeps the scene's origin, so a cast survives it.
      if (r.distance > 500) origin = null;
    }
    // One meaning per key in the current mode; walking never steers or drives the launch.
    const mode=modes.mode,launch=voyage.boat==='launch';
    const canAct=started&&!paused&&!inspection.active&&!binoculars.active&&!shell.modalOpen&&!worldArrival?.active;
    const h=action=>canAct&&heldAction(mode,action,keys);
    let steer=0,rowing=false;
    if(canAct&&mode==='row'){rowing=h('row')||touchInput.paddle;steer=(h('steerRight')||touchInput.right?1:0)-(h('steerLeft')||touchInput.left?1:0);}
    if(launch){
      if(canAct&&mode==='helm'){throttle.update(dt,h('throttleUp')||touchInput.throttleUp,h('throttleDown')||touchInput.throttleDown);steer=(h('steerRight')||touchInput.right?1:0)-(h('steerLeft')||touchInput.left?1:0);}
      if(mode==='walk'||mode==='fish'){
        const moving=canAct&&mode==='walk';
        walker.update(dt,{forward:moving?(h('forward')||touchInput.forward?1:0)-(h('back')||touchInput.back?1:0):0,right:moving?(h('right')||touchInput.right?1:0)-(h('left')||touchInput.left?1:0):0,yaw:yawRel,brisk:h('brisk')});
        walker.eyeLocal(seatTo);
        if(moving&&walker.nearHelm()&&!fishing?.active)hint(compactLayout()?'Tap Use to take the helm.':'E  Take the helm',1200);
      }
      if(seatBlend<1){seatBlend=Math.min(1,seatBlend+dt/Math.max(.05,seatDuration));const k=seatBlend*seatBlend*(3-2*seatBlend);seatNow.lerpVectors(seatFrom,seatTo,k);}else seatNow.copy(mode==='helm'?helmEyeLocal:seatTo);
      canoe.setSeat(seatNow);
    }
    if(yawEase){yawRel+=(yawEase.to-yawRel)*(1-Math.exp(-dt*yawEase.rate));if(Math.abs(yawEase.to-yawRel)<.005)yawEase=null;}
    const input = {
      paddleRequested: !launch && rowing,
      paddle: 0,
      paddleForce: paddleDrive(canoe.getPaddlePose(),mode==='row'&&!launch&&canAct&&!document.hidden&&rawDt<=.3),
      steer,
      throttle: launch ? throttle.value : undefined
    };
    const g = Math.max(0, (tNow - voyage.t) / 1000);
    if(ashore?.leaving){steer=0;rowing=false;}
    cond = step(voyage, g, ashore?.leaving?{...input,steer:0,paddleForce:0}:input, ashore?.ignoreLand()?null:land, simCache);
    cond.input = input;
    if (started) log.tick(cond.w);
  } else {
    // Aground, ashore or waiting off a coast: the weather and the clock go on, the boat stays.
    voyage.t = Math.max(voyage.t, tNow);
    cond = calmConditions();
    if (fishing?.active || !started) keys.delete('KeyW');
  }
  // The outline was crossed before the detailed shore had been built (a very fast approach).
  if (voyage.landfall && !voyage.landfall.met) { voyage.landfall.met = true; if (!voyage.landings?.some((p) => p.t === voyage.landfall.t)) ashore?.touchBottom(); }

  let w = environment ? (environment.journey?journeyWeather(cond.w,voyage.lat,voyage.lng,environment.journeyStart+(tNow-environment.journeyStart)*20,environment.journeyStart,12345):{...cond.w,...previewWeather(environment)}) : DEBUG && window.__sea ? { ...cond.w, ...window.__sea } : cond.w;
  if(environment?.fronts && fronts.previewing){
    const influence=fronts.influence,dir=fronts.windDirection;
    w={...w,cover:Math.max(w.cover,influence.cover),precip:Math.max(w.precip,influence.rain),dark:Math.max(w.dark,influence.darkness),u:w.u+dir.u*influence.windBoost,v:w.v+dir.v*influence.windBoost};
    w.speed=Math.hypot(w.u,w.v);w.from=(Math.atan2(-w.u,-w.v)/DEG+360)%360;
  }
  const kS = firstFrame ? 1 : 1 - Math.exp(-dt / 3);
  w.heat=Number.isFinite(w.heat)?w.heat:0;w.temperature=Number.isFinite(w.temperature)?w.temperature:20;
  for (const k of SMOOTH_KEYS) sm[k] = sm[k] === undefined ? w[k] : sm[k] + (w[k] - sm[k]) * kS;
  // Interpolate bearings across north; marine height/period stay optional when offline.
  for(const key of ['from','swellFrom','windWaveFrom']){
    if(Number.isFinite(w[key]))sm[key]=sm[key]===undefined?w[key]:(sm[key]+(((w[key]-sm[key]+540)%360)-180)*kS+360)%360;
    else delete sm[key];
  }
  for(const key of ['swellPeriod','windWaveH','windWavePeriod']){
    if(Number.isFinite(w[key]))sm[key]=sm[key]===undefined?w[key]:sm[key]+(w[key]-sm[key])*kS;
    else delete sm[key];
  }

  /* ----- Placement ----- */
  if (!origin || distance(voyage.lat, voyage.lng, origin.lat, origin.lng) > 20000) { origin = { lat: voyage.lat, lng: voyage.lng }; whaleWater.clear(); }
  toLocal(voyage.lat, voyage.lng, origin.lat, origin.lng, tmpLocal);
  const bx = seaReview?0:tmpLocal.x, bz = seaReview?0:tmpLocal.z;

  /* ----- Sky ----- */
  const skyT=skyTime(tNow,voyage.lng,{mode:conditionsMode,hour:environment?.hour});
  const bodies = skyBodies(skyT, voyage.lat, voyage.lng);
  bodyDir(bodies.sun, sunV);
  bodyDir(bodies.moon, moonV);
  const e = bodies.sun.alt / DEG;
  nightNow = e < -6;
  const p = palette(e);
  const moonLight = clamp01((bodies.moon.alt / DEG + 2) / 20) * bodies.illum;
  const night = clamp01((-e - 2) / 10);
  const ml = moonLight * night;
  const overcast = smoothstep(0.55, 0.95, sm.cover);
  const dark = sm.dark;
  const greyMix = Math.min(0.85, overcast * 0.6 + dark * 0.35);
  const dim = 1 - 0.38 * dark - 0.12 * overcast;
  const lumOf = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  let hor = p.hor.map((v, i) => v + ml * [0.03, 0.04, 0.055][i]);
  let zen = p.zen.map((v, i) => v + ml * [0.01, 0.02, 0.04][i]);
  const hl = lumOf(hor), zl = lumOf(zen);
  hor = lerp3(hor, [hl * 0.92, hl * 0.96, hl * 1.02], greyMix).map((v) => v * dim);
  zen = lerp3(zen, [zl * 1.1, zl * 1.15, zl * 1.25], greyMix).map((v) => v * dim);
  const su = sky.uniforms;
  su.uSunDir.value.copy(sunV);
  su.uMoonDir.value.copy(moonV);
  su.uZen.value.set(...zen);
  su.uHor.value.set(...hor);
  su.uGlow.value.set(...p.glow.map((v) => v * (1 - greyMix)));
  su.uSunCol.value.set(...p.sun.map((v) => v * (1 - 0.55 * dark)));
  su.uStars.value = p.star * smoothstep(250,2400,sm.visibility) * (1 - moonLight * 0.35) * (environment?.starStrength ?? 1);
  su.uMoonLight.value = moonLight;
  su.uMoonRadius.value=.0085*(environment?.moonScale ?? 1.5);
  su.uUseLunarMap.value=environment?.lunarSurvey===false?0:1;
  su.uDarkness.value = dark;su.uSeaFog.value=1-smoothstep(350,2400,sm.visibility);

  /* ----- Lightning in heavy squalls ----- */
  const stormy = Math.max(0, Math.min(1, (sm.precip - 0.35) * 1.6)) * Math.max(0, Math.min(1, (dark - 0.25) * 2));
  const recordedFlash=audio.consumeLightning();if(started&&recordedFlash>0){flash=Math.max(flash,recordedFlash);log.storm();}
  if (started && stormy > 0 && !audio.recordedThunder && Math.random() < dt * stormy * 0.12) {
    flash = 0.7 + Math.random() * 0.8;
    const distKm = 1 + Math.random() * 9;
    audio.thunder(distKm / 0.343, Math.min(1, 2.2 / distKm + 0.25));
    log.storm();
  }
  if (flash > 0.001) {
    const f = flash * (0.6 + 0.4 * Math.sin(elapsed * 90));
    su.uZen.value.addScalar(f * 0.5);
    su.uHor.value.addScalar(f * 0.6);
    flash *= Math.exp(-dt * 9);
  }
  su.uTime.value = waveTime;

  /* ----- Clouds move with the wind at their height ----- */
  // Clouds ride the stronger wind aloft; drift is quickened so their motion reads across the sky
  const cu = sm.u * 4.5, cv = sm.v * 4.5;
  off.x += (cu - cond.ve) * dt;
  off.y += -(cv - cond.vn) * dt;
  evolve += dt * 3.2;
  const cuni = sky.cloudUniforms;
  cuni.uOff.value.copy(off);
  cuni.uEvolve.value = evolve;
  cuni.uCoverage.value = Math.pow(sm.cover, 1.1) * 0.95;
  cuni.uCovGrad.value.set(sm.gradE * 20, -sm.gradN * 20);
  cuni.uCB.value = sm.cloudBase;
  cuni.uCT.value = Math.max(sm.cloudBase + 900, Math.min(7500, sm.cloudTop));
  cuni.uCirrus.value = sm.cirrus;

  /* ----- Sea ----- */
  const windTo = Math.atan2(sm.u, sm.v);
  exceptionalWaves.update(dt,camNear,{time:waveTime,swell:sm.swellH,wind:sm.speed,heading:(sm.swellFrom+180)*DEG,playing:started&&!paused,enabled:environment?.exceptionalWaves!==false});
  const whitecap = Math.min(0.7, 3.84e-6 * Math.pow(sm.speed, 3.41) * 6);
  const ou = ocean.uniforms;
  ocean.setSea(sm.speed, windTo, sm.swellH, (sm.swellFrom + 180) * DEG, whitecap, (environment?.seaImpacts===false?0:Math.min(1, sm.precip)*(environment?.rainImpactStrength??1)),(Number.isFinite(sm.windWaveH)||Number.isFinite(sm.swellPeriod))?{windWaveH:sm.windWaveH,windWavePeriod:sm.windWavePeriod,windWaveFrom:sm.windWaveFrom,swellPeriod:sm.swellPeriod}:null);
  ou.uTextureDetail.value=marineAssets?.water?(environment?.waterDetail??1):0;
  ou.uFoamDetail.value=environment?.foamDetail??1;
  ou.uOpticsDetail.value=environment?.waterOptics===false?0:1;
  if(marineAssets){marineAssets.strength.value=environment?.materialDetail??1;marineAssets.setSail(environment?.sailWeave??'linen');}
  if(environment){const status=$('surfaceStatus');if(status)status.textContent=marineReview.failed.length?'Some detail maps could not load; original surfaces remain available.':marineReview.loaded?'Downloaded surface detail ready · original boat colours retained':'Loading surface detail…';}
  ou.uFog.value.set(...hor);
  ou.uVis.value = sm.visibility;
  ou.uWaveT.value = waveTime;
  const cold = smoothstep(22, 50, Math.abs(voyage.lat));
  const lum = Math.max(0.05, Math.min(1, (e + 10) / 20)) * (1 - 0.35 * dark) + ml * 0.15;
  const body = lerp3([0.015, 0.085, 0.15], [0.025, 0.07, 0.085], cold).map((v) => v * lum);
  // A small scotopic floor keeps swell readable without inventing moonlight.
  const nightFloor=smoothstep(0,-.15,sunV.y)*(.50+.50*darkAdaptation)*(1-.35*dark);
  for(let i=0;i<3;i++)body[i]=Math.max(body[i],[.028,.052,.082][i]*nightFloor);
  ou.uBody.value.set(...body);

  /* ----- Lantern: lit automatically after dusk unless the player chooses otherwise ----- */
  lanternOn = voyage.lantern === true || (voyage.lantern !== false && sunV.y < 0.02);

  const eyeTarget = lanternOn && pitch < 0.25 ? 0.72 : 1.25;
  darkAdaptation += (eyeTarget-darkAdaptation)*(1-Math.exp(-dt/(eyeTarget>darkAdaptation?18:2.5)));
  sky.setNightVision(darkAdaptation);

  /* ----- Canoe and paddler ----- */
  const relWind = ((((w.from - voyage.heading) % 360) + 540) % 360) - 180;
  canoe.update({
    x: bx, z: bz, headingDeg: voyage.heading, rain: Math.max(sm.precip,boatWater.wetness),
    paddling: !!cond.input.paddleRequested,paddleTimeScale:(environment?.paddleSlow ? .3 : 1), sailUp: voyage.sail,
    apparentFromRel: relWind, windSpeed: sm.speed, lantern: lanternOn,
    t: elapsed, dt, rawDt, waveT: waveTime, ocean,
    light: [0, 1, 2].map((i) => p.sun[i] * smoothstep(-0.04, 0.08, sunV.y) * (1 - 0.6 * dark) * 0.6 + hor[i] * 0.35),
    onSailFlap: strength=>audio.sailFlap(strength),
    onPaddleWater: event=>paddleFeedback.water(event,elapsed)
  });
  canoe.eye(eyePos, eyeQuat);
  paddlerHands.update(dt,canoe.getPaddlePose(),{seat:canoe.seat,eye:canoe.group.worldToLocal(paddlerLocalEye.copy(eyePos)),visible:!ashore?.onFoot&&!fishing?.active&&voyage.boat!=='launch'&&started&&!paused&&!voyageCamera.external&&!inspection.active&&!window.__cam&&!window.__moonCam&&!window.__birdCam&&(!environment||environment.hands)});
  hullRain.update(dt,Math.min(1,sm.precip),hor,{enabled:environment?.boatImpacts!==false,strength:environment?.rainImpactStrength??1});
  boatProps?.update(dt,Math.min(1,Math.max(sm.precip,boatWater.wetness)),radio.mediaState());gps.update(dt,elapsed);anbernic.update(dt,elapsed);guidance.update(voyage,gps.route,gps.state,started&&!paused&&!inspection.active&&!binoculars.active&&!worldArrival?.active);if(gps.route!==previousRoute){previousRoute=gps.route;if(gps.route&&started&&!shell.current&&!inspection.active)shell.open('map');}const music=radio.mediaState(),audible=music.on&&(music.mode==='TAPE'?music.spotify.playing:music.status.toLowerCase().includes('on air'));playingChip.hidden=!audible||!started||paused||inspection.active;playingChip.textContent=music.mode==='TAPE'?'♫ Spotify':'♫ '+(music.station||'Radio');

  /* ----- Glowing water, wake, spray and hull sounds ----- */
  const bio = (environment && !environment.bio ? 0 : 1) * smoothstep(0.02, -0.12, sunV.y) * (1 - 0.35 * moonLight) * (environment?.bioStrength ?? 1.8);
  ou.uBio.value = environment && !environment.bio ? 0 : bio;
  ou.uHullSpeed.value = Math.abs(voyage.speed);
  ou.uSunVis.value = 1 - overcast * 0.9 - dark * 0.1;
  const heaveRateNow = (canoe.heave - prevHeave) / Math.max(dt, 1e-3);
  ou.uBoatMotion.value = Math.min(1.5, Math.abs(heaveRateNow)*.65);
  boatWater.update(dt,waveTime,Math.abs(voyage.speed),sm.precip,{view:started&&!paused&&!voyageCamera.external&&!inspection.active&&!window.__cam&&!window.__birdCam});
  if (Math.random() < dt * Math.max(0,sm.speed-5)*.002) audio.creak(0.4 + Math.random() * 0.4);
  audio.setLantern(lanternOn ? 1 : 0);
  // Hull spray from the waterline contacts; the wind carries some of it aboard and onto the view.
  const airWind={u:sm.u,v:-sm.v},aboardView=started&&!paused&&!voyageCamera.external&&!inspection.active&&!window.__cam&&!window.__birdCam;blowView=aboardView;
  const thrown=hullSpray.update(dt,waveTime,{wind:airWind,scale:environment?.hullSpray??1});
  if(thrown.aboard>0)boatWater.addWet(thrown.aboard*dt*.04);
  const sunTint=p.sun.map(v=>v*smoothstep(-0.04,0.06,sunV.y)*(1-dark)*.45);
  spray.update(dt, hor, bio,waveTime,{wind:airWind,camera:camNear,onLens:aboardView?(x,y,r)=>lensRain.addDrop(x,y,r):null,sun:sunTint});
  lookEuler.set(pitch, yawRel, 0, 'YXZ');
  lookQuat.setFromEuler(lookEuler);
  if (ashore && !catchingUp) {
    const free = started && !paused && !shell.modalOpen && !worldArrival?.active, on = (a) => free && heldAction('shore', a, keys);
    ashore.update(dt, { yaw: voyage.heading * DEG - yawRel, brisk: on('brisk'), input: { forward: (on('forward') || free && touchInput.forward ? 1 : 0) - (on('back') || free && touchInput.back ? 1 : 0), right: (on('right') || free && touchInput.right ? 1 : 0) - (on('left') || free && touchInput.left ? 1 : 0) } });
    if (started && !voyage.landfall) ashore.checkKeel();
  }
  camNear.position.copy(eyePos);
  camNear.quaternion.copy(eyeQuat).multiply(lookQuat);
  voyageCamera.apply(camNear,dt,{boat:canoe.group,heading:voyage.heading*DEG,eyePosition:eyePos,eyeQuaternion:eyeQuat,yaw:yawRel,pitch,ocean,time:waveTime,forceAboard:binoculars.active||inspection.active||fishing?.active});
  if(!binoculars.active&&Math.abs(camFar.fov-camNear.fov)>.005){camFar.fov=camNear.fov;camFar.updateProjectionMatrix();}
  if (ashore?.onFoot) ashore.camera(camNear, voyage.heading * DEG - yawRel, pitch, lookEuler);
  if (DEBUG && window.__cam) {
    // Debug orbit camera: offset from the boat in its own frame, looking at the hull
    const c = window.__cam;
    const off = new THREE.Vector3(c[0], c[1], c[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), -voyage.heading * DEG);
    camNear.position.copy(canoe.group.position).add(off);
    camNear.lookAt(canoe.group.position.x, canoe.group.position.y+(canoe.seat.y>1?1.1:0), canoe.group.position.z);
  }
  if (DEBUG && window.__birdCam && wildlife.active && wildlife.position) {
    camNear.position.copy(wildlife.position).add(new THREE.Vector3(-5,2,6));
    camNear.lookAt(wildlife.position);
  }
  if(PREVIEW && window.__moonCam){camNear.lookAt(camNear.position.clone().addScaledVector(moonV,1000));}
  if(binoculars.active){camNear.fov=camFar.fov=binoculars.fov;camNear.updateProjectionMatrix();camFar.updateProjectionMatrix();}
  worldArrival?.applyCamera(camNear,canoe.group.position,voyage.heading);
  camFar.position.copy(camNear.position);
  camFar.quaternion.copy(camNear.quaternion);
  camNear.updateMatrixWorld();
  camFar.updateMatrixWorld();
  meteors.update(dt,camFar,{time:elapsed,sunAltitude:e,cloudCover:sm.cover,playing:started&&!paused,enabled:!environment||environment.meteors});
  fronts.update(dt,camNear,{time:elapsed,windU:sm.u,windV:sm.v,rain:sm.precip,cover:sm.cover,darkness:sm.dark,sunAltitude:e,tint:hor,enabled:!environment||environment.fronts,playing:started&&!paused,flash,journeyKind:w.journeyKind,journeyProgress:w.journeyProgress});
  skyOptics.update(dt,camFar,{sunAltitude:e,moonAltitude:Math.asin(moonV.y)/DEG,moonLight,rain:sm.precip,cover:sm.cover,cirrus:sm.cirrus,visibility:sm.visibility,enabled:environment?.rainbows!==false,halos:environment?.halos!==false});

  {const af=(relWind+180)*DEG;flagUniforms.uFlagTime.value=elapsed;flagUniforms.uFlagWind.value=sm.speed;flagUniforms.uFlagStream.value.set(-Math.sin(af),-Math.cos(af));}
  if(motorboat&&voyage.boat==='launch'){
    const sw=launchSwitches(),night=clamp01((-e+2)/10),appFrom=(relWind+180)*DEG;
    motorboat.update(dt,voyage.speed,cond.input?.steer||0,throttle.value,{radarOn:sw.radar,time:elapsed,night,wet:Math.min(1,Math.max(sm.precip,boatWater.wetness)),wind:sm.speed,flagDir:new THREE.Vector3(Math.sin(appFrom),0,Math.cos(appFrom)),floodOn:sw.flood,domeOn:sw.cabin});
    const echoes=[];const near=nearestLand;if(near&&Number.isFinite(near.d)){const e1=radarEcho(near.bearing,near.d,voyage.heading,.14,1);if(e1)echoes.push(e1);}
    if(lastShip&&elapsed-lastShip.t<3){const d=lastShip.p.clone().sub(canoe.group.position),dist=Math.hypot(d.x,d.z),brg=(Math.atan2(d.x,-d.z)/DEG+360)%360,e2=radarEcho(brg,dist,voyage.heading,.04,1);if(e2)echoes.push(e2);}
    instruments?.update(dt,elapsed,voyage,{throttle:throttle.value,steer:cond.input?.steer||0,echoes,route:gps.route,leg:gps.state?.leg,navState:gps.state,sog:cond.sog,landDist:near?.d,landBearing:near?.bearing,scaleNm:4});
    if(modes.mode==='helm'&&elapsed-lastHelmUi>.2){lastHelmUi=elapsed;const t=throttle.value,bar=modeHud.querySelector('.helm-throttle');modeHud.querySelector('.helm-throttle-label').textContent=throttle.label();bar.style.setProperty('--t',t.toFixed(3));bar.setAttribute('aria-valuenow',String(Math.round(t*100)));modeHud.querySelector('.helm-speed').textContent=`${(Math.abs(voyage.speed)*1.944).toFixed(1)} kn${voyage.speed<-.05?' astern':''} · ${String(Math.round(voyage.heading)).padStart(3,'0')}°`;}
  }
  const lampLevel = canoe.lamp(lampPos);
  ou.uLantern.value.set(lampPos.x, lampPos.y, lampPos.z, lampLevel * 1.6);
  sky.dome.position.copy(camNear.position);
  sky.setOrientation(equatorialToLocal(skyT, voyage.lat, voyage.lng), camNear.position);
  ocean.mesh.position.set(camNear.position.x, 0, camNear.position.z);

  /* ----- Land ----- */
  if (islands) {
    islands.uniforms.uFog.value.set(...hor);
    islands.uniforms.uVis.value = sm.visibility * 1.6;
    const anchors = islands.update(voyage.lat, voyage.lng, origin, camNear.position, tNow);
    const capStrength = 0.18 + 0.3 * smoothstep(-0.05, 0.3, sunV.y);
    for (let i = 0; i < 4; i++) {
      const a = anchors[i];
      cuni.uIsles.value[i].set(a ? a.x : 0, a ? a.z : 0, a ? a.r : 1, a ? capStrength : 0);
    }
    birds.update(dt, camNear.position, islands.nearest, e);
    shore?.update(dt, waveTime, { lat: voyage.lat, lng: voyage.lng, origin, nearest: islands.nearest, wind: sm.speed, swell: sm.swellH, hold: !!voyage.landfall && shore.ready });
  }

  feedingBirds.update(dt,camNear,{time:elapsed,playing:started&&!paused,daylight:e>4,windSpeed:sm.speed,enabled:!environment||environment.birds!==false,currentU:cond?.c?.u??0,currentV:cond?.c?.v??0});
  if(feedingBirds.active&&!flockNoticed&&started&&!paused){flockNoticed=true;const c=feedingBirds.center,d=Math.hypot(c.x-camNear.position.x,c.z-camNear.position.z),br=(Math.atan2(c.x-camNear.position.x,-(c.z-camNear.position.z))*180/Math.PI+360)%360;toast(`Birds are diving on a patch of water ${Math.round(d/10)*10} m off, bearing ${Math.round(br)}°. Fish are feeding there.`);}else if(!feedingBirds.active)flockNoticed=false;
  wildlife.update(dt,camNear,{lat:voyage.lat,windFrom:w.from*DEG,windSpeed:sm.speed,time:elapsed,sunAltitude:e,enabled:!environment || environment.birds,playing:started && !paused && (!environment || environment.birds)});

  whaleWater.update(dt);whales.update(dt,camNear,{wind:airWind,time:elapsed,windSpeed:sm.speed,sunAltitude:e,playing:started && !paused,enabled:!environment || environment.whales,ships:!environment||environment.ships,lat:voyage.lat,nearestLand:islands?.nearest?.d??Infinity,tint:hor});

  /* ----- Light for the boat ----- */
  const sunUp = smoothstep(-0.04, 0.06, sunV.y);
  if (sunUp > 0.01) {
    sunLight.position.copy(canoe.group.position).addScaledVector(sunV, 100);
    sunLight.color.setRGB(...p.sun);
    sunLight.intensity = Math.PI * 1.05 * sunUp * (1 - 0.7 * dark);
  } else {
    sunLight.position.copy(canoe.group.position).addScaledVector(moonV, 100);
    sunLight.color.setRGB(0.55, 0.6, 0.72);
    sunLight.intensity = Math.PI * 0.12 * moonLight * clamp01(moonV.y * 4);
  }
  sunLight.target.position.copy(canoe.group.position);
  hemi.color.setRGB(zen[0] * 0.8 + hor[0] * 0.5, zen[1] * 0.8 + hor[1] * 0.5, zen[2] * 0.8 + hor[2] * 0.5);
  hemi.groundColor.setRGB(...body.map((v) => v * 2));
  hemi.intensity = Math.PI * 0.55;

  /* ----- Rain, sound, radio, compass, HUD ----- */
  rain.update(dt, camNear.position, Math.min(1, sm.precip), sm.u, sm.v, hor.map((v) => Math.min(1, v * 1.25 + 0.08)),{enabled:environment?.fallingRain!==false,veil:environment?.rainVeil!==false,strength:environment?.rainDensity??1});
  seaRain.update(dt,camNear.position,Math.min(1,sm.precip),hor,waveTime,{enabled:environment?.seaImpacts!==false,strength:environment?.rainImpactStrength??1});
  const heaveRate = (canoe.heave - prevHeave) / Math.max(dt, 1e-3);
  prevHeave = canoe.heave;
  audio.update(sm.speed, Math.hypot(sm.swellH,ocean.hsWind), Math.min(1, sm.precip), heaveRate, nightNow,{sail:voyage.sail});
  radio.update(dt);

  fwd.set(0, 0, -1).applyQuaternion(camNear.quaternion);
  const viewBearing = ((Math.atan2(fwd.x, -fwd.z) / DEG) + 360) % 360;
  compass.update(viewBearing, dt, Math.min(2, Math.abs(heaveRate)));

  if (elapsed - lastHud > 0.5) {
    lastHud = elapsed;
    if(environment){
      const pose=canoe.getPaddlePose();
      environment.rainReview={falling:rain.state.counts,seaImpacts:seaRain.activeCount,boatImpacts:hullRain.activeCount,viewDrops:lensRain.dropCount};
      environment.paddleReview={stage:pose.stage,phase:pose.phase,side:pose.side,submerged:pose.submerged,drive:pose.drive,stroke:pose.strokeId};
      $('paddleStatus').textContent=`${pose.stage.charAt(0).toUpperCase()+pose.stage.slice(1)} · ${pose.rowing?'paired oars':pose.side<0?'left side':'right side'}${environment.paddleSlow?' · 30% speed':''}${pose.submerged?' · blade in water':''}${pose.active?' · '+Math.round(pose.phase*100)+'%':''}`;
      environment.currentWeather={wind:sm.speed,swell:sm.swellH,rain:sm.precip,clouds:sm.cover,darkness:sm.dark};
      environment.frontPreview={active:fronts.previewing,progress:fronts.influence.progress,distance:fronts.distance};
      $('frontStatus').textContent=fronts.previewing?`Front ${(fronts.distance/1000).toFixed(1)} km away · preview ${Math.round(fronts.influence.progress*100)}% · rain ${Math.round(sm.precip*100)}%`:'';
    }
    updateLandDistance(elapsed);
    const d = new Date(environment||conditionsMode==='experience'?skyT+voyage.lng/15*3600e3:tNow);
    $('clockOut').textContent = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}${!environment&&conditionsMode!=='experience'?' UTC':''}`;
    if(!environment){
      const status=liveWeather.status(voyage.lat,voyage.lng,tNow);
      const simulated=!liveEnabled();
      $('conditionsSummary').textContent=conditionsMode==='journey'?(w.journeyName||'Natural weather journey'):simulated?'Experience · simulated':status.weather==='live'&&status.marine==='live'?'Live conditions':status.weather==='cached'||status.marine==='cached'?'Cached forecast':status.pending?'Connecting to weather…':status.weather==='live'?'Live weather · simulated sea':'Simulated conditions';
      $('conditionsValues').textContent=`Cloud ${Math.round(sm.cover*100)}% · wind ${(sm.speed*1.944).toFixed(0)} kn · ${Number.isFinite(w.waveH)?'combined sea '+w.waveH.toFixed(1):'swell '+sm.swellH.toFixed(1)} m`;
      $('conditionsSky').textContent=skyDescription(e,bodies.moon.alt/DEG,bodies.illum);
      const stamp=time=>time?new Date(time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC':'unavailable';
      $('conditionsSource').textContent=conditionsMode==='journey'?'Simulated regional weather journey. The sky follows real geographic time.':simulated?'Simulated weather. The sky follows your local clock.':`Atmosphere: ${status.weather==='live'?'regional forecast':status.weather==='cached'?'cached forecast':'simulated'} (checked ${stamp(status.weatherTime)}). Sea: ${status.marine==='live'?'marine forecast':status.marine==='cached'?'cached forecast':'simulated'} (checked ${stamp(status.marineTime)}). Ocean currents are simulated.`;
    }
    $('dayOut').textContent = `Day ${Math.max(1,Math.floor((tNow - voyage.start) / 864e5) + 1)}`;
    if($('sailOut')){$('sailOut').textContent = voyage.sail ? 'Sail up' : 'Sail down';$('sailOut').classList.toggle('on', voyage.sail);}
    if($('lampOut')){$('lampOut').textContent = lanternOn ? 'Lantern lit' : 'Lantern out';$('lampOut').classList.toggle('on', lanternOn);}
    const shown = voyage.nav && voyage.est ? voyage.est : voyage;
    $('posOut').textContent = `${voyage.nav ? 'Est. ' : ''}${Math.abs(shown.lat).toFixed(2)}° ${shown.lat < 0 ? 'S' : 'N'}  ${Math.abs(shown.lng).toFixed(2)}° ${shown.lng < 0 ? 'W' : 'E'}`;
  }
  if(environment?.journey){const status=document.getElementById('journeyStatus');if(status)status.textContent=w.journeyName||'Weather journey';}
  sky.updateLabels(camNear, window.innerWidth, window.innerHeight);

  if (minimap && !$('mapWrap').hidden) minimap.update(voyage,false,gps);
  if (elapsed - lastSave > 15) { lastSave = elapsed; saveVoyage(voyage); }

  // Item selection shares the moving boat transform; locked view uses its centre.
  itemUnderPointer=null;
  if(started&&!paused&&!fishing?.active&&!inspection.active&&!binoculars.active&&(pointerPosition||locked)){
    const r=canvas.getBoundingClientRect(),p=locked?{x:r.width/2,y:r.height/2}:pointerPosition;
    itemUnderPointer=boatProps?.pick(camNear,p.x,p.y,r.width,r.height)??null;
  }
  $('itemHint').hidden=!itemUnderPointer||inspection.active||binoculars.active;
  boatProps?.highlight(heldItem?.name||itemUnderPointer);
  if(itemUnderPointer)$('itemHint').textContent='Inspect '+({gps:'GPS',anbernic:'Anbernic',walkman:'Walkman'}[itemUnderPointer]||itemUnderPointer);
  // Inspection overlays the continuously rendered voyage, preserving place and sound.

  const fishCoastKm=(islands?.nearest?.d??Infinity)/1000;
  const fishContext={lat:voyage.lat,lng:voyage.lng,temperature:oceanTemperature(voyage.lat,new Date(tNow).getUTCMonth()),motor:voyage.boat==='launch',speed:Math.abs(voyage.speed),coastKm:fishCoastKm,depth:fishCoastKm<1?8:fishCoastKm<5?40:fishCoastKm<30?150:3000,reef:false,hour:(new Date(skyT+voyage.lng/15*3600e3)).getUTCHours(),origin};
  if(environment?.fishHabitat==='warm')Object.assign(fishContext,{lat:-20,temperature:26,depth:3000,coastKm:1000});
  if(environment?.fishHabitat==='reef')Object.assign(fishContext,{lat:-20,temperature:26,depth:18,coastKm:.5,reef:true});
  fishContext.baitNear=feedingBirds.distanceTo(camNear.position)<FLOCK.near;
  lastFishContext=fishContext;
  fishing?.update(dt,elapsed,{playing:started&&!paused,visible:started&&!paused,blocked:inspection.active||binoculars.active||worldArrival?.active,hidden:document.hidden||shell.modalOpen,context:fishContext});
  marineLife.update(dt,elapsed,camNear,{...fishContext,playing:started&&!paused,enabled:started&&!paused,currentU:cond.c?.u??0,currentV:cond.c?.v??0,jellies:environment?.jellyfish!==false,fish:environment?.fishSchools!==false,origin});

  if(environment){const state=marineLife.state,el=document.getElementById('smallLifeStatus');if(el)el.textContent=state.count?`${state.count} ${state.kind==='jelly'?'jellyfish':'fish'} nearby · ${state.first.distanceTo(camNear.position).toFixed(1)} m from view`:'';}
  /* ----- Render ----- */
  sky.renderClouds(firstFrame);
  marineLighting.update(elapsed,environment?.skyReflections!==false);
  const glareSun=new THREE.Vector3().copy(sunV).multiplyScalar(1000).add(camNear.position).project(camNear),sunForward=new THREE.Vector3(0,0,-1).applyQuaternion(camNear.quaternion).dot(sunV);if(sunForward<=0||sunV.y<0)glareSun.set(-10,-10,0);else glareSun.set(glareSun.x*.5+.5,glareSun.y*.5+.5,0);
  lensRain.setIntensity(environment?.screenWaterStrength ?? 2.2);
  lensRain.setRainStrength(environment?.rainDropStrength??1.5);
  lensRain.update(dt, Math.min(1,sm.precip),sm.speed,Math.max(.02,sunUp),elapsed,started && !paused && !voyageCamera.external && !inspection.active && !window.__cam && !window.__birdCam,{drops:environment?.screenDrops!==false,heat:sm.heat||0,sun:glareSun});
  boatReflections.update(camNear,elapsed,{enabled:started&&!paused&&environment?.hullReflections!==false});
  ocean.uniforms.uMarineClarity.value=environment?.marineClarity?1:0;
  marineLife.render(camNear,{light:Math.max(.01,sunUp)*(1-sm.dark*.65),color:sunLight.color,skyColor:hemi.color});
  lensRain.begin();
  renderer.clear();
  renderer.render(scene, camFar);
  renderer.clearDepth();
  renderer.shadowMap.needsUpdate=true;
  // Moon inspection is a sky study; the mast must not obscure the inspected disc.
  if(!(PREVIEW&&window.__moonCam))renderer.render(scene, camNear);
  lensRain.render();
  worldArrival?.render();
  if(inspection.active)inspection.render(dt);
  firstFrame = false;
}

const shoreRest = { track: [], est: null };
function calmConditions() {
  const c = step(Object.assign({}, voyage, shoreRest, { track: [], sail: false }), 0.001, { paddle: 0, steer: 0 }, null, simCache);
  c.input = { paddle: 0, steer: 0 }; c.sog = c.ve = c.vn = 0; return c;
}
function noteHolding() {
  const h = voyage.holding; if (!h) return;
  log.add(`Raised ${h.name === 'an unnamed shore' ? 'an unnamed coast' : h.name} with nobody at the oars. Hove to about ${(h.d / 1000).toFixed(1)} km off to wait.`, 'landfall', h.t);
  if (started) { voyage.holding = null; ashore?.showCard(h.name === 'an unnamed shore' ? 'Land' : h.name, 'The boat hove to and waited for you. Bring her in.'); }
}
function onResize() {
  syncControlLayout();
  const a = window.innerWidth / window.innerHeight;
  for (const c of [camNear, camFar]) { c.aspect = a; c.updateProjectionMatrix(); }
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  worldArrival?.resize();
  radio.resize();
  lensRain.resize();rain.resize();
}
window.addEventListener('resize', onResize);
document.addEventListener('visibilitychange', () => { if (document.hidden && voyage && !catchingUp && !restoring) saveVoyage(voyage); });
window.addEventListener('pagehide', () => { if (voyage && !catchingUp && !restoring) saveVoyage(voyage); });

/* ---------- Coming back: the missed track is drawn as it is worked out ---------- */
let awayResult = null;
async function showReturn() {
  awayResult = null;
  if (voyage.landfall || voyage.holding || now() - voyage.t < 6 * 3600e3) return;
  const box = $('returning'), chart = $('returnChart'), text = $('returnText'), from = voyage.t, began = performance.now();
  catchingUp = true; box.hidden = false; $('loadNote').hidden = true;
  let drawn = -Infinity;
  const paint = () => { drawVoyageChart(chart, land, voyage, { from }); text.textContent = `Day ${Math.floor((voyage.t - voyage.start) / 864e5) + 1} · ${Math.round(voyage.dist / 1000).toLocaleString()} km`; drawn = performance.now(); };
  paint();
  awayResult = await catchUpGently(voyage, now(), land, (conditions) => log.tick(conditions.w), simCache, { onProgress() { if (performance.now() - drawn > 60) paint(); } });
  paint(); catchingUp = false; document.body.dataset.replayMs = String(Math.round(performance.now() - began));
}
const quiet = createQuietInterface({ active: () => started && !paused && !shell.current && !shell.modalOpen && !radio.open && !inspection.active && !fishing?.active && modes.mode !== 'helm' });
const backup = createBackupPanel({ shell, toast, getVoyage: () => voyage, isTest: DEBUG, onRestore(next) { voyage = next; saveVoyage(voyage); restoring = true; location.replace(location.pathname + location.search); } });
let restoring = false;

/* ---------- Boot ---------- */
async function boot() {
  const loader=new GLTFLoader(),boatReady=loadPackedModel(loader,BASE+'models/rowing-boat.glb');boatReady.catch(()=>{});
  const [landData, skyData] = await Promise.all([
    loadPackedJSON(BASE+'data/land-world.json'),
    loadPackedJSON(BASE+'data/sky.json')
  ]).catch(() => fail('The ocean could not load. Check your connection and reload the page.'));
  land = new Land(landData);
  gpsLandData=landData;
  worldArrival=createWorldArrival({renderer,land,isTouch,base:BASE});
  islands = createIslands(scene, land, sky.uniforms);
  shore = createShore(scene, land, islands, ocean, { low: isTouch });
  ashore = createAshore({ shore, modes, log, toast, hint, getVoyage: () => voyage, getOrigin: () => origin, save: saveVoyage, now, duration: humanDuration, compact: compactLayout,
    getBoat: () => { toLocal(voyage.lat, voyage.lng, origin.lat, origin.lng, boatSpot); return boatSpot; }, onChart: showLandfall, step(dry) { if (!dry) audio.splash(.18); },
    onAshore(face) { if (voyageCamera.external) voyageCamera.select('seated'); fishing?.equip(false); dragging = false; yawRel = Math.atan2(Math.sin(voyage.heading * DEG - face), Math.cos(voyage.heading * DEG - face)); pitch = .02; },
    onAboard() { yawRel = 0; pitch = -.12; } });
  modeHud.append(ashore.panel);
  sky.buildStars(skyData);
  minimap = createMinimap($('minimap'), land);
  $('mapIn').addEventListener('click', () => minimap.zoom(-1));
  $('mapOut').addEventListener('click', () => minimap.zoom(1));

  const handheldInfo=await fetch(BASE+'data/anbernic.json').then(r=>r.json());anbernic.setScreenInfo(handheldInfo.screen);

  // Supplied rowing boat and approved Magnific lantern; fallback stays until these arrive
  boatReady.then(async(g) => {
    try {
      const r = canoe.applyRowingBoat(g.scene);
      marineBoat=g.scene;
      boatProps=createBoatProps(canoe,{base:BASE,whenSettled:settingOut,gps,anbernic,layout:voyage.equipmentLayout||{},launchLayout:()=>voyage.launchLayout||null,onMove:(name,pose,vessel)=>{if(vessel==='launch')(voyage.launchLayout??={})[name]=pose;else (voyage.equipmentLayout??={})[name]=pose;},onInspect:inspectEquipment,onAsset:(id,root)=>inspection.register(id,root),register:root=>marineLighting.register(root)});
      for(const id of voyage.stowedEquipment||[])boatProps.setStowed(id,true);
      marineLighting.register(marineBoat);
      if(marineAssets)marineReview.materials=applyMarineDetails(marineBoat,marineAssets);
      ocean.uniforms.uHullSeg.value.set(r.halfLength,r.halfBeam,1,0);
      ocean.uniforms.uHullProfile.value=r.profile;
      fishing=createFishing({scene,camera:camNear,canoe,ocean,spray,base:BASE,audio,toast,storageKey:PREVIEW?'pacific-drift-fishing-studio':'pacific-drift-fishing-v1',register:(id,root)=>inspection.register(id,root),onInspect:inspectEquipment,getBoat:()=>voyage.boat==='launch'?'launch':'rowboat',canFish:canFishHere,
        // Taking the rod changes the controls, not the viewpoint: the player stays where they stand.
        onEquip(on){keys.clear();if(on){foldStudioForReview();shell.close();voyage.sail=false;if(voyageCamera.external){voyageCamera.select('seated');voyageCamera.reset();}pitch=Math.min(pitch,-.05);dragging=false;dragMode=true;if(document.pointerLockElement)document.exitPointerLock();modes.fish();}else modes.endFish();}});
      boatProps.attachCustom('rod',fishing.stowed);modeHud.append(document.querySelector('.fishing-controls'));
      if(voyage.boat==='launch'||(PREVIEW&&params.get('boat')==='launch'))await chooseVessel('launch');
      document.querySelectorAll('[data-vessel]').forEach(el=>el.disabled=false);
      syncModeUi();
      if(PREVIEW&&['jelly','fish','fishing'].includes(params.get('encounter')))setTimeout(()=>{if(!environment)return;begin();environment.marineClarity=params.has('clarity');if(params.get('encounter')==='fishing'){prepareFishingPreview();fishing.previewCatch();}else previewSmallLife(params.get('encounter'));},500);
      if(!window.__cam)pitch=-.20;
    } catch (e) { console.warn('Rowing boat could not be fitted', e); }
  }).catch(error=>console.warn('Boat unavailable',error));
  loadPackedModel(loader,BASE+'models/lantern.glb').then((g) => {
    try { inspection.register('lantern',g.scene.clone(true));canoe.applyLantern(g.scene);marineLighting.register(canoe.lantern); } catch (e) { console.warn('Lantern model could not be fitted', e); }
  }).catch(()=>{});

  if(PREVIEW)voyage=null;
  const fresh = !voyage;
  returningVoyage=!fresh;
  let bootAway = 0, bootAwayDistance = 0;
  if (!voyage) voyage = newVoyage(now());
  if (DEBUG && params.get('at')) {
    const [la, lo] = params.get('at').split(',').map(Number);
    if (Number.isFinite(la) && Number.isFinite(lo)) { voyage.lat = la; voyage.lng = lo; voyage.t = now(); }
  }
  if (DEBUG && params.get('heading')) voyage.heading = Number(params.get('heading')) || 0;
  if (voyage.t > now()) voyage.t = now();
  log.attach(voyage);
  if (!fresh) await showReturn();

  if (!voyage.landfall) {
    const r = awayResult ?? catchUp(voyage, now(), land, (conditions) => log.tick(conditions.w),simCache);
    if (r.held) noteHolding();
    bootAway = r.away;
    bootAwayDistance = r.distance;
    if (!fresh && r.away > 120000) {
      const note = $('awayNote');
      note.hidden = false;
      note.textContent = `You were away for ${humanDuration(r.away)} and travelled ${(r.distance / 1000).toFixed(1)} km. ${voyage.sail ? 'The sail was up and the steering oar lashed, so the boat kept sailing on its heading.' : 'The sail was down, so the boat drifted with the wind and the current.'}${r.held ? ` It raised ${voyage.holding.name === 'an unnamed shore' ? 'land' : voyage.holding.name} and is waiting offshore for you.` : ''}`;
    }
  }
  if(liveEnabled())liveWeather.refresh(voyage.lat,voyage.lng);
  saveVoyage(voyage);
  if (!fresh) {
    $('introLede').textContent = voyage.landfall ? `Your boat is on the beach at ${voyage.landfall.name === 'an unnamed shore' ? 'an unnamed shore' : voyage.landfall.name}.` : voyage.holding ? `${voyage.holding.name === 'an unnamed shore' ? 'Land' : voyage.holding.name} is in sight. The boat waited for you.` : 'The ocean kept moving. Your boat is waiting.';
    $('begin').textContent = 'Continue the voyage';
  }
  log.attach(voyage);
  if (!fresh && bootAway > 30 * 60e3) log.add(`Away from the boat for ${humanDuration(bootAway)} and travelled ${(bootAwayDistance / 1000).toFixed(1)} km. ${voyage.sail ? 'She sailed on by herself.' : 'She drifted on the wind and current.'}`, 'away');
  syncNav();
  $('loadNote').hidden = true;
  $('begin').disabled = false;
  backup.ready();
  setTimeout(setOut,20000);
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)$('arrivalHint').hidden=true;

  if(PREVIEW){
    $('arrivalHint').hidden=true;
    document.body.classList.add('environment-preview');dragMode=true;
    $('introTitle').textContent='Environment studio';
    $('introLede').textContent='Explore the ocean. Change the conditions.';
    $('begin').textContent='Enter environment studio';
    $('homeStudioLink').textContent='Return to your voyage';$('homeStudioLink').href='./';
    environment=createEnvironmentPreview({audio,base:BASE,onArrival:previewWorldArrival,
      onJellyfish(){previewSmallLife('jelly');},
      onFishSchools(){previewSmallLife('fish');},
      onFishing(){resetStudioCamera(-.15);prepareFishingPreview();fishing?.previewCatch();},
      onOptics(kind){
        resetStudioCamera(.15);let bestHour=12,bestScore=Infinity,aim;
        for(let hour=0;hour<24;hour+=.25){const bodies=skyBodies(skyTime(now(),voyage.lng,{hour}),voyage.lat,voyage.lng);const altitude=bodies.sun.alt/DEG,score=Math.abs(altitude-(kind==='halo'?25:12));if(altitude>2&&score<bestScore){bestScore=score;bestHour=hour;aim=bodyDir(bodies.sun,new THREE.Vector3());}}
        if(aim){const v=kind==='halo'?aim:aim.clone().negate();v.y=Math.abs(v.y);const h=voyage.heading*DEG;yawRel=Math.atan2(-v.x,-v.z)+h;pitch=Math.asin(Math.min(.8,v.y));}
        return bestHour;
      },
      onExceptionalWave(){resetStudioCamera(.05);const d=new THREE.Vector3();camNear.getWorldDirection(d);exceptionalWaves.preview(camNear,clock.elapsedTime,Math.atan2(-d.x,d.z),3.2);},
      onView(view){window.__moonCam=false;camNear.fov=camFar.fov=68;camNear.updateProjectionMatrix();camFar.updateProjectionMatrix();window.__birdCam=false;window.__cam=['seat','sky','rowing'].includes(view)?null:view.split(',').map(Number);pitch=view==='sky'?.65:view==='rowing'?-.55:-.35;yawRel=0;},
      onPreset(){resetStudioCamera();},
      onMeteor(){resetStudioCamera(.5);meteors.preview(camFar);},
      onFront(){resetStudioCamera(.04);fronts.preview(camNear);},
      onBio(){resetStudioCamera(-.55);voyageCamera.select('follow');voyageCamera.setZoom(.65);yawRel=.8;pitch=.12;voyage.lantern=false;keys.add('KeyW');setTimeout(()=>keys.delete('KeyW'),9000);},
      onMoon(){
        fronts.cancelPreview();sm.cover=0;sm.precip=0;sm.dark=0;firstFrame=true;
        let bestHour=0,bestScore=-Infinity;
        for(let hour=0;hour<24;hour+=.5){const bodies=skyBodies(skyTime(now(),voyage.lng,{hour}),voyage.lat,voyage.lng);const score=bodies.moon.alt-(bodies.sun.alt>-.08?4:0);if(score>bestScore){bestScore=score;bestHour=hour;}}
        window.__moonCam=true;window.__cam=null;window.__birdCam=false;camNear.fov=camFar.fov=30;camNear.updateProjectionMatrix();camFar.updateProjectionMatrix();return bestHour;
      },
      onBird(){if(!wildlife.preview(camNear,Math.atan2(-sm.u,-sm.v)))toast('Albatross is loading. Try again in a moment.');},
      onWhale(kind='humpback'){resetStudioCamera(-.025);whales.preview(camNear,kind);toast('Preparing '+kind+' encounter…');},
      onPaddle(){resetStudioCamera(-.42);keys.add('KeyW');setTimeout(()=>keys.delete('KeyW'),6000);},
      onSingleStroke(side){resetStudioCamera(-.42);keys.delete('KeyW');keys.delete('ArrowUp');touchInput.paddle=false;if(!canoe.requestStroke(side))toast('Let this stroke finish, then preview another.');},
      onClearScreen(){lensRain.clear();},onSpray(){lensRain.splash(1.5);},onSail:toggleSail,onLantern:toggleLantern,
      onThunder(){audio.start();flash=1;audio.thunder(1,1);}
    });
  }
  if (DEBUG && params.has('qa')) {
    const panel = document.createElement('aside');
    panel.className = 'qa-panel';
    panel.innerHTML = `<b>Visual checks · debug voyage</b>
      <div>Sea <button data-sea="0">Calm</button><button data-sea="9">Moderate</button><button data-sea="26">Gale</button></div>
      <div>View <button data-view="seat">Seat</button><button data-view="5,3,4">Port</button><button data-view="-5,3,4">Starboard</button><button data-view="0,3,-6">Bow</button><button data-view="0,4,6">Stern</button><button data-sky="1">Sky</button></div>
      <div><button data-paddle="1">Paddle 12 seconds</button><button data-spray="1">Lens spray</button><button data-bird="1">Albatross preview</button><button data-bird-detail="1">Bird detail</button></div>
      <output id="qaStatus"></output>`;
    panel.addEventListener('click', (event) => {
      if (event.target.dataset.birdDetail) { window.__birdCam=true; wildlife.preview(camNear,0); }
      if (event.target.dataset.bird) { if(!wildlife.preview(camNear,Math.atan2(-sm.u,-sm.v))) toast('Albatross model awaiting asset approval.'); }
      if (event.target.dataset.sky) { window.__birdCam=false; window.__cam=null; pitch=.65; yawRel=0; }
      if (event.target.dataset.paddle) { keys.add('KeyW'); setTimeout(()=>keys.delete('KeyW'),12000); }
      if (event.target.dataset.spray) lensRain.splash(1.5);
      if (event.target.dataset.sea !== undefined) {
        const speed = Number(event.target.dataset.sea);
        window.__sea = { speed, swellH: speed / 5, precip: speed > 18 ? 0.7 : 0, cover: speed > 18 ? 0.85 : 0.25 };
        Object.assign(sm, window.__sea);
      }
      if (event.target.dataset.view) {
        window.__birdCam=false;
        window.__cam = event.target.dataset.view === 'seat' ? null : event.target.dataset.view.split(',').map(Number);
        if (!window.__cam) pitch = -0.35;
      }
    });
    document.body.appendChild(panel);
    setInterval(() => {
      const p = canoe.lantern.position, h = canoe.group.position, mask = ocean.uniforms.uHull.value;
      $('qaStatus').textContent = `Wind ${sm.speed.toFixed(1)} m/s · waves ${ocean.hsWind.toFixed(1)} m\nLantern: ${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)} m\nSea/boat alignment: ${Math.hypot(h.x-mask.x,h.z-mask.y,h.y-mask.z).toFixed(6)} m\nWet wood: ${(canoe.wetness*100).toFixed(0)}% · view drops: ${lensRain.dropCount}\nApproved recordings loaded: ${audio.recordingCount}\nNight sky: ${sky.uniforms.uStars.value.toFixed(2)} · albatross: ${wildlife.active?"in flight":wildlife.ready?"ready":"loading"}`;
    }, 500);
  }
  if (DEBUG) {
    window.__pd = {
      get voyage() { return voyage; },
      get canoe() { return canoe; }, get shore() { return shore; }, get ashore() { return ashore; }, get resolution() { return resolution.ratio; }, showLandfall, get land() { return land; },
      get ocean() { return ocean; },
      get marine(){return marineReview;},
      get conditions(){return {mode:conditionsMode,status:liveWeather.status(voyage.lat,voyage.lng,now()),sample:liveWeather.sample(voyage.lat,voyage.lng,now()),skyTime:skyTime(now(),voyage.lng,{mode:conditionsMode,hour:environment?.hour})};},
      get gear(){return boatProps?.state;},
      get mode(){return modes.mode;},get fishContext(){return lastFishContext;},get walker(){return walker;},get throttle(){return throttle;},get shell(){return shell;},get fishing(){return fishing;},
      takeHelm,leaveHelm,startFishing,chooseVessel,runAction,get whales(){return whales;},get whaleWater(){return whaleWater;},previewWhale(kind){return whales.preview(camNear,kind);},get birds(){return feedingBirds;},previewBirds(distance=60){return feedingBirds.start(camNear,{distance,ahead:true});},
      look(p,y){pitch=p;if(y!==undefined)yawRel=y;},
      get equipment(){return {open:inspection.active,item:inspection.current,binoculars:binoculars.active,media:radio.mediaState()};},
      sea(speed, swellH = speed / 5) { window.__sea = { speed, swellH, precip: speed > 18 ? 0.7 : 0, cover: speed > 18 ? 0.85 : 0.25 }; },
      begin() { started = true; paused = false; $('intro').hidden = true; },
      key(code, down) { if (down) keys.add(code); else keys.delete(code); },
      stars(on) { sky.setLines(on); },
      radio() { radio.setOpen(true); },
      get islands() { return islands.activeCount; },
      profile() {
        const out = [];
        const o = {};
        const h = voyage.heading * DEG;
        for (const d of [0, 2, 4, 6, 8, 12, 20, 40]) {
          // to port of the boat
          const x = canoe.group.position.x - Math.cos(h) * d, z = canoe.group.position.z - Math.sin(h) * d;
          ocean.sample(x, z, clock.elapsedTime, o);
          out.push([d, +o.h.toFixed(2)]);
        }
        return { heave: +canoe.heave.toFixed(2), eye: +camNear.position.y.toFixed(2), port: out };
      },
      dbg() { return { heave: canoe.heave, eye: camNear.position.y, hsWind: ocean.hsWind, swell: sm.swellH, wind: sm.speed, waves: ocean.uniforms.uWaves.value.map((w) => [w.z, +w.w.toFixed(3)]) }; }
    };
  }
  requestAnimationFrame(frame);
}
boot();
