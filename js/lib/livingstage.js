// One canvas on which a pose is drawn and bent (lib/livingpaint.js), and on
// which one pose melts into the next. A phone without WebGL, or one that takes
// it back, gets null or a call of `onLost`: the plain picture is shown then.

import { FRAGMENT, VERTEX } from "./livingpaint.js";

/** Pictures kept on the graphics chip, about 3 MB each: those of the last few gestures. */
const KEPT = 6;
const WHOLE_SCREEN = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const UNITS = Object.freeze({ now: 0, next: 1 });
const OPTIONS = Object.freeze({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });

function compiled(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** @returns {WebGLProgram | null} null where the program cannot be built */
function built(gl) {
  const program = gl.createProgram();
  gl.attachShader(program, compiled(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compiled(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Sets a uniform by its name and by how many numbers it is given. */
function setter(gl, program) {
  const places = new Map();
  return (name, ...values) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    gl[`uniform${values.length}f`](places.get(name), ...values);
  };
}

/** The last few pictures as textures, the one used longest ago given up first. */
function pictureShelf(gl, canShrinkWell) {
  let shelf = new Map();
  function added(name, image) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, canShrinkWell ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (canShrinkWell) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [old, kept] of [...shelf].slice(0, Math.max(0, shelf.size - KEPT + 1))) {
      gl.deleteTexture(kept);
      shelf.delete(old);
    }
    shelf.set(name, texture);
    return texture;
  }
  return {
    show(unit, name, image) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const texture = shelf.get(name) ?? added(name, image);
      shelf.delete(name);
      shelf.set(name, texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    },
  };
}

/** Everything of one pose that the program needs. */
function setPose(set, at, pose, { share, tilt, shift, lids, open, narrow, hands }) {
  set(`${at}.share`, share);
  set(`${at}.head`, ...pose.head.at);
  set(`${at}.chin`, pose.head.chin);
  set(`${at}.tilt`, tilt);
  set(`${at}.shift`, ...shift);
  for (const [side, eye] of [["left", pose.eyes[0]], ["right", pose.eyes[1]]]) {
    set(`${at}.${side}.at`, ...eye.at);
    set(`${at}.${side}.angle`, eye.angle);
    set(`${at}.${side}.half_`, eye.half);
    set(`${at}.${side}.upper`, eye.upper);
    set(`${at}.${side}.lower`, eye.lower);
    set(`${at}.${side}.lid`, eye.lid);
    set(`${at}.${side}.shut`, eye.blinks ? lids : 0);
  }
  const { mouth } = pose;
  set(`${at}.mouth.at`, ...mouth.at);
  for (const [name, value] of [["angle", mouth.angle], ["half_", mouth.half], ["seam", mouth.seam], ["lip", mouth.lip], ["chin", mouth.chin], ["open", open], ["narrow", narrow]]) set(`${at}.mouth.${name}`, value);
  for (const [index, name] of ["one", "two"].entries()) {
    const hand = pose.hands[index];
    set(`${at}.${name}.turn`, hand ? hands[index] : 0);
    if (!hand) continue;
    set(`${at}.${name}.at`, ...hand.at);
    set(`${at}.${name}.reach`, ...hand.reach);
    set(`${at}.${name}.elbow`, ...hand.elbow);
  }
}

/**
 * @typedef {{ name: string, image: HTMLImageElement, pose: object, share: number, tilt: number, shift: [number, number], lids: number, open: number, narrow: number, hands: [number, number] }} Layer
 * @param {HTMLCanvasElement} canvas
 * @param {{ width: number, height: number }} frame
 * @param {() => void} onLost  the phone has taken the graphics back
 * @returns {{ draw: (now: Layer, next: Layer | null, body: { breath: number, lean: number, drop: number }) => void, close: () => void } | null}
 */
export function livingStage(canvas, frame, onLost) {
  const sharp = canvas.getContext("webgl2", OPTIONS);
  const gl = sharp ?? canvas.getContext("webgl", OPTIONS);
  const program = gl && !gl.isContextLost() ? built(gl) : null;
  if (!program) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, WHOLE_SCREEN, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);
  const set = setter(gl, program);
  const shelf = pictureShelf(gl, Boolean(sharp));
  for (const [at, unit] of Object.entries(UNITS)) gl.uniform1i(gl.getUniformLocation(program, `${at}Picture`), unit);
  set("frame", frame.width, frame.height);
  canvas.addEventListener("webglcontextlost", onLost, { once: true });

  return {
    draw(now, next, { breath, lean, drop }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      shelf.show(UNITS.now, now.name, now.image);
      setPose(set, "now", now.pose, now);
      if (next) {
        shelf.show(UNITS.next, next.name, next.image);
        setPose(set, "next", next.pose, next);
      } else set("next.share", 0);
      set("breath", breath);
      set("lean", lean);
      set("drop", drop);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    close() {
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
