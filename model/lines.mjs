// Shut lines and openings, drawn in the elevation where each is easiest to read.
import { L, side, front, back, top, capR } from './shape.mjs';
import { curve, rpoly, resample } from './kernel.mjs';
export const rev = a => a.slice().reverse();
export const flipZ = a => a.map(p => [p[0], p[1], -p[2]]);
// hood
export const hoodFront = L(top, [[1.775, 0], [1.762, .15], [1.728, .32], [1.695, .42], [1.655, .482]]);
export const hoodSide = L(top, [[1.655, .482], [1.60, .515], [1.45, .557], [1.25, .597], [1.0, .632], [.7, .662], [.36, .686]]);
export const hoodRear = L(top, [[.36, .686], [.40, .60], [.47, .45], [.525, .25], [.545, 0]]);
// wheel arches (side view), front to back over the top
const archPts = (cx, k) => [[.372, -.135], [.386, -.05], [.376, .06], [.338, .165], [.268, .262], [.155, .330], [0, .352], [-.155, .330], [-.268, .262], [-.338, .165], [-.376, .06], [-.386, -.05], [-.372, -.135]].map(([a, b]) => [cx + a * k, .308 + b]);
export const archF2 = curve(archPts(1.1545, 1), 8), archR2 = curve(archPts(-1.1545, 1), 8);
export const archF = archF2.map(p => side(...p)), archR = archR2.map(p => side(...p));
// door
export const doorFront = [[.405, .846], [.44, .80], [.456, .73], [.452, .62], [.430, .46], [.405, .335], [.392, .292]];
export const doorBottom = [[.392, .292], [0, .285], [-.35, .285], [-.50, .292]];
export const doorRear = [[-.50, .292], [-.60, .325], [-.675, .405], [-.745, .53], [-.800, .66], [-.814, .745], [-.796, .82], [-.762, .872]];
export const doorTop = [[-.762, .872], [-.60, .853], [-.35, .846], [0, .844], [.405, .846]];
// lamps
export const headlamp = curve([[.462, .598], [.498, .638], [.555, .688], [.615, .719], [.68, .730], [.735, .712], [.762, .668], [.752, .622], [.715, .584], [.655, .556], [.595, .549], [.535, .557], [.490, .577]], 6, true).map(p => front(...p));
export const tail2 = [[.372, .785], [.410, .822], [.50, .834], [.60, .832]];
// drawn in capsule coordinates because it wraps the corner: [along the tail, up]
export const tailampUV = curve([[.352, .289], [.42, .296], [.53, .298], [.63, .294], [.695, .272], [.729, .228], [.723, .188], [.688, .168], [.60, .163], [.51, .164], [.450, .176], [.400, .212], [.360, .257], [.342, .279]], 6, true);
export const tailamp = resample(tailampUV, .008, true, 60).map(p => capR.map(...p));
// grille and nose
export const grille2 = [[0, .611], [.20, .609], [.395, .597], [.467, .527], [.405, .478], [.32, .467], [.18, .463], [0, .462]];
export const lower2 = [[0, .400], [.22, .402], [.37, .408]];
export const bezel2 = [[.37, .408], [.50, .438], [.62, .474], [.70, .474], [.742, .440], [.752, .36], [.735, .265], [.70, .225]];
// deck and rear
export const deckFront = L(top, [[-1.285, 0], [-1.28, .25], [-1.255, .45], [-1.205, .575]]);
export const deckSide = [...L(top, [[-1.205, .575], [-1.40, .588], [-1.60, .574], [-1.76, .545], [-1.835, .520]]), ...L(back, [[.505, .862], [.488, .848], [.478, .838]])];
export const plate2 = [[0, .792], [.20, .792], [.372, .785]];
export const under2 = [[.655, .200], [.635, .236], [.605, .272], [.55, .283], [.46, .272], [.36, .243], [.27, .222], [0, .216]];
export const circle = ([x, y], r, n) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y + Math.sin(i / n * 2 * Math.PI) * r]);
