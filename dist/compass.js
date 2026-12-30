// Compass logic without DOM: what each phone reports, and whether to trust it.
const wrap = (degrees) => ((degrees % 360) + 360) % 360;
export const turn = (from, to) => wrap(to - from + 180) - 180;

// Android sends `alpha`, measured anticlockwise from magnetic north, and says it
// is absolute. iPhone sends its own heading with an accuracy in degrees, and a
// negative accuracy when it has no reading. Both describe the top edge of the
// phone, so the screen's rotation is added. Returns null when there is no compass.
export function readSensor(event, screenAngle = 0) {
  const { alpha, beta, gamma, webkitCompassHeading: heading, webkitCompassAccuracy: accuracy } = event;
  const tilt = Math.acos(Math.cos((beta ?? 0) * Math.PI / 180) * Math.cos((gamma ?? 0) * Math.PI / 180)) * 180 / Math.PI;
  if (typeof heading === 'number' && !Number.isNaN(heading)) {
    return { heading: wrap(heading + screenAngle), accuracy: typeof accuracy === 'number' ? accuracy : -1, tilt };
  }
  if (event.absolute !== true || typeof alpha !== 'number') return null;
  return { heading: wrap(screenAngle - alpha), accuracy: null, tilt };
}

const KEEP = 3000;
const WOBBLE = 1500;
export const remember = (samples, sample) => [...samples.filter(({ at }) => sample.at - at < KEEP), sample];

// 'ok' is the only answer that allows the dial to turn.
export function judge(samples, now, { started, confirmed }) {
  const last = samples.at(-1);
  if (!last) return now - started < KEEP ? 'waiting' : 'none';
  if (now - last.at >= KEEP) return 'still';
  if (last.tilt > 45) return 'tilted';
  if (last.accuracy !== null && (last.accuracy < 0 || last.accuracy > 20)) return 'weak';
  // Android does not report accuracy, so it needs the user to calibrate first.
  if (last.accuracy === null && !confirmed) return 'calibrate';
  // A steady hand turns one way. A disturbed sensor jumps back and forth.
  const recent = samples.filter(({ at }) => now - at < WOBBLE);
  let path = 0;
  let net = 0;
  for (let i = 1; i < recent.length; i += 1) {
    const step = turn(recent[i - 1].heading, recent[i].heading);
    path += Math.abs(step);
    net += step;
  }
  if (path - Math.abs(net) > 20) return 'weak';
  return now - started < 500 ? 'waiting' : 'ok';
}
