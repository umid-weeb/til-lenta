// Mehribon: a young woman in a navy scarf and coat, one living face made of the
// owner's pictures (docs/dizayn/mehribon). How she moves is the work of
// livingfigure.js; here stands who she is.

import { EMOTIONS } from "../../core/emotions.js";
import { HAND_FILMS, SHEET } from "../../core/handfilms.js";
import * as MEHRIBON_FACE from "../../core/mehribonface.js";
import { MEHRIBON_HANDS } from "../../core/mehribonhands.js";
import { MEHRIBON_SCRIPT } from "../../core/mehribonscript.js";
import { livingFigure } from "./livingfigure.js";

const FOLDER = "img/mehribon/";
/** @type {import("./livingfigure.js").Figure} */
export const MEHRIBON = Object.freeze({
  className: "woman",
  folder: FOLDER,
  look: MEHRIBON_FACE,
  nature: Object.freeze({ feelings: EMOTIONS }),
  script: MEHRIBON_SCRIPT,
  manners: MEHRIBON_HANDS,
  films: Object.freeze({ folder: FOLDER, films: HAND_FILMS, sheet: SHEET }),
});

/** @returns {ReturnType<typeof livingFigure>} */
export const mehribon = () => livingFigure(MEHRIBON);
