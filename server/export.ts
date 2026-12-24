import { currentAdmin, can, inScope } from "./auth";
import { read, tx, audit } from "./db";
import { hasPhoto } from "./photos";
import { byCode, broughtInBy } from "./referrals";

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // block spreadsheet formula injection
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function GET(req: Request) {
  const u = await currentAdmin();
  if (!u || !can.export(u)) return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const state = sp.get("state") || "";
  const status = sp.get("status") || "";
  const kind = sp.get("kind") || "";
  const photo = sp.get("photo") || "";
  const { rows, all } = await read((db) => ({
    rows: db.members.filter((m) => inScope(u, m) && (!state || m.state === state) && (!status || m.status === status) && (!kind || m.kind.includes(kind as "member")) && hasPhoto(m, photo)),
    all: db.members,
  }));
  const codes = byCode(all);
  await tx((db) => audit(db, { actor: u.email, action: "members.export", detail: `${rows.length} rows; state=${state} status=${status} kind=${kind} photo=${photo}` }));
  const header = ["member_no", "name", "mobile", "state", "district", "constituency", "village", "epic", "type", "status", "updates_consent", "joined", "referred_by", "people_brought_in"];
  const lines = [
    `# Exported by ${u.name} (${u.email}) at ${new Date().toISOString()}. Confidential: party use only.`,
    header.join(","),
    ...rows.map((m) =>
      [m.memberNo, m.name, m.mobile, m.state, m.district, m.constituency, m.village, m.epic, m.kind.join("|"), m.status, m.consent.updates ? "yes" : "no", m.createdAt, codes.get(m.referredBy || "")?.memberNo, broughtInBy(all, m).length].map(esc).join(","),
    ),
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pvp-members-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
