import * as publicActions from "./public";
import * as admin from "./admin";
import * as content from "./content";
import * as events from "./events";
import * as org from "./org";
import * as committees from "./committees";
import * as appforms from "./appforms";
import * as volunteers from "./volunteers";
import * as letters from "./letters";
import * as videos from "./videos";

/** Every action the browser may call by name through /api/rpc/:name. Each checks its own permissions. */
export const actions = {
  requestOtpAction: publicActions.requestOtpAction,
  verifyOtpAction: publicActions.verifyOtpAction,
  submitMemberAction: publicActions.submitMemberAction,
  submitApplicationAction: publicActions.submitApplicationAction,
  submitMessageAction: publicActions.submitMessageAction,
  submitGrievanceAction: publicActions.submitGrievanceAction,
  lookupGrievanceAction: publicActions.lookupGrievanceAction,
  lookupReferralAction: publicActions.lookupReferralAction,
  submitAppFormAction: appforms.submitAppFormAction,
  saveAppForm: appforms.saveAppForm,
  setAppFormStatus: appforms.setAppFormStatus,
  deleteAppForm: appforms.deleteAppForm,
  setSubmissionStatus: appforms.setSubmissionStatus,
  addSubmissionNote: appforms.addSubmissionNote,
  setVolunteerAppStatus: volunteers.setVolunteerAppStatus,
  addVolunteerAppNote: volunteers.addVolunteerAppNote,
  acceptVolunteer: volunteers.acceptVolunteer,
  ...admin,
  ...content,
  ...events,
  ...org,
  formCommittee: committees.formCommittee,
  addCommittee: committees.addCommittee,
  updateCommittee: committees.updateCommittee,
  deleteCommittee: committees.deleteCommittee,
  assignSeat: committees.assignSeat,
  addSeat: committees.addSeat,
  removeSeat: committees.removeSeat,
  saveLetter: letters.saveLetter,
  deleteLetter: letters.deleteLetter,
  saveLetterhead: letters.saveLetterhead,
  saveVideo: videos.saveVideo,
  deleteVideo: videos.deleteVideo,
  recordVideoExport: videos.recordVideoExport,
};

export type Actions = typeof actions;
