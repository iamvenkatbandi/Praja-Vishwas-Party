import { can, currentAdmin } from "./auth";
import type { AdminUser } from "./db";
import { examKey, isExamTime, isPrivate, studentAccess, studentWaits, type StudentCase } from "@/lib/students";
import type { WingState } from "@/lib/wing-work";
import { wingStore, wingsOn } from "./wing-work";

/** The Students Wing's records. Who may see each is decided by studentAccess in src/lib/students.ts. */
export const students = wingStore("students");

export type StudentHead = Omit<StudentCase, "diary" | "files">;
export const listStudentCases = async (): Promise<StudentHead[]> => (await students.list("case")).sort((a, b) => b.caseNo.localeCompare(a.caseNo));
export const studentWaitsNow = (c: StudentHead) => studentWaits({ ...c, answered: !!c.answer });
/** A private problem that nobody took up yet. */
export const toCallBack = (c: StudentHead) => isPrivate(c) && c.status === "new";

/** Whether the wing only gives study help in this state now. */
export const examsOn = async (state: WingState) => isExamTime((await students.get("setting", examKey(state))) ?? undefined);

/** How many problems need this person now. */
export async function studentsWaiting(u: AdminUser): Promise<number> {
  if (!can.students(u) || !(await wingsOn())) return 0;
  return (await listStudentCases()).filter((c) => studentAccess(u, c) && studentWaitsNow(c)).length;
}

/** GET /api/admin/students-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.students(u) && (await wingsOn()) ? await students.get("case", recordId) : null;
  const f = c && studentAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return students.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
