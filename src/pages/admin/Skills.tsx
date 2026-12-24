import { useState } from "react";
import { Form, useParams, useSearchParams } from "react-router";
import { FileDown } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { fetchView, useView } from "@/lib/api";
import { whatsappShare } from "@/lib/referral";
import { skillsText } from "@/content/skills";
import en from "@/content/en";
import { states, type StateCode } from "@/lib/places";
import { addSkillsNote, deleteSkillsProfile, linkSkillsMember, setSkillsStatus } from "@/actions";
import { CopyLink } from "./formParts";
import { downloadBlankSkillsForm } from "./docs/skillsForm";
import { pdfOfAll } from "./docs/applicationPdf";
import type { ViewData } from "@server/views";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";

/* People by skill: the answers to the skills and experience form (/skills). */

const t = skillsText.en;
const word = (list: Record<string, string>, key: string) => list[key] || key;
const formUrl = (memberNo?: string) => `${window.location.origin}/skills${memberNo ? `?no=${encodeURIComponent(memberNo)}` : ""}`;
const askMessage = (url: string) =>
  `నమస్కారం, ప్రజా విశ్వాస్ పార్టీలో మీకు తగిన పని అప్పగించడానికి దయచేసి మీ నైపుణ్యాలు, అనుభవం ఈ ఫారంలో నింపండి.\n\nNamaste, please fill in this short form about your skills and experience, so that Praja Vishwas Party can give you work that suits you.\n${url}`;

/** Downloads filled forms: one person's, or every form on this page of the search. */
async function filledPdf(params: Record<string, string>, name: string) {
  const { submissions, letterhead } = (await fetchView("admin.skillsPdf", params)) as ViewData<"admin.skillsPdf">;
  if (submissions.length) await pdfOfAll(submissions, letterhead, name);
}

function Tags({ keys, list }: { keys: string[]; list: Record<string, string> }) {
  return <>{keys.map((k) => <span key={k} className="rounded-full bg-teal-50 px-2 py-0.5 text-[12px] text-teal-800">{word(list, k)}</span>)}</>;
}

const filters = [
  ["skill", "All skills", t.skillList],
  ["interest", "All interests", t.interestList],
  ["ability", "Ready to do anything", t.abilityList],
  ["group", "Everyone", t.groups],
  ["years", "Any experience", t.yearsList],
] as const;

