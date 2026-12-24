import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchView } from "./api";

/* Personal referral links: /join/<code>. The code belongs to one member and says nothing about them. */

export const cleanCode = (raw?: string | null) => (raw || "").trim().toUpperCase().slice(0, 12);

/** A member's personal link. Opens in the visitor's language. */
export const inviteLink = (code: string) => `${window.location.origin}/join/${code}`;

export const whatsappShare = (text: string, mobile = "") => `https://wa.me/${mobile}?text=${encodeURIComponent(text)}`;

const KEY = "pvp.invite";

/**
 * The invitation a visitor came with. Remembered until the tab is closed, so someone who opens a link,
 * reads other pages and then joins (or volunteers) is still counted for the member who invited them.
 */
export function useInvite(fromUrl?: string) {
  const [remembered] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) || "";
    } catch {
      return "";
    }
  });
  const code = cleanCode(fromUrl) || remembered;
  const { data } = useQuery({
    queryKey: ["site.referral", { code }],
    queryFn: () => fetchView("site.referral", { code }) as Promise<{ valid: boolean }>,
    enabled: !!code,
    staleTime: 5 * 60_000,
  });
  const valid = data?.valid;
  useEffect(() => {
    try {
      if (valid) sessionStorage.setItem(KEY, code);
      else if (valid === false && sessionStorage.getItem(KEY) === code) sessionStorage.removeItem(KEY);
    } catch {
      // Private browsing may refuse storage; the link still works on this page.
    }
  }, [valid, code]);
  return { code, valid };
}
