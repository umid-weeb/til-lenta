// The program that draws a living figure: the still picture, the brows, the
// mouth and the eyes laid over it, each mixed from the positions nearest to the
// one that is wanted, and the whole carried by a net that turns the head and
// lets the chest breathe. The parts are laid on first and turned with the
// picture, so the lips stay lips however the head is held. The same sums, for
// films: tools/jonli_yuz/puppet.py and reel.py.
//
// Whoever has films of the hands (`sheet`, core/handfilms.js) is seen in them
// while the hands move, and the living head is carried to where the head is in
// the film. The film itself says where that is, in grey squares beside the
// picture: so the two are never a frame apart.
//
// Whoever reddens (FLUSH) has a picture of what anger does to the colours: on
// its left half the first of it, on its right half all of it.
//
// Brows that lie close above the eyes hide them when they are drawn down: such
// brows have a second set of positions under the first (`hides`), which says
// where hair is. The eyes are not laid there.
//
// All places are in the pixels of the picture (FRAME).

/**
 * @typedef {typeof import("../core/mehribonface.js") & { FLUSH?: { width: number, height: number, most: number } }} Look  where the parts of a face lie, and how it turns
 * @typedef {typeof import("../core/handfilms.js").SHEET} Sheet  what lies where in the films of the hands
 */

const float = (value) => (Number.isInteger(value) ? `${value}.0` : String(value));
const vec = (...values) => `vec${values.length}(${values.map(float).join(", ")})`;

/** What both programs know about the film. */
const filmOf = (sheet) => `
uniform highp sampler2D film;
const vec2 SHEET = ${vec(sheet.width, sheet.height)};
varying float seen;  /* 0 the picture at rest is seen, 1 the film */
varying vec2 on;     /* the place on the film */`;

/** Three numbers out of the grey squares: the first two squares are black and white, whatever has become of them on the way. */
function told(sheet, name, at) {
  const squares = Array.from({ length: sheet.perNumber }, (_, third) => `grey(${float(2 + at * sheet.perNumber + third)})`);
  const share = `(${squares.join(" + ")}) / ${float(sheet.perNumber)}`;
  return `((${share} - black) / max(white - black, 0.01) * 2.0 - 1.0) * ${float(sheet.reach[name])} * seen`;
}

/** Where a point of the picture at rest has gone with the head in the film. */
const carriedBy = (sheet) => `
${filmOf(sheet)}
uniform float hands; /* how much of the film is wanted */

float grey(float square) { return texture2D(film, vec2(${float(sheet.part)} + (square + 0.5) * ${float(sheet.square)}, ${float(sheet.part + sheet.square / 2)}) / SHEET).r; }

vec2 carried(vec2 from) {
  float black = grey(0.0);
  float white = grey(1.0);
  seen = hands * step(0.5, white - black); /* a film that shows nothing yet is as good as none */
  if (seen <= 0.0) return from;
  vec2 gone = vec2(${told(sheet, "across", 0)}, ${told(sheet, "down", 1)});
  float turned = radians(${told(sheet, "turn", 2)});
  vec2 q = from - ${vec(...sheet.pivot)};
  return ${vec(...sheet.pivot)} + gone + vec2(q.x * cos(turned) - q.y * sin(turned), q.x * sin(turned) + q.y * cos(turned));
}`;

/** From the lower edge, which stays where it is, up to here the tilt of the shoulders grows; the head is 1 up. */
const SHOULDERS = 0.5;

/** Whoever leans towards somebody brings the face nearer, not the hips: from the lower edge up to here it grows. */
export const LEANS = 0.72;

const vertexOf = ({ FRAME, ZOOM, EYES }, sheet) => `
attribute vec2 place;
attribute vec4 yawed;
attribute vec4 pitched;
attribute vec4 rolled;
uniform vec3 turn;   /* yaw, pitch and roll, 1 being the farthest that was drawn */
uniform vec4 body;   /* near, lean, sink, breath */
uniform float tilt;  /* of the shoulders and all above them */
varying vec2 at;     /* on the picture at rest, which carries the living head */
${sheet ? carriedBy(sheet) : ""}

/* How much of the tilt there is at a height, and all of it that lies below: so the head is turned by it and not bent. */
vec2 tilted(float up) {
  float part = clamp(up / ${float(SHOULDERS)}, 0.0, 1.0);
  float below = ${float(SHOULDERS)} * part * part * part * (1.0 - 0.5 * part) + max(up - ${float(SHOULDERS)}, 0.0);
  return vec2(part * part * (3.0 - 2.0 * part), below);
}

vec2 way(vec4 both, float share) { return both.xy * max(-share, 0.0) + both.zw * max(share, 0.0); }

void main() {
  vec2 moved = way(yawed, turn.x) + way(pitched, turn.y) + way(rolled, turn.z);
  vec2 here = place;
  ${sheet ? "here = carried(place);\n  on = here + moved;" : ""}
  at = place + moved;
  vec2 frame = ${vec(FRAME.width, FRAME.height)};
  float up = (frame.y - here.y) / ${float(FRAME.reach)};
  float leans = clamp(up / ${float(LEANS)}, 0.0, 1.0);
  float scale = 1.0 + ${float(ZOOM)} * body.x * leans * leans * (3.0 - 2.0 * leans);
  float eyes = ${float((EYES.left[1] + EYES.right[1]) / 2)};
  float chest = 1.0 + 0.0016 * body.w * (1.0 - smoothstep(0.3, 0.75, up));
  vec2 turned = tilt * tilted(up);
  float x = frame.x * 0.5 + (here.x - frame.x * 0.5) * scale * chest + body.y * up * up - turned.y * ${float(FRAME.reach)};
  float y = eyes + (here.y - eyes) * scale - body.w * smoothstep(0.0, 0.55, up) + body.z * (0.35 + 0.65 * up) - (here.x - frame.x * 0.5) * turned.x;
  gl_Position = vec4(x / frame.x * 2.0 - 1.0, 1.0 - y / frame.y * 2.0, 0.0, 1.0);
}`;

