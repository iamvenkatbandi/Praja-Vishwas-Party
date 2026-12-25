import { useState } from "react";
import { useParams } from "react-router";
import { FileDown, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { SOCIAL_WING, kindLabels, statusLabels } from "@/lib/org-plan";
import { addSeat, assignSeat, deleteCommittee, makeSeatLetter, removeSeat, updateCommittee } from "@/actions";
import type { Letter, LetterHead, LetterheadDetails } from "@/lib/types";
import { downloadLetter, formatNames, formats, type Format } from "./docs/download";
import { langNames, type Lang } from "./docs/letter-lang";
import { Card, PageHead, StatCard, btn, cx, input, primary, secondary } from "./ui";

export default function Committee() {
  const { id } = useParams();
  const { committee: c, path, canEdit, letters, letterhead, canOpenLetters, unitHead, personHeads } = useView("admin.committee", { id });
  const empty = c.seats - c.filled;
  const anyFilled = c.filled > 0;
  const team = c.under === SOCIAL_WING;

  return (
    <div className="pb-8">
      <AdminTitle title={c.name} />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        {c.unitId ? (
          <>
            <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
            {path.map((p) => (
              <span key={p.id} className="flex gap-1.5">
                <span aria-hidden>/</span>
                <Link href={`/admin/organisation?unit=${p.id}`} className="hover:text-teal-700">{p.name}</Link>
              </span>
            ))}
          </>
        ) : (
          <>
            <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
            {(team || c.key === SOCIAL_WING) && (
              <span className="flex gap-1.5">
                <span aria-hidden>/</span>
                <Link href="/admin/social-media-wing?view=teams" className="hover:text-teal-700">Social Media Wing chart</Link>
              </span>
            )}
          </>
        )}
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">{c.name}</span>
      </nav>
      <PageHead
        eyebrow={team ? "Social Media Wing team" : c.group ? `${c.group} wing` : kindLabels[c.kind]}
        title={c.name}
        sub={c.purpose}
        actions={<span className={cx("rounded-full border px-3 py-1 text-xs font-semibold", c.status === "suggested" ? "border-gold-400 bg-gold-50 text-gold-600" : c.status === "planned" ? "border-line bg-surface text-muted" : "border-teal-600/30 bg-teal-50 text-teal-800")}>{c.phase && c.status === "planned" ? c.phase : statusLabels[c.status]}</span>}
      />
      <div className="mb-4 rounded-xl border border-line bg-white px-4 py-3">
        <HeadDownloads label={`${team ? "Team" : c.kind === "wing" ? "Wing" : c.kind === "department" ? "Department" : "Committee"} letterhead (blank)`} head={unitHead} letterhead={letterhead} canOpen={canOpenLetters} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Seats" value={c.seats} />
            <StatCard label="Filled" value={c.filled} hint={c.seats ? `${Math.round((c.filled / c.seats) * 100)}%` : undefined} />
            <StatCard label="Still open" value={empty} hint={c.lead ? `Led by ${c.lead}` : undefined} />
          </div>

          <Card title="Seats" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {c.seatList.map((s, i) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted">{i + 1}</span>
                  <div className="min-w-[180px] flex-1">
                    <p className="text-sm font-semibold text-ink">{s.title}</p>
                    {s.name ? (
                      <p className="text-sm text-muted">
                        {s.memberId ? (
                          <Link href={`/admin/members/${s.memberId}`} className="font-medium text-teal-700 hover:text-teal-900">{s.name}</Link>
                        ) : (
                          <span className="font-medium text-ink">{s.name}</span>
                        )}
                        {s.memberNo ? ` · ${s.memberNo}` : " · not a member yet"}
                      </p>
                    ) : (
                      <p className="text-sm text-gold-600">Open seat</p>
                    )}
                    {s.name && (
                      <SeatLetter
                        letter={letters.find((l) => l.id === s.letterId)}
                        letterhead={letterhead}
                        canOpen={canOpenLetters}
                        make={canEdit ? { committeeId: c.id, seatId: s.id } : null}
                      />
                    )}
                    {personHeads[s.id] && <HeadDownloads label="Personal letterhead" head={personHeads[s.id]} letterhead={letterhead} canOpen={canOpenLetters} />}
                  </div>
                  {canEdit && (
                    <form key={`${s.id}:${s.memberNo || s.name || ""}`} action={assignSeat} className="flex w-full gap-2 sm:w-auto">
                      <input type="hidden" name="committeeId" value={c.id} />
                      <input type="hidden" name="seatId" value={s.id} />
                      <input
                        name="person"
                        defaultValue={s.memberNo || s.name || ""}
                        aria-label={`Person for ${s.title}`}
                        placeholder="Member no., mobile or name"
                        className={cx(input, "w-full sm:w-56")}
                      />
                      <button className={cx(btn, secondary, "px-3")}>Save</button>
                    </form>
                  )}
                  {canEdit && !s.name && (
                    <form action={removeSeat}>
                      <input type="hidden" name="committeeId" value={c.id} />
                      <input type="hidden" name="seatId" value={s.id} />
                      <button title="Remove this seat" aria-label={`Remove seat ${s.title}`} className="rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-700">
                        <X className="size-4" />
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form key={c.seats} action={addSeat} className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
                <input type="hidden" name="committeeId" value={c.id} />
                <input name="title" required maxLength={80} placeholder="New seat, e.g. Joint Secretary" className={cx(input, "min-w-[220px] flex-1")} />
                <button className={cx(btn, primary)}>Add seat</button>
              </form>
            )}
          </Card>
          {canEdit && (
            <p className="text-xs text-muted">
              Type a member number (like PVP-AP-000123) or mobile to link a registered member. A plain name keeps a seat for someone who has not joined yet.
              Saving a new person makes their appointment letter, ready to download here and kept under Letterheads. Nothing is sent to them.
              Clear the box and save to empty a seat.
            </p>
          )}
        </div>

        <aside className="space-y-6">
          {canEdit ? (
            <Card title="Details">
              <form key={`${c.name}:${c.status}:${c.purpose || ""}`} action={updateCommittee} className="space-y-3">
                <input type="hidden" name="id" value={c.id} />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Name</span>
                  <input name="name" defaultValue={c.name} className={cx(input, "w-full")} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">What it does</span>
                  <textarea name="purpose" defaultValue={c.purpose || ""} rows={4} className={cx(input, "w-full")} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Status</span>
                  <select name="status" defaultValue={c.status} className={cx(input, "w-full")}>
                    <option value="active">Forming now</option>
                    <option value="planned">Later phase</option>
                    <option value="suggested">Suggested, not agreed</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-ink">Phase (optional)</span>
                  <input name="phase" defaultValue={c.phase || ""} placeholder="e.g. Phase 2" className={cx(input, "w-full")} />
                </label>
                <button className={cx(btn, primary)}>Save</button>
              </form>
              <form action={deleteCommittee} className="mt-4 border-t border-line pt-4">
                <input type="hidden" name="id" value={c.id} />
                <button disabled={anyFilled} className={cx(btn, "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Remove committee</button>
                {anyFilled && <p className="mt-2 text-xs text-muted">Empty every seat first to remove it.</p>}
              </form>
            </Card>
          ) : (
            <Card title="About">
              <p className="text-sm text-muted">Only {c.unitId ? "staff for this area" : "the Founder"} can change this committee.</p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

/** The appointment letter of the person in a seat: download it, open it under Letterheads, or make one if the seat was filled before letters were automatic. */
/** PDF and JPG downloads in English and Telugu. */
function FileButtons({ busy, onGet }: { busy: string; onGet: (lang: Lang, format: Format) => void }) {
  return (
    <>
      {(["en", "te"] as const).flatMap((lang) =>
        formats.map((format) => (
          <button
            key={`${lang}:${format}`}
            type="button"
            onClick={() => onGet(lang, format)}
            disabled={!!busy}
            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-50"
          >
            <FileDown className="size-3.5" /> {busy === `${lang}:${format}` ? "Preparing…" : `${formatNames[format]} ${langNames[lang]}`}
          </button>
        )),
      )}
    </>
  );
}

/** Downloads of a blank letterhead with a wing, department or person's own lines, in either language. */
function HeadDownloads({ label, head, letterhead, canOpen }: { label: string; head: LetterHead; letterhead: LetterheadDetails; canOpen: boolean }) {
  const [busy, setBusy] = useState("");
  async function get(lang: Lang, format: Format) {
    setBusy(`${lang}:${format}`);
    try {
      await downloadLetter({ head }, letterhead, `${head.en[0]} letterhead`, lang, format);
    } finally {
      setBusy("");
    }
  }
  const open = `/admin/letterheads?head=${encodeURIComponent(head.kind === "unit" ? `unit:${head.committeeId}` : `person:${head.committeeId}:${head.seatId}`)}`;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span>{label}</span>
      <FileButtons busy={busy} onGet={get} />
      {canOpen && <Link href={open} className="font-semibold text-teal-700 hover:text-teal-900">Write a letter on it</Link>}
    </p>
  );
}

function SeatLetter({ letter, letterhead, canOpen, make }: { letter?: Letter; letterhead: LetterheadDetails; canOpen: boolean; make: { committeeId: string; seatId: string } | null }) {
  const [busy, setBusy] = useState("");
  if (!letter) {
    if (!make) return null;
    return (
      <form action={makeSeatLetter} className="mt-1">
        <input type="hidden" name="committeeId" value={make.committeeId} />
        <input type="hidden" name="seatId" value={make.seatId} />
        <button className="text-xs font-semibold text-teal-700 underline hover:text-teal-900">Make appointment letter</button>
      </form>
    );
  }
  async function get(lang: Lang, format: Format) {
    setBusy(`${lang}:${format}`);
    try {
      await downloadLetter(letter!, letterhead, `${letter!.refNo} ${letter!.subject}`, lang, format);
    } finally {
      setBusy("");
    }
  }
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span>Appointment letter {letter.refNo}</span>
      <FileButtons busy={busy} onGet={get} />
      {canOpen && <Link href={`/admin/letterheads?id=${letter.id}`} className="font-semibold text-teal-700 hover:text-teal-900">Open to edit</Link>}
    </p>
  );
}
