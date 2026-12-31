import { useQuery } from "@tanstack/react-query";

export type SiteLayoutData = { noticeTe: string; noticeEn: string; courses?: boolean };

/**
 * Notice bar text set in the control room. Until it loads (or if it fails) the built-in text shows.
 */
export function useSiteLayout(enabled = true) {
  const { data } = useQuery({
    queryKey: ["site.layout"],
    queryFn: async () => ((await (await fetch("/api/view/site.layout")).json()) as { data: SiteLayoutData }).data,
    enabled,
    staleTime: 60_000,
  });
  return {
    noticeTe: data?.noticeTe || "",
    noticeEn: data?.noticeEn || "",
    courses: !!data?.courses,
  };
}
