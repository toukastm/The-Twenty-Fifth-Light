/* What a person has asked of the card itself: larger subtitles, a calmer picture. It belongs to the reader and not to the
   evening, so it is kept apart from the story's save and survives starting over. */
const KEY = 'christmastown.prefs.1';
const SIZES = [1, 1.2, 1.42];
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const PREFS = { sub: 0, calm: null }; // calm: null follows the system setting
try {
  const p = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (p.sub in SIZES) PREFS.sub = p.sub;
  if (typeof p.calm === 'boolean') PREFS.calm = p.calm;
} catch (e) {}

/* no camera sway, no sudden white: read by the story's camera and by its fades */
export const calm = () => PREFS.calm ?? still.matches;

function apply() {
  document.documentElement.style.setProperty('--sub', SIZES[PREFS.sub]);
  document.body.classList.toggle('calm', calm());
}
export function setPref(name, value) {
  PREFS[name] = value;
  apply();
  try {
    localStorage.setItem(KEY, JSON.stringify(PREFS));
  } catch (e) {}
}
still.addEventListener?.('change', apply);
apply();
