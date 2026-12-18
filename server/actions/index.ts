import * as publicActions from "./public";
import * as admin from "./admin";
import * as content from "./content";
import * as events from "./events";
import * as org from "./org";

/** Every action the browser may call by name through /api/rpc/:name. Each checks its own permissions. */
export const actions = {
  requestOtpAction: publicActions.requestOtpAction,
  verifyOtpAction: publicActions.verifyOtpAction,
  submitMemberAction: publicActions.submitMemberAction,
  submitApplicationAction: publicActions.submitApplicationAction,
  submitMessageAction: publicActions.submitMessageAction,
  submitGrievanceAction: publicActions.submitGrievanceAction,
  lookupGrievanceAction: publicActions.lookupGrievanceAction,
  ...admin,
  ...content,
  ...events,
  ...org,
};

export type Actions = typeof actions;
