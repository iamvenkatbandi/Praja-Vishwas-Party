import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { setApplicationForm } from "@/actions";
import { roleTitle } from "./stages";
import { Badge, Card, PageHead, cx } from "./ui";

/** One on/off switch for a sign-up form on the website. */
function Switch({ form, open, label }: { form: string; open: boolean; label: string }) {
  return (
    <form action={setApplicationForm}>
      <input type="hidden" name="form" value={form} />
      <input type="hidden" name="open" value={open ? "0" : "1"} />
      <button
        role="switch"
        aria-checked={open}
        aria-label={`${label}: ${open ? "on" : "off"}`}
        className={cx("relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors", open ? "bg-teal-700" : "bg-gray-300")}
      >
        <span className={cx("inline-block size-5 rounded-full bg-white shadow transition-transform", open ? "translate-x-6" : "translate-x-1")} />
      </button>
    </form>
  );
}

function Row({ title, sub, children }: { title: string; sub: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-4 py-3">
      <span className="flex-1 min-w-0">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-[13px] text-muted">{sub}</span>
      </span>
      {children}
    </li>
  );
}

export default function Forms() {
  const { founding, roles } = useView("admin.forms");
  const openCount = roles.filter((r) => r.open).length + (founding.open ? 1 : 0);
  return (
    <div className="pb-8">
      <AdminTitle title="Sign-up forms" />
      <PageHead
        title="Sign-up forms"
        sub="Choose which forms people see on the website. Member and Volunteer are always open. Everything else stays off until you need someone, so visitors only see two simple choices."
      />
      <div className="grid xl:grid-cols-2 gap-6 items-start">
        <Card title="Always open">
          <ul className="divide-y divide-line">
            <Row title="Member" sub="Formally join the party. Voter ID is checked, then a membership card is sent.">
              <Badge value="verified" label="On" />
            </Row>
            <Row title="Volunteer" sub="Give time or skills. No membership needed.">
              <Badge value="verified" label="On" />
            </Row>
          </ul>
        </Card>
        <Card title={`Open only when you need someone (${openCount} on)`}>
          <ul className="divide-y divide-line">
            <Row
              title="Founding members"
              sub={<>{founding.count} on the <Link href="/admin/founders" className="text-teal-700 font-semibold">Founding members board</Link>. You can also add a member yourself from their member page.</>}
            >
              <Switch form="founding" open={founding.open} label="Founding members form" />
            </Row>
            {roles.map((r) => (
              <Row
                key={r.slug}
                title={roleTitle(r.slug)}
                sub={<>Core team role · <Link href={`/admin/applicants?role=${r.slug}`} className="text-teal-700 font-semibold">{r.count} application{r.count === 1 ? "" : "s"}</Link></>}
              >
                <Switch form={r.slug} open={r.open} label={`${roleTitle(r.slug)} applications`} />
              </Row>
            ))}
          </ul>
          <p className="mt-4 text-[13px] text-muted">
            When a form is off, its page tells visitors the team picks people directly, and the website stops taking new entries. Applications already received stay in Core team hiring.
          </p>
        </Card>
      </div>
      <p className="mt-6 text-sm text-muted">
        To give a role to someone without an application, seat them in the <Link href="/admin/organisation/chart" className="text-teal-700 font-semibold">Party chart</Link> by member number.
      </p>
    </div>
  );
}
