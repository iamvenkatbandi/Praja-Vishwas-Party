import type { Actions } from "@server/actions";
import { action } from "@/lib/api";

/* The browser side of every server action (see server/actions). Same names, same arguments. */

export type { ErrorKey, FormResult, GrievanceLookup, ReferralLookup } from "@server/actions/public";
export type { MyWork } from "@server/actions/activity";
export type { PhotoResult, StaffPhotoResult } from "@server/actions/photos";
export type { SaveLetterResult } from "@server/actions/letters";

const a = <K extends keyof Actions>(name: K) => action<Actions[K]>(name);

// Public website
export const requestOtpAction = a("requestOtpAction");
export const verifyOtpAction = a("verifyOtpAction");
export const submitMemberAction = a("submitMemberAction");
export const submitMessageAction = a("submitMessageAction");
export const submitGrievanceAction = a("submitGrievanceAction");
export const lookupGrievanceAction = a("lookupGrievanceAction");
export const lookupReferralAction = a("lookupReferralAction");
export const submitPhotoAction = a("submitPhotoAction");
export const submitAppFormAction = a("submitAppFormAction");
export const submitSkillsAction = a("submitSkillsAction");
export const myWorkAction = a("myWorkAction");

// Control room
export const loginAction = a("loginAction");
export const logoutAction = a("logoutAction");
export const recordCheck = a("recordCheck");
export const askMember = a("askMember");
export const correctMember = a("correctMember");
export const decideMember = a("decideMember");
export const reopenMember = a("reopenMember");
export const markTold = a("markTold");
export const saveVerifyRule = a("saveVerifyRule");
export const staffAddPhoto = a("staffAddPhoto");
export const decidePhoto = a("decidePhoto");
export const setFounderStage = a("setFounderStage");
export const addMemberNote = a("addMemberNote");
export const setMessageStatus = a("setMessageStatus");
export const addTeamMember = a("addTeamMember");
export const toggleTeamMember = a("toggleTeamMember");
export const updateGrievance = a("updateGrievance");
export const savePost = a("savePost");
export const deletePost = a("deletePost");
export const saveSettings = a("saveSettings");
export const makeFounder = a("makeFounder");
export const setJoinBox = a("setJoinBox");
export const saveJoinOrder = a("saveJoinOrder");
export const saveAppForm = a("saveAppForm");
export const setAppFormStatus = a("setAppFormStatus");
export const deleteAppForm = a("deleteAppForm");
export const setSubmissionStatus = a("setSubmissionStatus");
export const addSubmissionNote = a("addSubmissionNote");
export const setVolunteerAppStatus = a("setVolunteerAppStatus");
export const addVolunteerAppNote = a("addVolunteerAppNote");
export const acceptVolunteer = a("acceptVolunteer");
export const setSkillsStatus = a("setSkillsStatus");
export const addSkillsNote = a("addSkillsNote");
export const linkSkillsMember = a("linkSkillsMember");
export const deleteSkillsProfile = a("deleteSkillsProfile");
export const saveEvent = a("saveEvent");
export const assignTask = a("assignTask");
export const setTaskStatus = a("setTaskStatus");
export const addUnits = a("addUnits");
export const setIncharge = a("setIncharge");
export const renameUnit = a("renameUnit");
export const deleteUnit = a("deleteUnit");
export const assignMemberUnit = a("assignMemberUnit");
export const formCommittee = a("formCommittee");
export const addCommittee = a("addCommittee");
export const updateCommittee = a("updateCommittee");
export const deleteCommittee = a("deleteCommittee");
export const assignSeat = a("assignSeat");
export const makeSeatLetter = a("makeSeatLetter");
export const addSeat = a("addSeat");
export const removeSeat = a("removeSeat");
export const saveLetter = a("saveLetter");
export const deleteLetter = a("deleteLetter");
export const saveLetterhead = a("saveLetterhead");
export const saveVideo = a("saveVideo");
export const deleteVideo = a("deleteVideo");
export const recordVideoExport = a("recordVideoExport");
export const recordWork = a("recordWork");
export const decideWork = a("decideWork");
export const saveWorkDays = a("saveWorkDays");
export const linkStaffMember = a("linkStaffMember");
export const saveFactCheck = a("saveFactCheck");
export const deleteFactCheck = a("deleteFactCheck");