export function SkillsDirectory() {
  const [sp] = useSearchParams();
  const get = (k: string) => sp.get(k) || "";
  const page = Math.max(1, Number(get("page")) || 1);
  const params = { q: get("q"), skill: get("skill"), interest: get("interest"), ability: get("ability"), group: get("group"), years: get("years"), district: get("district") };
  const { total, found, pageSize, districts, counts, rows } = useView("admin.skills", { ...params, page: String(page) });
  const link = (change: Record<string, string>) => `?${new URLSearchParams(Object.entries({ ...params, ...change }).filter(([, v]) => v))}`;
  const [busy, setBusy] = useState("");
  async function making(key: string, make: () => Promise<void>) {
    setBusy(key);
    try {
      await make();
    } finally {
      setBusy("");
    }
  }
  const small = "min-h-8 py-1 text-xs";
  const top = Object.entries(counts).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return (
    <div className="pb-8">
      <AdminTitle title="Skills directory" />
      <PageHead title="Skills directory" sub={`${total} ${total === 1 ? "person has" : "people have"} filled in the skills and experience form in your area.`} />
      <Card title="Send the form" className="mb-6">
        <p className="mb-3 text-sm text-muted">Share this link with leaders, members and karyakartas. It opens in Telugu, and they can switch to English.</p>
        <div className="flex flex-wrap items-center gap-3">
          <CopyLink url={formUrl()} compact />
          <a href={whatsappShare(askMessage(formUrl()))} target="_blank" rel="noopener noreferrer" className={cx(btn, secondary)}>Share on WhatsApp</a>
        </div>
        <p className="mb-2 mt-5 text-sm text-muted">Or print the blank form for people who prefer paper.</p>
        <div className="flex flex-wrap gap-3">
          {(["te", "en"] as const).map((l) => (
            <button key={l} type="button" disabled={!!busy} onClick={() => making(l, () => downloadBlankSkillsForm(l))} className={cx(btn, secondary)}>
              <FileDown className="size-4" />{busy === l ? "Making PDF…" : `Blank form in ${l === "te" ? "Telugu" : "English"} (PDF)`}
            </button>
          ))}
        </div>
      </Card>
      <Form key={sp.toString()} className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={params.q} aria-label="Search" placeholder="Search skill, occupation, experience, name, mandal" className={`${input} min-w-64 flex-1`} />
        {filters.map(([name, all, list]) => (
          <select key={name} name={name} defaultValue={params[name]} aria-label={all} className={input}>
            <option value="">{all}</option>
            {Object.entries(list).map(([k, v]) => <option key={k} value={k}>{name === "years" && k !== "y0" ? `${v} years` : v}</option>)}
          </select>
        ))}
        <select name="district" defaultValue={params.district} aria-label="All districts" className={input}>
          <option value="">All districts</option>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </select>
        <button className={cx(btn, primary)}>Search</button>
        {Object.values(params).some(Boolean) && <Link href="/admin/skills" className={cx(btn, secondary)}>Clear</Link>}
      </Form>
      {top.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2" aria-label="People by skill">
          {top.map(([k, n]) => (
            <Link key={k} href={link({ skill: params.skill === k ? "" : k })} className={cx("rounded-full border px-3 py-1 text-[13px]", params.skill === k ? "border-teal-800 bg-teal-800 text-white" : "border-line bg-white text-ink hover:bg-teal-50")}>
              {word(t.skillList, k)} <span className="tabular-nums opacity-70">{n}</span>
            </Link>
          ))}
        </div>
      )}
      <Card
        title={`People (${found})`}
        actions={rows.length > 0 && (
          <button type="button" disabled={!!busy} onClick={() => making("all", () => filledPdf({ ...params, page: String(page) }, found > pageSize ? `Skills forms page ${page}` : "Skills forms"))} className={cx(btn, secondary, small)}>
            <FileDown className="size-4" />{busy === "all" ? "Making PDF…" : found > pageSize ? `These ${rows.length} as one PDF` : "All as one PDF"}
          </button>
        )}
      >
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-[240px] flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/skills/${p.id}`} className="font-semibold text-teal-800 hover:underline">{p.name}</Link>
                    <span className="text-[13px] text-muted">{word(t.groups, p.group)}{p.position && `, ${p.position}`}</span>
                    {p.status === "new" && <Badge value="new" />}
                  </p>
                  <p className="text-[13px] text-muted">{[p.mandal, p.district || states[p.state as StateCode]?.en, p.mobile, p.occupation].filter(Boolean).join(" · ")}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1"><Tags keys={p.skills} list={t.skillList} />{p.otherSkills && <span className="text-[13px]">{p.otherSkills}</span>}</div>
                </div>
                <div className="text-right text-[13px] text-muted">
                  <p>{p.years === "y0" ? "No experience yet" : `${word(t.yearsList, p.years)} years' experience`}</p>
                  <p>{word(en.forms.hoursList, p.hours)} hours a week</p>
                  <p>{p.memberNo || "Not linked to a member"}</p>
                </div>
                <button type="button" disabled={!!busy} aria-label={`Download the form of ${p.name} as a PDF`} onClick={() => making(p.id, () => filledPdf({ id: p.id }, `${p.refNo} Skills and experience`))} className={cx(btn, primary, small)}>
                  <FileDown className="size-4" />{busy === p.id ? "Making…" : "PDF"}
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{total ? "Nobody matches. Try fewer filters." : "Nobody has filled in the form yet. Share the link above to start."}</p>}
      </Card>
      {found > pageSize && (
        <div className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={link({ page: String(page - 1) })} className={cx(btn, secondary)}>Previous</Link>}
          <span className="text-muted">Page {page} of {Math.ceil(found / pageSize)}</span>
          {page * pageSize < found && <Link href={link({ page: String(page + 1) })} className={cx(btn, secondary)}>Next</Link>}
        </div>
      )}
    </div>
  );
}

