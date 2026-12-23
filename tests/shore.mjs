import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Land,R_EARTH} from '../src/geo.js';
import {createShoreShape,coastAround,surfHeight,shoalFactor,DEEP} from '../src/shore-shape.js';
const land=new Land(JSON.parse(fs.readFileSync(new URL('../public/data/land-world.json',import.meta.url)))),D=Math.PI/180;
let worst=0;
// Real coasts of every kind, from every side: a lone islet, an atoll, a high island, a continent.
for(const [lat,lng]of [[-25.09,-130.1],[-24.69,-124.79],[-33.9,18.35],[-50.86,165.9],[-17.75,-149.6],[-33.64,-78.86],[-16.8,179.99],[-16.9,-179.95]]){
 const c=land.coastDistance(lat,lng,60e3);assert.ok(c.poly,`${lat},${lng}`);
 const {edges,insideAt}=coastAround(land,c.lat,c.lng,520,R_EARTH);assert.ok(edges.length);
 const sh=createShoreShape({edges,insideAt,tropical:Math.abs(c.lat)<30,seed:3,inland:()=>30}),k=D*R_EARTH;
 let wet=0,dry=0;
 for(let i=0;i<900;i++){const a=i*2.399,r=Math.sqrt(i/900)*500,x=Math.cos(a)*r,z=Math.sin(a)*r,h=sh.height(x,z),d=sh.inlandDistance(x,z),onLand=!!land.landAt(c.lat-z/k,c.lng+x/(k*Math.cos(c.lat*D)));
  assert.ok(Number.isFinite(h)&&h>=-DEEP);if(Math.abs(d-13)>9)assert.equal(insideAt(x,z),onLand,'the quick inside test matches the coastline');
  assert.equal(d<0,h<0,'the waterline is where the ground crosses the sea');if(onLand)assert.ok(h>0,'the drawn outline is always dry, so the keel touches sand before the old boundary');h<0?wet++:dry++;
  worst=Math.max(worst,Math.abs(sh.height(x+.5,z)-h)/.5);}
 assert.ok(wet>60&&dry>5,`${c.poly.name}: ${wet} wet, ${dry} dry`);
}
assert.ok(worst<6);
assert.equal(shoalFactor(40),1);assert.ok(shoalFactor(.3)<.05);
for(let s=-5;s<220;s+=1.7)for(let t=0;t<20;t+=1.3)for(const depth of [-1,.05,.5,2,30]){const h=surfHeight(12,-40,s,depth,t,1.35);assert.ok(h>=0&&h<1&&(depth<=0?h===0:h<=depth*.95+1e-9),'surf never outgrows its depth');}
console.log('PASS real coasts give a dry shore, a shelving bottom and bounded surf');
