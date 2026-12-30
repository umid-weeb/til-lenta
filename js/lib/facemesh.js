// The net that carries the picture of a living figure: at every knot it is known
// how far the picture moves there when the head turns (MESH in core/mehribonface.js
// and core/yovuzface.js). Around the head, where nothing turns, the net is wide.

/** Numbers at a knot: its place, then the way for yaw, pitch and roll, to the one side and the other, x and y each. */
export const PER_KNOT = 14;
const WAYS = PER_KNOT - 2;
const WIDE_STEP = 60;
/** Beyond the picture as well: it is carried to where the head goes when the hands move (lib/livingpaint.js), and no gap may open at the edges. */
const BEYOND = 140;

const bytesOf = (base64) => Int8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
/** Places from `from` to `to`, a wide step apart. */
function wide(from, to) {
  const count = Math.max(1, Math.ceil((to - from) / WIDE_STEP));
  return Array.from({ length: count + 1 }, (_, at) => from + ((to - from) * at) / count);
}
const inner = (from, count, step) => Array.from({ length: count }, (_, at) => from + at * step);

/**
 * @param {import("./livingpaint.js").Look} look
 * @returns {{ knots: Float32Array, order: Uint16Array }} two triangles for every opening of the net
 */
export function faceMesh({ FRAME, MESH }) {
  const fine = { x: inner(MESH.x, MESH.columns, MESH.step).filter((x) => x < FRAME.width), y: inner(MESH.y, MESH.rows, MESH.step) };
  const xs = [...wide(-BEYOND, fine.x[0]).slice(0, -1), ...fine.x, ...wide(fine.x.at(-1), FRAME.width + BEYOND).slice(1)];
  const ys = [...wide(-BEYOND, MESH.y).slice(0, -1), ...fine.y, ...wide(fine.y.at(-1), FRAME.height + BEYOND).slice(1)];
  const moves = bytesOf(MESH.moves);
  /** Beyond the edge of the drawn part everything moves as at the edge. */
  const nearest = (value, from, count) => Math.min(count - 1, Math.max(0, Math.round((value - from) / MESH.step)));
  const knots = new Float32Array(xs.length * ys.length * PER_KNOT);
  let at = 0;
  for (const y of ys) for (const x of xs) {
    const first = (nearest(y, MESH.y, MESH.rows) * MESH.columns + nearest(x, MESH.x, MESH.columns)) * WAYS;
    knots.set([x, y], at);
    for (let way = 0; way < WAYS; way += 1) knots[at + 2 + way] = moves[first + way] * MESH.unit;
    at += PER_KNOT;
  }
  const order = [];
  for (let row = 0; row < ys.length - 1; row += 1) for (let column = 0; column < xs.length - 1; column += 1) {
    const [a, b] = [row * xs.length + column, (row + 1) * xs.length + column];
    order.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return { knots, order: Uint16Array.from(order) };
}
