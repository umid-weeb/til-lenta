// The app's own icons: one 24px grid, one stroke, round ends. Each is a list
// of path outlines; the stroke and its colour come from CSS (svg.ico).

const SVG = "http://www.w3.org/2000/svg";

const PATHS = Object.freeze({
  sun: ["M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8z", "M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"],
  book: ["M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2c1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z", "M12 6.5v13"],
  bars: ["M5 20v-8M12 20V4M19 20v-5"],
  sliders: ["M4 7h8M18 7h2M4 17h2M12 17h8", "M15 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z", "M9 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z"],
  chat: ["M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.5 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"],
  users: ["M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7z", "M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5", "M16 4.3a3.5 3.5 0 0 1 0 6.4", "M18 14.8c2.1.7 3.5 2.5 3.5 5.2"],
  cap: ["M12 4L2 9l10 5l10-5z", "M6 11v5c1.5 1.7 3.6 2.5 6 2.5s4.5-.8 6-2.5v-5", "M22 9v5.5"],
  user: ["M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z", "M4.5 20.5c0-3.6 3.3-6 7.5-6s7.5 2.4 7.5 6"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  clock: ["M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17z", "M12 7.500v5l3.200 2"],
  close: ["M6 6l12 12M18 6L6 18"],
  lock: ["M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z", "M8 11V8a4 4 0 0 1 8 0v3"],
  moon: ["M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"],
  speaker: ["M4 9.5h3l5-4v13l-5-4H4z", "M16 9a4 4 0 0 1 0 6", "M18.5 6.5a8 8 0 0 1 0 11"],
  arrowRight: ["M4 12h16M14 6l6 6l-6 6"],
  chevronRight: ["M9 5l7 7l-7 7"],
  chevronLeft: ["M15 5l-7 7l7 7"],
  refresh: ["M20 11a8 8 0 0 0-14.3-4.3L4 8.5", "M4 4v4.5h4.5", "M4 13a8 8 0 0 0 14.3 4.3L20 15.5", "M20 20v-4.5h-4.5"],
  eye: ["M2.5 12S6 5.5 12 5.5S21.5 12 21.5 12S18 18.5 12 18.5S2.5 12 2.5 12z", "M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z"],
  eyeOff: ["M4 4l16 16", "M10 5.7a9.4 9.4 0 0 1 2-.2c6 0 9.5 6.5 9.5 6.500a17 17 0 0 1-2.800 3.600", "M6.300 7.500A16.500 16.500 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 3.500-.700"],
  shuffle: ["M4 7h3c5 0 5 10 10 10h3", "M4 17h3c1.600 0 2.700-1 3.600-2.300", "M13.400 9.300C14.300 8 15.400 7 17 7h3", "M18 4.500L20.500 7L18 9.500", "M18 14.500l2.500 2.500l-2.500 2.500"],
  flame: ["M12 3c1 3.500 5 5.500 5 10a5 5 0 0 1-10 0c0-1.700.700-3 1.700-4c.300 1.500 1 2.300 2 2.700C10.200 9 10.500 6 12 3z"],
  bolt: ["M13 3L5 13.500h6L10 21l8-10.500h-6z"],
  shield: ["M12 3l7.500 3v5.500c0 4.500-3.200 8-7.500 9.500c-4.300-1.500-7.500-5-7.500-9.500V6z"],
  external: ["M14 4h6v6M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
  play: ["M7 4.500v15l12-7.500z"],
  search: ["M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z", "M16 16l4.500 4.500"],
  copy: ["M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z", "M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"],
  trash: ["M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"],
  block: ["M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z", "M5.700 5.700l12.600 12.600"],
  key: ["M16 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8z", "M13.200 10.800L4 20", "M7.500 16.500l2.500 2.500", "M4 20l1.500 1.500"],
  logout: ["M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5", "M15 8l4 4l-4 4M19 12H9"],
  plus: ["M12 5v14M5 12h14"],
  alert: ["M12 4L2.500 20h19z", "M12 10v4.500M12 17.200v.300"],
  send: ["M20 4L3 11l6.500 2.500L12 20z", "M20 4L9.500 13.500"],
  mic: ["M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z", "M5.5 11a6.500 6.500 0 0 0 13 0", "M12 17.500V21M8.500 21h7"],
  stop: ["M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"],
  cup: ["M7 4h10v5a5 5 0 0 1-10 0z", "M7 5.5H4c0 3 1 4.5 3.3 4.800M17 5.500h3c0 3-1 4.500-3.300 4.800", "M12 14v3.500M8.500 20h7"],
  calendar: ["M5 5.500h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.500a1 1 0 0 1 1-1z", "M4 10h16M8.500 3.500v4M15.500 3.500v4"],
  flag: ["M6 21V4", "M6 5c4-2 7 2 12 0v8c-5 2-8-2-12 0"],
  cloud: ["M7 18.500a4.500 4.500 0 0 1-.400-9A5.500 5.500 0 0 1 17.200 10.500a4 4 0 0 1-.200 8z"],
  bell: ["M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z", "M10 21h4"],
  gauge: ["M4.500 17.500a8.500 8.500 0 1 1 15 0", "M12 14l4-5"],
  crown: ["M4 8l4 4l4-7l4 7l4-4l-1.500 10h-13z"],
  phone: ["M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M11 18h2"],
  laptop: ["M6 5h12a1 1 0 0 1 1 1v9H5V6a1 1 0 0 1 1-1z", "M2.500 18.500h19"],
  info: ["M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17z", "M12 11v5M12 7.800v.300"],
  music: ["M9 18V6l10-2v12", "M6.500 15.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5z", "M16.500 13.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5z"],
});

/**
 * An icon as an SVG element. It is decoration unless it is given a label.
 * @param {keyof typeof PATHS} name
 * @param {{ size?: "sm" | "lg", label?: string }} [options]
 * @returns {SVGSVGElement}
 */
export function icon(name, { size = "", label = "" } = {}) {
  const outlines = Object.prototype.hasOwnProperty.call(PATHS, name) ? PATHS[name] : [];
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", size ? `ico ${size}` : "ico");
  svg.setAttribute("viewBox", "0 0 24 24");
  if (label) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label);
  } else svg.setAttribute("aria-hidden", "true");
  for (const outline of outlines) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", outline);
    svg.append(path);
  }
  return svg;
}
