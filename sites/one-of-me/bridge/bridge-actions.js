// What other sites' assistants may call. Both reads work on what the caller sends and keep nothing.
import { explainLetterAction, explainSpellingsAction } from "../js/shared-actions.js";

export function registerActions(actions) {
  for (const action of [explainLetterAction, explainSpellingsAction]) {
    actions.register({ ...action, availability: "bridge", callerOrigins: ["*"] });
  }
}
