// The logo as plain outlines, for everything that draws it: the page, the Mac
// app's icon and, checked by a test, the published icon (tools/icon.svg).
//
// A white Я stands on an infinity line: the word that comes back again and
// again until it stays. The line is one ikat thread that changes dye where it
// crosses itself, its two ends tucked under the crossing.

export const MARK = Object.freeze({
  width: 300,
  height: 412,
  letter: "M260 8V280H190V186H164L116 280H38L95 174C60 159 42 131 42 96C42 41 84 8 142 8ZM190 66V132H150C126 132 113 119 113 99C113 78 126 66 150 66Z",
  threadWidth: 36,
  /** In the order the thread runs. The first goes a little way under the second, so no gap shows at the join. */
  threads: Object.freeze([
    Object.freeze({ dye: "saffron", path: "M177 327C226 298 278 305 278 348C278 400 204 400 150 348L147 345" }),
    Object.freeze({ dye: "ruby", path: "M150 348C96 296 22 296 22 348C22 391 74 398 123 369" }),
  ]),
});
