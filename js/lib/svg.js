// Drawing elements, built like h() builds the page's own.

const SVG = "http://www.w3.org/2000/svg";

export function s(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children.flat());
  return node;
}

/** An outline. @param {string} d @param {string} className */
export const path = (d, className) => s("path", { d, class: className });
