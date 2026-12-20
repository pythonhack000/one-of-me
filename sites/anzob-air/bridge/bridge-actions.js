// Any site may read the rule: it returns only what this page already shows.
import { readNameRuleAction } from "../js/name-rule-action.js";

export const registerActions = (actions) =>
  actions.register({ ...readNameRuleAction, availability: "bridge", callerOrigins: ["*"] });
