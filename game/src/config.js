// EMBERLINE — Night Bonspiel: sheet geometry, teams and tuning in one place.
// World units are metres. The sheet runs left (hack) to right (house).
export const SHEET = {
  length: 30,          // x: 0 .. 30
  halfWidth: 3.1,      // y: -3.1 .. 3.1
  hackX: 2.2,          // delivery point
  hogX: 16.4,          // a stone that stops short of here is removed
  teeX: 25.4,          // house centre
  houseR: 2.05,        // outer ring radius
  backX: 27.9,         // stones past here are out
  stoneR: 0.34,
};
export const VIEW = { w: 1280, h: 720, scale: 39.5, ox: 48, oy: 365 };
export const worldToScreen = (x, y) => [VIEW.ox + x * VIEW.scale, VIEW.oy + y * VIEW.scale];

export const TEAMS = [
  { id: 0, name: 'EMBER', skip: 'Skip Rowan', main: '#ff5a2a', dark: '#b2320f', light: '#ffb08a', glow: 'rgba(255,110,50,.55)' },
  { id: 1, name: 'GLACIER', skip: 'Skip Sanna', main: '#22b8e6', dark: '#0d6f96', light: '#a5e6fb', glow: 'rgba(40,190,240,.55)' },
];

// Rival skips: error is the aiming noise (radians / m·s⁻¹) added to the searched shot.
export const RIVALS = [
  { name: 'Rookie Pip', blurb: 'Learning the ice', angleErr: 0.016, powerErr: 0.55, candidates: 46 },
  { name: 'Skip Sanna', blurb: 'Club champion', angleErr: 0.0075, powerErr: 0.28, candidates: 110 },
  { name: 'The Iceman', blurb: 'Reads every pebble', angleErr: 0.0032, powerErr: 0.13, candidates: 190 },
];

export const PHYSICS = {
  friction: 1.02,        // m·s⁻² of pebble drag on a fresh sheet
  curlBase: 0.078,       // lateral acceleration from handle rotation
  restitution: 0.93,     // granite-on-granite liveliness
  sweepFriction: 0.88,   // sweeping polishes the lane: drag multiplier
  sweepCurl: 0.42,       // …and straightens the line
  stopSpeed: 0.045,
};

export const SHOT_CALLS = [
  { id: 'guard', label: 'GUARD', key: '1', power: 6.32, blurb: 'Sit in front of the house' },
  { id: 'draw', label: 'DRAW', key: '2', power: 6.85, blurb: 'Curl to the button' },
  { id: 'freeze', label: 'FREEZE', key: '3', power: 7.02, blurb: 'Kiss the counting stone' },
  { id: 'takeout', label: 'TAKEOUT', key: '4', power: 8.7, blurb: 'Remove their best stone' },
];
export const weightName = (v) =>
  v < 6.5 ? 'Guard weight' : v < 6.72 ? 'Soft draw' : v < 7.05 ? 'Draw weight' :
  v < 7.7 ? 'Firm draw' : v < 8.3 ? 'Hit weight' : 'Takeout weight';