export function SkillsProfilePage() {
  const { id = "" } = useParams();
  const { profile: p, submission, linked, member, memberElsewhere, others, canDelete } = useView("admin.skillsProfile", { id });
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  async function pdf() {
    setBusy(true);
    try {
      await filledPdf({ id: p.id }, `${p.refNo} Skills and experience`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pb-8">
      <AdminTitle title={p.name} />
      <PageHead
        eyebrow="Skills and experience"
        title={p.name}
        sub={`${p.refNo} · received ${fmtDate(p.createdAt)}`}
        actions={
          <>
            <Link href="/admin/skills" className={cx(btn, secondary)}>All people</Link>
            <button type="button" onClick={pdf} disabled={busy} className={cx(btn, primary)}><FileDown className="size-4" />{busy ? "Making PDF…" : "Download PDF"}</button>
          </>
        }
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <Card title="Answers">
          <dl className="text-sm">
            {submission.answers.map((a) => (
              <div key={a.fieldId} className="grid gap-1 border-b border-line py-2.5 last:border-0 sm:grid-cols-[220px_1fr] sm:gap-3">
                <dt className="text-muted">{a.label}</dt>
                <dd className="whitespace-pre-line break-words font-medium">
                  {Array.isArray(a.value) ? (a.value.length ? a.value.join(", ") : "—") : a.value || "—"}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="space-y-6">
          <Card title="Member record">
            {member ? (
              <>
                <p className="text-sm">
                  <Link href={`/admin/members/${member.id}`} className="font-semibold text-teal-800 hover:underline">{member.name}</Link> · {member.memberNo} · {member.district} <Badge value={member.status} />
                </p>
                <form action={linkSkillsMember} className="mt-3 space-y-3 text-sm">
                  <input type="hidden" name="id" value={p.id} />
                  {linked ? (
                    <button name="unlink" value="1" className={cx(btn, secondary)}>Not this person: unlink</button>
                  ) : (
                    <>
                      <p className="text-muted">
                        This member has the same mobile number.
                        {p.typedMemberNo && p.typedMemberNo !== member.memberNo && ` The form gives another membership number, ${p.typedMemberNo}.`}
                        {" "}Call or WhatsApp them to confirm that they filled in this form, then link it.
                      </p>
                      <button className={cx(btn, primary)}>Link to this member</button>
                    </>
                  )}
                </form>
              </>
            ) : (
              <p className="text-sm text-muted">
                {memberElsewhere ? "This mobile number belongs to a member outside your area." : "No member has this mobile number."}
                {!memberElsewhere && p.typedMemberNo && ` The form gives the membership number ${p.typedMemberNo}.`}
              </p>
            )}
          </Card>
          {others.length > 0 && (
            <Card title="Other forms from this person or number">
              <ul className="space-y-2 text-sm">
                {others.map((o) => (
                  <li key={o.id}><Link href={`/admin/skills/${o.id}`} className="font-semibold text-teal-800 hover:underline">{o.refNo}</Link> · {o.name} · {fmtDate(o.createdAt)}</li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Status">
            <form action={setSkillsStatus} className="flex gap-2">
              <input type="hidden" name="id" value={p.id} />
              {(["new", "reviewed"] as const).map((v) => (
                <button key={v} name="status" value={v} aria-pressed={p.status === v} className={cx(btn, "flex-1 capitalize", p.status === v ? "bg-teal-700 text-white" : "bg-teal-50 text-ink hover:bg-teal-100")}>{v}</button>
              ))}
            </form>
          </Card>
          <Card title="Team notes">
            <form action={addSkillsNote} className="space-y-2">
              <input type="hidden" name="id" value={p.id} />
              <textarea name="note" rows={3} maxLength={2000} required placeholder="Only the team sees this." className={`${input} w-full`} />
              <button className={cx(btn, primary)}>Add note</button>
            </form>
            {p.notes.length > 0 && (
              <ul className="mt-4 space-y-3 text-sm">
                {p.notes.map((n, i) => (
                  <li key={i} className="border-l-2 border-gold-500 pl-3">
                    <p className="whitespace-pre-line">{n.text}</p>
                    <p className="mt-1 text-[12px] text-muted">{n.by} · {fmtDate(n.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {canDelete && (
            <Card title="Delete this form">
              <p className="mb-3 text-sm text-muted">Use this when the person asks us to delete their details. It cannot be undone.</p>
              {sure ? (
                <form action={deleteSkillsProfile} className="flex gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  <button className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Yes, delete it</button>
                  <button type="button" onClick={() => setSure(false)} className={cx(btn, secondary)}>Keep it</button>
                </form>
              ) : <button type="button" onClick={() => setSure(true)} className={cx(btn, secondary)}>Delete</button>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** On the member page: what they told us, or a way to ask them. */
export function SkillsCard({ member: m, profile, canMessage }: {
  member: { memberNo: string; mobile: string };
  profile?: { id: string; refNo: string; skills: string[]; otherSkills?: string; years: string };
  canMessage: boolean;
}) {
  return (
    <Card title="Skills and experience">
      {profile ? (
        <>
          <div className="mb-3 flex flex-wrap gap-1"><Tags keys={profile.skills} list={t.skillList} />{profile.otherSkills && <span className="text-[13px]">{profile.otherSkills}</span>}</div>
          <Link href={`/admin/skills/${profile.id}`} className="text-sm font-semibold text-teal-700 underline">Open {profile.refNo} with all answers</Link>
        </>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">No form linked to this member yet.</p>
          {canMessage && <a href={whatsappShare(askMessage(formUrl(m.memberNo)), `91${m.mobile}`)} target="_blank" rel="noopener noreferrer" className={cx(btn, secondary)}>Send them the form on WhatsApp</a>}
        </>
      )}
    </Card>
  );
}