/** How many positions there are along each of the three axes; the brows have two. */
const countsOf = ({ axes }) => [0, 1, 2].map((axis) => axes[axis]?.at.length ?? 1);
const softBox = ([left, right, above, below], [, , width, height]) => `rise(p.x / ${float(left)}) * rise((${float(width)} - p.x) / ${float(right)}) * rise(p.y / ${float(above)}) * rise((${float(height)} - p.y) / ${float(below)})`;

/** One part of the face laid over what is there. */
function laid({ LAYERS, SOFT }, kind) {
  const { box, across, uneven, hides } = LAYERS[kind];
  const [x, y, width, height] = box;
  const counts = countsOf(LAYERS[kind]);
  const rows = Math.ceil((counts[0] * counts[1] * counts[2]) / across);
  const share = kind === "eyes" ? `max(oval(at, LEFT_EYE), oval(at, RIGHT_EYE))${LAYERS.brows.hides ? " * (1.0 - hidden)" : ""}` : softBox(SOFT[kind], box);
  const position = (first) => `mixed(${kind}, ${vec(width, height, across)}, ${vec(width * across, height * rows * (hides ? 2 : 1))}, ${vec(...counts)}, place, ${float(first)}, p)`;
  return `
  p = at - ${vec(x, y)};
  if (p.x > 0.0 && p.y > 0.0 && p.x < ${float(width)} && p.y < ${float(height)}) {
    vec3 place = mix(${kind}Left, ${kind}Right, rise((at.x - ${float(uneven.middle)}) / ${float(2 * uneven.melt)} + 0.5));
    vec3 part = ${position(0)};${hides ? `\n    hidden = ${position(rows * across)}.r;` : ""}
    color.rgb = mix(color.rgb, part * color.a, ${share});
  }`;
}

/** The body in the film, and the living head where the film leaves it to be seen: a hand before it stays before it. */
const handsOver = (sheet) => `
${filmOf(sheet)}

/* What is black or white in a film is never quite black or white when it is seen. */
float share(vec2 q) { return clamp((texture2D(film, q / SHEET).r - 0.02) / 0.95, 0.0, 1.0); }

vec4 withHands(vec4 living) {
  vec2 q = clamp(on * ${float(sheet.scale)}, vec2(0.5), vec2(${float(sheet.part - 0.5)}));
  vec4 drawn = vec4(texture2D(film, q / SHEET).rgb, 1.0) * share(q + vec2(${float(sheet.part)}, 0.0));
  vec2 m = on - ${vec(...sheet.matte.slice(0, 2))};
  bool isNearHead = m.x > 1.0 && m.y > 1.0 && m.x < ${float(sheet.matte[2] - 1)} && m.y < ${float(sheet.matte[3] - 1)};
  float head = isNearHead ? share(m * ${float(sheet.scale)} + vec2(0.0, ${float(sheet.part)})) : 0.0;
  return mix(drawn, living, head);
}`;

/** What anger does to the colours: at half heat all that the left half of the picture says, at full heat all of the right half. */
const redden = ({ width, height, most }) => `
uniform sampler2D flush;
uniform float heat;

vec3 reddened(vec3 color, vec2 spot) {
  vec2 left = vec2(clamp(spot.x, ${float(1 / width)}, ${float(1 - 1 / width)}) * 0.5, clamp(spot.y, ${float(1 / height)}, ${float(1 - 1 / height)}));
  vec3 first = texture2D(flush, left).rgb * ${float(most)};
  vec3 all = texture2D(flush, left + vec2(0.5, 0.0)).rgb * ${float(most)};
  return color * (heat < 0.5 ? mix(vec3(1.0), first, heat * 2.0) : mix(first, all, heat * 2.0 - 1.0));
}`;

