import { useQuery } from "@tanstack/react-query";

export type SiteLayoutData = { noticeTe: string; noticeEn: string; foundingOpen: boolean; openRoles: string[] };

/**
 * Notice bar text and which extra sign-up forms are open, both set in the control room.
 * Until it loads (or if it fails) only Member and Volunteer show, which is the default.
 */
export function useSiteLayout(enabled = true) {
  const { data } = useQuery({
    queryKey: ["site.layout"],
    queryFn: async () => ((await (await fetch("/api/view/site.layout")).json()) as { data: SiteLayoutData }).data,
    enabled,
    staleTime: 60_000,
  });
  return {
    /** False until the answer arrives, so a page can wait before showing "closed". */
    ready: data !== undefined,
    noticeTe: data?.noticeTe || "",
    noticeEn: data?.noticeEn || "",
    foundingOpen: !!data?.foundingOpen,
    openRoles: data?.openRoles || [],
  };
}
