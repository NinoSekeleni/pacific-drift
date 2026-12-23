import assert from 'node:assert/strict';
import {createAdaptiveResolution} from '../src/adaptive-resolution.js';
// Cost model: a frame costs a fixed part plus a part that grows with the pixel count.
const run=(fixed,perPixel,seconds)=>{let changes=0;const a=createAdaptiveResolution({max:1.75,onChange(){changes++;}});let t=0;while(t<seconds){const dt=Math.max(1/60,fixed+perPixel*a.ratio**2);a.update(dt);t+=dt;}return{ratio:a.ratio,changes};};
const fast=run(.004,.002,60),slow=run(.006,.018,60),hopeless=run(.05,.02,60);
assert.equal(fast.ratio,1.75);assert.equal(fast.changes,0);
assert.ok(slow.ratio<1&&slow.ratio>=.75);assert.ok(slow.changes<10,'settles, changes: '+slow.changes);
assert.equal(hopeless.ratio,.75);
const long=run(.006,.018,600);assert.ok(long.changes<16,'no hunting: '+long.changes);
const b=createAdaptiveResolution({max:1.75,onChange(){assert.fail('hitches must not lower quality');}});for(let i=0;i<50;i++)b.update(.9);
console.log('PASS adaptive resolution lowers, settles and ignores hitches');
