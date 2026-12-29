// The program that bends a pose while it is drawn: the lids come down, the jaw
// drops, the head turns, the shoulders rise, a hand waves. Every pixel is one of
// the picture's own, only taken from a little further on; the one colour that is
// added is the dark between lips that open.
//
// All places are in the pixels of the frame (FRAME in core/mehribonposes.js),
// from its top left corner.

export const VERTEX = `
attribute vec2 corner;
uniform vec2 frame;
varying vec2 at;
void main() {
  at = vec2(corner.x * 0.5 + 0.5, 0.5 - corner.y * 0.5) * frame;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

export const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform vec2 frame;

struct Eye { vec2 at; float angle; float half_; float upper; float lower; float lid; float shut; };
struct Mouth { vec2 at; float angle; float half_; float seam; float lip; float chin; float open; float narrow; };
struct Hand { vec2 at; vec2 reach; vec2 elbow; float turn; };
struct Pose { vec2 head; float chin; float tilt; vec2 shift; Eye left; Eye right; Mouth mouth; Hand one; Hand two; float share; };

uniform Pose now;
uniform Pose next;
uniform sampler2D nowPicture;
uniform sampler2D nextPicture;
uniform float breath;
uniform float lean;
uniform float drop;

const float LASHES = 5.0;
const vec3 INSIDE = vec3(0.17, 0.045, 0.055);

vec2 turnedBy(vec2 p, float angle) {
  float c = cos(angle), s = sin(angle);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}

/* The skin above the lid stretches, the lashes come down whole, and what was
   seen of the eye disappears under them. */
vec2 lidded(vec2 p, Eye eye) {
  if (eye.shut <= 0.0) return p;
  vec2 q = turnedBy(p - eye.at, -eye.angle);
  float x = q.x / (eye.half_ * 1.22);
  if (abs(x) >= 1.0) return p;
  float bow = 1.0 - x * x;
  float upper = eye.upper * bow;
  float line = mix(upper, (eye.lower + 2.5) * bow, eye.shut);
  float top = upper - eye.lid;
  if (q.y <= top || q.y >= line) return p;
  float from = q.y > line - LASHES ? q.y - (line - upper) : mix(top, upper - LASHES, (q.y - top) / max(0.001, line - LASHES - top));
  return eye.at + turnedBy(vec2(q.x, from), eye.angle);
}

/* The lower lip and the chin go down from the seam between the lips; \`gap\` is
   how much of this pixel lies in the opening. */
vec2 jawed(vec2 p, Mouth mouth, out float gap) {
  gap = 0.0;
  vec2 q = turnedBy(p - mouth.at, -mouth.angle);
  float reach = mouth.chin + 30.0;
  float side = q.x / (mouth.half_ * 1.7);
  if (abs(side) >= 1.0 || q.y > reach || q.y < -mouth.half_) return p;
  float near = 1.0 - smoothstep(0.0, 1.0, length(q / vec2(mouth.half_ * 1.7, mouth.half_)));
  q.x *= 1.0 + mouth.narrow * near;
  float along = q.x / mouth.half_;
  float inner = max(0.0, 1.0 - along * along);
  float seam = mouth.seam * (1.0 - along * along);
  float below = q.y - seam;
  float outer = (1.0 - side * side) * (1.0 - side * side);
  if (below > 0.0 && mouth.open > 0.0) {
    float opening = mouth.open * inner;
    float whole = mouth.open * mix(inner, outer, smoothstep(0.0, mouth.lip - mouth.seam, below));
    float fade = 1.0 - smoothstep(mouth.lip + mouth.open, reach, q.y);
    if (below < opening) {
      gap = smoothstep(0.0, 1.4, below) * smoothstep(0.0, 1.4, opening - below);
      q.y = seam;
    } else {
      q.y = max(seam, q.y - whole * fade);
    }
  }
  return mouth.at + turnedBy(q, mouth.angle);
}

vec2 waved(vec2 p, Hand hand) {
  if (hand.turn == 0.0) return p;
  float share = 1.0 - smoothstep(0.55, 1.0, length((p - hand.at) / hand.reach));
  if (share <= 0.0) return p;
  return hand.elbow + turnedBy(p - hand.elbow, -hand.turn * share);
}

/* The head turns about the neck and takes the scarf along; further away less and less of it is felt. */
vec2 nodded(vec2 p, Pose pose) {
  vec2 neck = vec2(pose.head.x, pose.chin + 34.0);
  float share = 1.0 - smoothstep(0.92, 1.75, length((p - pose.head) / vec2(140.0, 190.0)));
  if (share <= 0.0) return p;
  vec2 back = neck + turnedBy(p - neck - pose.shift, -pose.tilt);
  return mix(p, back, share);
}

vec4 seen(sampler2D picture, vec2 p, Pose pose) {
  if (pose.share <= 0.0) return vec4(0.0);
  p = nodded(p, pose);
  p = waved(waved(p, pose.one), pose.two);
  float gap;
  p = jawed(p, pose.mouth, gap);
  p = lidded(lidded(p, pose.left), pose.right);
  vec2 place = p / frame;
  vec4 color = texture2D(picture, place); /* outside the picture as well: how sharp a pixel is read depends on its neighbours */
  vec2 within = step(vec2(0.0), place) * step(place, vec2(1.0));
  return mix(color, vec4(INSIDE, 1.0) * color.a, gap) * pose.share * within.x * within.y;
}

void main() {
  float up = 1.0 - at.y / frame.y;
  float shoulders = smoothstep(0.0, 0.55, up);
  vec2 p = at + vec2(-lean * up * up, breath * shoulders - drop * (0.35 + 0.65 * up));
  p.x = frame.x * 0.5 + (p.x - frame.x * 0.5) * (1.0 - 0.0016 * breath * (1.0 - smoothstep(0.3, 0.75, up)));
  gl_FragColor = seen(nowPicture, p, now) + seen(nextPicture, p, next);
}`;
