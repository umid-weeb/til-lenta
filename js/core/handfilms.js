// The films of Mehribon's hands (site/img/mehribon/hands-*.mp4): what lies where in their pictures, and what comes when.
// Made by tools/jonli_yuz/hands.py: not to be changed by hand.

/**
 * One picture of a film: her colours, `part` wide and high, how solid she is beside them, and below them how much of the living
 * head is seen (only for `matte`: x, y, width and height on her page). Beside that lie grey squares: black, white, and `perNumber`
 * for each of `reach`, how far `pivot` in her face has gone (pixels) and is turned (degrees), to either side.
 */
export const SHEET = Object.freeze({"width": 1280, "height": 960, "part": 640, "scale": 0.64, "matte": [265, 0, 450, 500], "square": 48, "perNumber": 3, "reach": {"across": 40.0, "down": 40.0, "turn": 12.0}, "pivot": [500, 280], "perSecond": 44});

/** In seconds. `held`: her hands are where they are to be, and nothing moves for a moment; `again`: from here to `held` once more, for as long as she likes. */
export const HAND_FILMS = Object.freeze({
  explains: Object.freeze({"held": 3.761, "again": 1.557, "ends": 5.705}),
  heart: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  fingers: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  hello: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  scarf: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  cheers: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  halts: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  hips: Object.freeze({"held": 1.557, "again": null, "ends": 3.5}),
  beats: Object.freeze({"held": null, "again": null, "ends": 2.614}),
  waves: Object.freeze({"held": null, "again": null, "ends": 2.977}),
  laughs: Object.freeze({"held": 0.92, "again": null, "ends": 2.227}),
  thinks: Object.freeze({"held": null, "again": null, "ends": 2.977}),
  shrugs: Object.freeze({"held": 1.239, "again": null, "ends": 2.864}),
});