const fragmentOf = (look, sheet) => `
precision highp float;
varying vec2 at;
uniform sampler2D still;
${Object.keys(look.LAYERS).map((kind) => `uniform sampler2D ${kind};\nuniform vec3 ${kind}Left;\nuniform vec3 ${kind}Right;`).join("\n")}

const vec2 LEFT_EYE = ${vec(...look.EYES.left)};
const vec2 RIGHT_EYE = ${vec(...look.EYES.right)};

float rise(float part) { return smoothstep(0.0, 1.0, part); }

/* The eyes lie on a line that hangs a little: the ovals hang with it. */
float oval(vec2 from, vec2 eye) {
  vec2 along = normalize(RIGHT_EYE - LEFT_EYE);
  vec2 q = from - eye;
  return rise((1.0 - length(vec2(dot(q, along), dot(q, vec2(-along.y, along.x))) / ${vec(...look.EYES.reach)})) / 0.32);
}

/* One position out of a sheet; never read beyond its edge, where another one begins. */
vec3 position(sampler2D sheet, vec3 size, vec2 whole, float number, vec2 p) {
  float row = floor((number + 0.5) / size.z);
  vec2 corner = vec2(number - row * size.z, row) * size.xy;
  return texture2D(sheet, (corner + clamp(p, vec2(0.5), size.xy - 0.5)) / whole).rgb;
}

vec3 pair(sampler2D sheet, vec3 size, vec2 whole, float number, float part, vec2 p) {
  return mix(position(sheet, size, whole, number, p), position(sheet, size, whole, number + 1.0, p), part);
}

/* The eight positions around the one that is wanted; start: where in the sheet this set of positions begins. */
vec3 mixed(sampler2D sheet, vec3 size, vec2 whole, vec3 counts, vec3 place, float start, vec2 p) {
  vec3 low = clamp(floor(place), vec3(0.0), max(counts - 2.0, vec3(0.0)));
  vec3 part = place - low;
  vec2 stride = vec2(counts.y * counts.z, counts.z);
  float first = start + low.x * stride.x + low.y * stride.y + low.z;
  vec3 near = mix(pair(sheet, size, whole, first, part.z, p), pair(sheet, size, whole, first + stride.y, part.z, p), part.y);
  vec3 far = mix(pair(sheet, size, whole, first + stride.x, part.z, p), pair(sheet, size, whole, first + stride.x + stride.y, part.z, p), part.y);
  return mix(near, far, part.x);
}

${sheet ? handsOver(sheet) : ""}
${look.FLUSH ? redden(look.FLUSH) : ""}

void main() {
  vec2 spot = at / ${vec(look.FRAME.width, look.FRAME.height)};
  vec4 color = texture2D(still, spot);
  vec2 p;${look.LAYERS.brows.hides ? "\n  float hidden = 0.0; /* by the brows */" : ""}${Object.keys(look.LAYERS).map((kind) => laid(look, kind)).join("\n")}
  ${look.FLUSH ? "color.rgb = min(reddened(color.rgb, spot), color.a);" : ""}
  ${sheet ? "if (seen > 0.0) color = mix(color, withHands(color), seen);" : ""}
  gl_FragColor = color;
}`;

/**
 * The two programs for one figure.
 * @param {Look} look
 * @param {Sheet | null} sheet  null for a figure without films of the hands, or on an older chip, which cannot look at a picture before it knows the places of the corners
 * @returns {{ vertex: string, fragment: string }}
 */
export const programsFor = (look, sheet) => ({ vertex: vertexOf(look, sheet), fragment: fragmentOf(look, sheet) });

/** Where a value lies among the positions that were drawn: 1.5 is half-way between the second and the third. */
function placeAmong(positions, value) {
  const next = positions.findIndex((position) => position > value);
  if (next === 0) return 0;
  if (next < 0) return positions.length - 1;
  return next - 1 + (value - positions[next - 1]) / (positions[next] - positions[next - 1]);
}

/**
 * What the program has to be told to draw a face.
 * @param {Look} look
 * @param {import("../core/liveliness.js").Face} face
 * @param {number} [hands]  how much of the film is seen, 0 to 1
 * @returns {Record<string, number[]>}
 */
export function uniformsOf({ LAYERS, TURNS, FLUSH }, face, hands = 0) {
  const values = { turn: Object.entries(TURNS).map(([part, most]) => face[part] / most), body: [face.near, face.lean, face.sink, face.breath], tilt: [(face.tilt * Math.PI) / 180], hands: [hands], ...(FLUSH ? { heat: [face.heat] } : {}) };
  for (const [kind, { axes, uneven }] of Object.entries(LAYERS)) {
    const side = (index) => [0, 1, 2].map((axis) => {
      if (!axes[axis]) return 0;
      const { name, at } = axes[axis];
      return placeAmong(at, face[name] + (name === uneven.part ? face[uneven.by] * uneven.way[index] : 0));
    });
    values[`${kind}Left`] = side(0);
    values[`${kind}Right`] = side(1);
  }
  return values;
}
