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
import * as skills from "./skills";
import * as activity from "./activity";
import * as facts from "./facts";
import * as research from "./research";
import * as scripts from "./scripts";
import * as presentations from "./presentations";
import * as verification from "./verification";
import * as photos from "./photos";
import * as legal from "./legal";
import * as legalElections from "./legal-elections";
import * as social from "./social";
import * as socialMore from "./social-more";
import * as socialLocal from "./social-local";
import * as farmers from "./farmers";
import * as students from "./students";
import * as youth from "./youth";
import * as professionals from "./professionals";
import * as women from "./women";
import * as traders from "./traders";
import * as workers from "./workers";
import * as wingPass from "./wing-pass";
import * as learn from "./learn";
import * as courses from "./courses";

/** Every action the browser may call by name through /api/rpc/:name. Each checks its own permissions. */
export const actions = {
  requestOtpAction: publicActions.requestOtpAction,
  verifyOtpAction: publicActions.verifyOtpAction,
  submitMemberAction: publicActions.submitMemberAction,
  submitMessageAction: publicActions.submitMessageAction,
  submitGrievanceAction: publicActions.submitGrievanceAction,
  lookupGrievanceAction: publicActions.lookupGrievanceAction,
  lookupReferralAction: publicActions.lookupReferralAction,
  submitPhotoAction: photos.submitPhotoAction,
  staffAddPhoto: photos.staffAddPhoto,
  decidePhoto: photos.decidePhoto,
  submitAppFormAction: appforms.submitAppFormAction,
  submitSkillsAction: skills.submitSkillsAction,
  setSkillsStatus: skills.setSkillsStatus,
  addSkillsNote: skills.addSkillsNote,
  linkSkillsMember: skills.linkSkillsMember,
  deleteSkillsProfile: skills.deleteSkillsProfile,
  setJoinBox: appforms.setJoinBox,
  saveJoinOrder: appforms.saveJoinOrder,
  saveAppForm: appforms.saveAppForm,
  setAppFormStatus: appforms.setAppFormStatus,
  deleteAppForm: appforms.deleteAppForm,
  setSubmissionStatus: appforms.setSubmissionStatus,
  addSubmissionNote: appforms.addSubmissionNote,
  setVolunteerAppStatus: volunteers.setVolunteerAppStatus,
  addVolunteerAppNote: volunteers.addVolunteerAppNote,
  acceptVolunteer: volunteers.acceptVolunteer,
  ...admin,
  recordCheck: verification.recordCheck,
  askMember: verification.askMember,
  correctMember: verification.correctMember,
  decideMember: verification.decideMember,
  reopenMember: verification.reopenMember,
  markTold: verification.markTold,
  saveVerifyRule: verification.saveVerifyRule,
  ...content,
  ...events,
  ...org,
  formCommittee: committees.formCommittee,
  addCommittee: committees.addCommittee,
  addWingTeam: committees.addWingTeam,
  updateCommittee: committees.updateCommittee,
  deleteCommittee: committees.deleteCommittee,
  assignSeat: committees.assignSeat,
  makeSeatLetter: committees.makeSeatLetter,
  addSeat: committees.addSeat,
  formNriCommittee: committees.formNriCommittee,
  removeSeat: committees.removeSeat,
  saveLetter: letters.saveLetter,
  deleteLetter: letters.deleteLetter,
  saveLetterhead: letters.saveLetterhead,
  saveVideo: videos.saveVideo,
  deleteVideo: videos.deleteVideo,
  recordVideoExport: videos.recordVideoExport,
  myWorkAction: activity.myWorkAction,
  recordWork: activity.recordWork,
  decideWork: activity.decideWork,
  saveWorkDays: activity.saveWorkDays,
  linkStaffMember: activity.linkStaffMember,
  saveFactCheck: facts.saveFactCheck,
  deleteFactCheck: facts.deleteFactCheck,
  askResearch: research.askResearch,
  saveResearch: research.saveResearch,
  deleteResearch: research.deleteResearch,
  saveScript: scripts.saveScript,
  deleteScript: scripts.deleteScript,
  savePresentation: presentations.savePresentation,
  deletePresentation: presentations.deletePresentation,
  deleteSlide: presentations.deleteSlide,
  ...legal,
  ...legalElections,
  ...social,
  ...socialMore,
  ...socialLocal,
  ...farmers,
  ...students,
  ...youth,
  ...professionals,
  ...women,
  ...workers,
  ...traders,
  ...wingPass,
  learnSignIn: learn.learnSignIn,
  learnSignOut: learn.learnSignOut,
  lessonStart: learn.lessonStart,
  lessonBeat: learn.lessonBeat,
  lessonQuestions: learn.lessonQuestions,
  lessonAnswer: learn.lessonAnswer,
  testStart: learn.testStart,
  testAnswer: learn.testAnswer,
  claimCertificate: learn.claimCertificate,
  ...courses,
};

export type Actions = typeof actions;
