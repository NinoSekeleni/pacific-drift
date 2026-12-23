import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Land} from '../src/geo.js';
import {newVoyage,catchUp,catchUpGently,step,HOLD_OFF,putToSea,recordLanding,thinTracks,saveVoyage,loadVoyage,useStorageKey} from '../src/voyage.js';
import {weatherAt} from '../src/weather.js';
const land=new Land(JSON.parse(fs.readFileSync(new URL('../public/data/land-world.json',import.meta.url))));
const T=Date.parse('2026-12-23T08:00:00Z'),DAY=864e5;
// Edge distance is never further than vertex distance, and is right beside a known shore.
{const v=land.nearestCoast(-25.09,-130.1,50e3),e=land.coastDistance(-25.09,-130.1,50e3);assert.ok(e.d<=v.d+1&&e.d>200&&/Pitcairn/.test(e.poly.name));assert.equal(land.coastDistance(-48.88,-123.39,300e3).d,Infinity);}
// Skipping the coastline in open water changes nothing about where the boat goes.
{const a=newVoyage(T);a.sail=true;const b=structuredClone(a);catchUp(a,T+DAY,land);const cache={};for(let i=0;i<1440;i++)step(b,60,{paddle:0,steer:0},land,cache);assert.ok(Math.abs(a.lat-b.lat)<1e-9&&Math.abs(a.lng-b.lng)<1e-9);}
// Left alone on the bearing that used to end in the results card, the boat now waits offshore.
const away=(hold)=>{const v=newVoyage(T);v.heading=60;v.sail=true;const t=performance.now(),r=catchUp(v,T+45*DAY,land,null,hold?{holdOffshore:true}:{});return{v,r,ms:performance.now()-t};};
{const {v}=away(false);assert.match(v.landfall.name,/Robinson/);}
{const {v,r,ms}=away(true);assert.equal(v.landfall,null);assert.ok(r.held&&/Robinson/.test(v.holding.name));const d=land.coastDistance(v.lat,v.lng,20e3).d;assert.ok(d>900&&d<HOLD_OFF,`waits ${d} m off`);assert.equal(v.sail,false);assert.equal(v.t,T+45*DAY,'time still passes');
 const at=[v.lat,v.lng];catchUp(v,T+60*DAY,land,null,{holdOffshore:true});assert.deepEqual([v.lat,v.lng],at,'and it stays there');
 // Leaving a coast with the wind behind is not mistaken for an arrival, however close in it starts.
 for(const start of [600,900,1500]){const c=newVoyage(T);const w=weatherAt(-25.07,-130.1,T),to=(w.from+180)%360*Math.PI/180;let k=1500;for(;k<9000;k+=20){c.lat=-25.07+Math.cos(to)*k/111195;c.lng=-130.1+Math.sin(to)*k/(111195*Math.cos(25.07*Math.PI/180));if(land.coastDistance(c.lat,c.lng,20e3).d>=start&&!land.landAt(c.lat,c.lng))break;}
  c.heading=(w.from+180)%360;c.sail=true;catchUp(c,T+3*3600e3,land,null,{holdOffshore:true});assert.ok(!c.holding&&!c.landfall&&land.coastDistance(c.lat,c.lng,300e3).d>5000,`left from ${start} m`);}
 console.log('45 days with a landfall replayed in',Math.round(ms),'ms');}
{const v=newVoyage(T);v.sail=true;const t=performance.now();catchUp(v,T+45*DAY,land,null,{holdOffshore:true});const ms=performance.now()-t;assert.ok(ms<6000,`45 days took ${ms} ms`);assert.ok(v.track.length<=2400);console.log('45 open-ocean days replayed in',Math.round(ms),'ms');}
// The sliced replay lands on the same spot and reports progress.
{const a=newVoyage(T),b=newVoyage(T);a.sail=b.sail=true;catchUp(a,T+9*DAY,land);let calls=0,last=0;const r=await catchUpGently(b,T+9*DAY,land,null,{},{slice:1,onProgress(p){calls++;assert.ok(p>=last);last=p;}});assert.equal(a.lat,b.lat);assert.equal(a.lng,b.lng);assert.ok(calls>1&&r.distance>0);}
// Landings are kept and the same voyage continues.
{const v=newVoyage(T);v.landfall={t:T+DAY,name:'Pitcairn Island',lat:-25.07,lng:-130.1,kind:'high'};assert.equal(recordLanding(v),true);assert.equal(recordLanding(v),false);const start=v.start;putToSea(v,T+2*DAY,-20);assert.equal(v.landfall,null);assert.equal(v.heading,340);assert.equal(v.start,start);assert.equal(v.landings.length,1);catchUp(v,T+2*DAY+3600e3,null);assert.ok(v.dist>0);}
{const v=newVoyage(T);v.track=Array.from({length:9000},(_,i)=>[T+i,i,i]);thinTracks(v);assert.ok(v.track.length<=2400);assert.equal(v.track[0][1],0);assert.equal(v.track.at(-1)[1],8999);}
// A damaged save falls back to its copy.
{const m=new Map();globalThis.localStorage={setItem:(k,x)=>m.set(k,x),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)};useStorageKey('t');const v=newVoyage(T);saveVoyage(v);m.set('t','{"v":1,"lat":');assert.equal(loadVoyage().start,T);}
console.log('PASS quick replay, waiting offshore, relaunch, track thinning and save recovery');
