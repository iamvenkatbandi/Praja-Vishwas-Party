import { farmTypes } from "./farmers";
import { proTypes } from "./professionals";
import { privateTypes, studentTypes } from "./students";
import { traderTypes } from "./traders";
import { womenPrivateTypes, womenTypes } from "./women";
import { workerTypes } from "./workers";
import { youthNewTypes, youthPrivateTypes } from "./youth";

/*
 * Passing a problem from one wing to another. One problem belongs to one wing: when a call came to the wrong one it moves there
 * whole, with its number, diary and files, and the first wing keeps only the number and where it went.
 * A closed record (a family in trouble, private help) is never passed on, but a problem can be passed into private help.
 */

export const passWings = {
  farmers: { name: "Farmers' Wing", types: farmTypes as Record<string, string>, closed: ["family"] as string[] },
  students: { name: "Students Wing", types: studentTypes as Record<string, string>, closed: privateTypes as string[] },
  youth: { name: "Youth Wing", types: youthNewTypes as Record<string, string>, closed: youthPrivateTypes as string[] },
  professionals: { name: "Professionals' Wing", types: proTypes as Record<string, string>, closed: [] as string[] },
  women: { name: "Women's Wing", types: womenTypes as Record<string, string>, closed: womenPrivateTypes as string[] },
  workers: { name: "Workers' Wing", types: workerTypes as Record<string, string>, closed: [] as string[] },
  traders: { name: "Traders' Wing", types: traderTypes as Record<string, string>, closed: [] as string[] },
};
export type PassWing = keyof typeof passWings;

/** What stays with the first wing, so that it can tell a caller where the problem is now. */
export interface PassedCase { id: string; caseNo: string; to: PassWing; state: string; district: string; constituency?: string; at: string; by: string }
