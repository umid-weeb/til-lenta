// Managing somebody else's account from the panel: rename, give a new
// password, block, delete. Used for a student and for a teacher.

import { h, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { change } from "../staff.js";
import { attempt, dangerButton, field, foldable, makePassword, statusLine } from "./forms.js";
import { showCredentials } from "./handover.js";

/** The name being typed, and for whom. */
let draft = { id: "", name: "" };

function draftFor(account) {
  if (draft.id !== account.id) draft = { id: account.id, name: account.name };
  return draft;
}

/**
 * @param account  {id, username, name, role, disabled}
 * @param {{redraw: () => void, afterDelete: string, deleteNote: string, extra?: (status: HTMLElement) => Node | Node[] | null}} options
 *   afterDelete: the screen to go to once the account is gone;
 *   extra: more controls for this kind of account, placed before the buttons
 */
export function manageAccount(account, { redraw, afterDelete, deleteNote, extra = () => null }) {
  const current = draftFor(account);
  const status = statusLine();
  const update = (params) => attempt(status, () => change("account_update", { id: account.id, ...params }), account.role);

  const rename = async (event) => {
    event.preventDefault();
    if (await update({ name: current.name.trim() })) {
      toast("Ism saqlandi");
      redraw();
    }
  };
  const newPassword = async () => {
    const password = makePassword(account.role);
    if (!(await update({ password }))) return;
    showCredentials({ ...account, password });
    redraw();
  };
  const toggleBlock = async () => {
    if (await update({ disabled: !account.disabled })) redraw();
  };
  const remove = async () => {
    if (await update({ delete: true })) location.hash = afterDelete;
  };

  return foldable(
    `manage:${account.id}`,
    "Akkauntni boshqarish",
    h(
      "div",
      { class: "stack spaced" },
      h("form", { class: "stack", onsubmit: rename, novalidate: true }, field(current, { label: "Ismi", key: "name" }), h("button", { class: "btn block ghost", type: "submit" }, "Ismni saqlash")),
      extra(status),
      status,
      dangerButton(`password:${account.id}`, "Yangi parol berish", "Ha, yangi parol", newPassword, redraw),
      h("p", { class: "muted small" }, "Eski parol ishlamay qoladi va u barcha qurilmalaridan chiqariladi."),
      h("button", { class: "btn block line", onclick: toggleBlock }, icon(account.disabled ? "check" : "block"), account.disabled ? "Blokdan chiqarish" : "Bloklash (kira olmaydi)"),
      dangerButton(`delete:${account.id}`, "Akkauntni o'chirish", "Ha, o'chirilsin", remove, redraw),
      h("p", { class: "muted small" }, deleteNote),
    ),
    { mark: "key", dye: "violet" },
  );
}
