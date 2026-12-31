import { useEffect, useRef, useState } from "react";
import { courseText } from "@/content/courses";
import type { Bi } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { bigBtn, gold, line } from "./courseParts";

type Paper = { no: string; title: Bi; lessons: number; issuedAt: string };
// The drawing code is loaded only by somebody who has a certificate.
const draw = () => import("@/pages/admin/docs/certificate");

/** The member's certificate on screen, and as PDF and JPG. */
export function CertificatePaper({ certificate: c, me, lang }: { certificate: Paper; me: { name: string; memberNo: string }; lang: Locale }) {
  const w = courseText[lang];
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { no, title, lessons, issuedAt } = c;
  const { name, memberNo } = me;
  useEffect(() => {
    let live = true;
    void draw().then((d) => d.renderCertificate({ no, title, lessons, issuedAt, name, memberNo }, 1)).then((cv) => {
      if (!live || !box.current) return;
      cv.className = "block h-auto w-full";
      cv.setAttribute("role", "img");
      cv.setAttribute("aria-label", `${w.certTitle}: ${name}, ${title[lang]}, ${no}`);
      box.current.replaceChildren(cv);
      setReady(true);
    }).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [no, title, lessons, issuedAt, name, memberNo, lang, w]);
  const save = (format: "pdf" | "jpg") => void draw().then((d) => d.downloadCertificate({ no, title, lessons, issuedAt, name, memberNo }, format)).catch(() => setFailed(true));
  return (
    <section className="rounded-3xl bg-white p-4 ring-1 ring-line sm:p-6">
      <h2 className="font-display mb-4 text-2xl font-semibold">{w.certTitle}</h2>
      <div className="overflow-hidden rounded-xl ring-1 ring-line">
        <div ref={box} />
        {!ready && <p className="grid aspect-[297/210] place-items-center text-muted">{failed ? w.errors.generic : w.drawing}</p>}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" disabled={!ready} onClick={() => save("pdf")} className={`${bigBtn} ${gold}`}>{w.downloadPdf}</button>
        <button type="button" disabled={!ready} onClick={() => save("jpg")} className={`${bigBtn} ${line}`}>{w.downloadJpg}</button>
      </div>
    </section>
  );
}
