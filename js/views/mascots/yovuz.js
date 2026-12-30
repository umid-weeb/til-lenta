// Yovuz: a man in a waistcoat, one living face made of the owner's three
// pictures (docs/dizayn/yovuz): the calm one moves, the cross and the furious
// one say how anger looks on him. How he moves is the work of livingfigure.js;
// here stands who he is.

import * as YOVUZ_FACE from "../../core/yovuzface.js";
import { YOVUZ_BOUNDS, YOVUZ_EMOTIONS } from "../../core/yovuzemotions.js";
import { YOVUZ_SCRIPT } from "../../core/yovuzscript.js";
import { livingFigure } from "./livingfigure.js";

/** Nobody has drawn his hands yet: he speaks with his face, his shoulders and his breath. */
const NO_MANNERS = Object.freeze({ handsOf: Object.freeze({}), talking: Object.freeze([]), staysMs: Object.freeze({}) });
/** @type {import("./livingfigure.js").Figure} */
export const YOVUZ = Object.freeze({
  className: "man",
  folder: "img/yovuz/",
  look: YOVUZ_FACE,
  nature: Object.freeze({ feelings: YOVUZ_EMOTIONS, bounds: YOVUZ_BOUNDS }),
  script: YOVUZ_SCRIPT,
  manners: NO_MANNERS,
  films: null,
});

/** @returns {ReturnType<typeof livingFigure>} */
export const yovuz = () => livingFigure(YOVUZ);
