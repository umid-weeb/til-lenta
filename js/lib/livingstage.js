// One canvas on which a living figure is drawn (lib/livingpaint.js), as often as
// the face changes. A phone without WebGL, or one that takes it back, gets null or a
// call of `onLost`: the still picture is seen then.

import { PER_KNOT, faceMesh } from "./facemesh.js";
import { programsFor, uniformsOf } from "./livingpaint.js";

/** The pictures the program reads: the whole figure, the sheets with the parts of the face, and what anger does to the colours. */
export const picturesOf = ({ LAYERS, FLUSH }) => ["still", ...Object.keys(LAYERS), ...(FLUSH ? ["flush"] : [])];
/** The numbers of a knot by name, in their order (lib/facemesh.js). */
const ATTRIBUTES = Object.freeze({ place: 2, yawed: 4, pitched: 4, rolled: 4 });
const OPTIONS = Object.freeze({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });

function compiled(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** @returns {WebGLProgram | null} null where the program cannot be built */
function built(gl, { vertex, fragment }) {
  const program = gl.createProgram();
  gl.attachShader(program, compiled(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compiled(gl, gl.FRAGMENT_SHADER, fragment));
  for (const [index, name] of Object.keys(ATTRIBUTES).entries()) gl.bindAttribLocation(program, index, name);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Sets a uniform by its name and by how many numbers it is given. */
function setter(gl, program) {
  const places = new Map();
  return (name, values) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    gl[`uniform${values.length}f`](places.get(name), ...values);
  };
}

/** Puts the net on the chip. @returns {number} how many corners its triangles have */
function layMesh(gl, look) {
  const { knots, order } = faceMesh(look);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, knots, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  let offset = 0;
  for (const [index, size] of Object.values(ATTRIBUTES).entries()) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, PER_KNOT * Float32Array.BYTES_PER_ELEMENT, offset * Float32Array.BYTES_PER_ELEMENT);
    offset += size;
  }
  return order.length;
}

/** What a place for pictures does at its edges and between its points. */
function plain(gl) {
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
}

/** A picture for one of the program's samplers. Not in several sizes: beside each other in a sheet, the positions would run into one another. */
function hang(gl, program, unit, name, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  plain(gl);
  gl.uniform1i(gl.getUniformLocation(program, name), unit);
}

/** The place for the film of the hands: black until the first picture of one comes. @returns {(video: HTMLVideoElement) => void} puts the picture there that the film is at */
function screenFor(gl, program, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  plain(gl);
  gl.uniform1i(gl.getUniformLocation(program, "film"), unit);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  return (video) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ look: import("./livingpaint.js").Look, sheet: import("./livingpaint.js").Sheet | null }} figure
 * @param {Record<string, HTMLImageElement>} images  one for each of picturesOf(look)
 * @param {() => void} onLost  the phone has taken the graphics back
 * @returns {{ canShowHands: boolean, show: (video: HTMLVideoElement) => void, draw: (face: import("../core/liveliness.js").Face, hands?: number) => void, close: () => void } | null}
 *   show: the film has gone on; draw: `hands`, how much of the film is seen
 */
export function livingStage(canvas, { look, sheet }, images, onLost) {
  const gl = canvas.getContext("webgl", OPTIONS);
  if (!gl || gl.isContextLost()) return null;
  const pictures = picturesOf(look);
  const canHold = pictures.every((name) => Math.max(images[name].naturalWidth, images[name].naturalHeight) <= gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const canShowHands = sheet !== null && gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0;
  const program = canHold ? built(gl, programsFor(look, canShowHands ? sheet : null)) : null;
  if (!program) return null;
  gl.useProgram(program);
  const corners = layMesh(gl, look);
  for (const [unit, name] of pictures.entries()) hang(gl, program, unit, name, images[name]);
  const show = screenFor(gl, program, pictures.length); // the last one: its place stays the one that is written to
  gl.clearColor(0, 0, 0, 0);
  const set = setter(gl, program);
  canvas.addEventListener("webglcontextlost", onLost, { once: true });

  return {
    canShowHands,
    show,
    draw(face, hands = 0) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [name, values] of Object.entries(uniformsOf(look, face, hands))) set(name, values);
      gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
    },
    close() {
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
