const SECONDS_PER_BEAT = 0.5;
const beat = count => count * SECONDS_PER_BEAT;

export const OPENING_DURATION = beat(8);

const TITLE_CUES = [
  beat(0.32), beat(0.55), beat(0.78),
  beat(2.04), beat(2.27), beat(2.50),
];

const clamp = value => Math.max(0, Math.min(value, 1));
const span = (time, start, end) => clamp((time - start) / (end - start));
const easeOut = amount => 1 - Math.pow(1 - amount, 3);
const smooth = amount => amount * amount * (3 - 2 * amount);
const cameraScale = (start, end, amount) => start * Math.pow(end / start, amount);

export function openingFrame(time) {
  const t = Math.max(0, Math.min(time, OPENING_DURATION));
  const cut = smooth(span(t, beat(1.88), beat(2.63)));
  const detailTravel = easeOut(span(t, 0, beat(2.8)));
  const wideTravel = easeOut(span(t, beat(1.80), beat(7.5)));
  const light = span(t, beat(1.9), beat(3.06));
  const lightLevel = Math.sin(light * Math.PI) * 0.56;
  const label = easeOut(span(t, beat(0.20), beat(1.15)));
  const copy = easeOut(span(t, beat(0.10), beat(1.20)));
  const actions = easeOut(span(t, beat(0.40), beat(1.45)));

  const strike = t < beat(2) ? span(t, beat(0.32), beat(1.65)) : span(t, beat(2), beat(3.6));

  return {
    strikeTravel: easeOut(strike),
    strikeAlpha: Math.sin(Math.PI * strike) * 0.9,
    progress: t / OPENING_DURATION,
    detailScale: cameraScale(1.17, 1.01, detailTravel),
    detailY: (1 - detailTravel) * 4,
    wideScale: cameraScale(1.17, 1, wideTravel),
    wideX: (1 - wideTravel) * 3.6,
    wideY: (1 - wideTravel) * 2.5,
    cutTop: Math.max(0, 100 - cut * 140),
    cutBottom: Math.max(0, 100 - cut * 116),
    lightX: 58 - light * 121,
    lightLevel,
    label,
    copy,
    actions,
    words: TITLE_CUES.map(start => easeOut(span(t, start, start + beat(0.78)))),
  };
}
