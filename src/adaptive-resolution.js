// Match drawing resolution to the device. Frame times are judged over a couple of seconds, lowered
// quickly when the device falls behind and raised slowly when it has room, with a rest after each
// change so the picture never hunts back and forth.
export function createAdaptiveResolution({ max, min = .75, target = 1 / 50, comfortable = 1 / 57, onChange }) {
  let ratio = max, sum = 0, count = 0, rest = 3, easy = 0, ceiling = max, failures = 0;
  return {
    get ratio() { return ratio; },
    update(rawDt) {
      // A hidden tab or a loading hitch says nothing about drawing speed.
      if (!(rawDt > 0) || rawDt > .25) { sum = count = 0; return; }
      if (rest > 0) { rest -= rawDt; return; }
      sum += rawDt; count++;
      if (sum < 1.6) return;
      const mean = sum / count; sum = count = 0;
      if (mean > target && ratio > min) {
        if (easy < 0) { ceiling = Math.max(min, ratio - .01); failures++; }
        ratio = Math.max(min, ratio * Math.max(.7, Math.sqrt(target / mean) * .97)); easy = 0; rest = 1.2; onChange(ratio);
      } else if (mean < comfortable && ratio < Math.min(max, ceiling) && failures < 3) {
        if (++easy >= 5) { ratio = Math.min(max, ceiling, ratio * 1.12); easy = -1; rest = 1.2; onChange(ratio); }
      } else if (easy > 0) easy = 0;
    }
  };
}
