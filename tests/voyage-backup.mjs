import assert from 'node:assert/strict';
import {newVoyage} from '../src/voyage.js';
import {voyageCode,voyageFile,readBackup,describeVoyage} from '../src/voyage-backup.js';
const T=Date.parse('2026-12-23T08:00:00Z'),v=newVoyage(T);v.t=T+21*864e5;v.dist=2.4e6;v.lat=-31.2;v.log=Array.from({length:300},(_,i)=>({t:T+i*6e6,day:1+(i/14|0),text:'Day '+i+'. Position 48° 52′ S, wind mostly a fresh breeze from the west.',kind:'day'}));
for(let i=1;i<3000;i++)v.track.push([T+i*6e5,+(-48.8+i*.006+Math.sin(i)*.003).toFixed(4),+(-123.4+Math.cos(i*.7)*.01).toFixed(4)]);
const code=await voyageCode(v);assert.match(code,/^PD1\.[\w-]+$/);assert.ok(code.length<8000,'code is '+code.length);
for(const text of [code,'  '+code+'\n','https://ninosekeleni.github.io/pacific-drift/#voyage='+code]){const {voyage}=await readBackup(text);assert.equal(voyage.lat,v.lat);assert.equal(voyage.start,v.start);assert.equal(voyage.dist,v.dist);assert.ok(voyage.track.length<=160);assert.deepEqual(voyage.track.at(-1),v.track.at(-1));}
const file=await readBackup(voyageFile(v,{journal:'x'}));assert.equal(file.voyage.track.length,3000);assert.equal(file.extras.journal,'x');
for(const bad of ['','hello','PD1.abc',code.slice(0,-40),'{"kind":"other"}','{"kind":"pacific-drift-voyage","voyage":{"v":1,"lat":"x"}}'])await assert.rejects(readBackup(bad));
assert.match(describeVoyage(v),/Day 22, 2,400 km/);
console.log('PASS backup code of',code.length,'characters, complete file, and refusal of damaged backups');
