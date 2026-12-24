import { useState } from "react";
import type { Dict } from "@/content/en";
import { inviteLink, whatsappShare } from "@/lib/referral";

/** A member's personal link with WhatsApp and copy buttons, for dark panels. */
export default function ShareLink({ code, message, t }: { code: string; message: string; t: Dict["join"] }) {
  const [copied, setCopied] = useState(false);
  const link = inviteLink(code);
  return (
    <>
      <p className="mt-5 select-all break-all rounded-2xl bg-white/10 px-4 py-3 font-semibold ring-1 ring-white/15">{link}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={whatsappShare(`${message} ${link}`)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-gold-500 text-teal-950 px-6 py-3.5 font-semibold hover:bg-gold-400 transition">
          {t.shareWhatsapp}
        </a>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}
          className="rounded-full ring-1 ring-white/40 px-6 py-3.5 font-semibold hover:bg-white/10 transition"
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
    </>
  );
}
