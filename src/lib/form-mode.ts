import { useQuery } from "@tanstack/react-query";
import { fetchView } from "@/lib/api";
import type { JoinBox } from "@/lib/join-boxes";

/** What the server can do right now: SMS codes, keeping photos, and which Join boxes may be left empty. Undefined while loading. */
export function useFormMode() {
  return useQuery({ queryKey: ["site.formMode", {}], queryFn: () => fetchView("site.formMode", {}) as Promise<{ sms: boolean; photos: boolean; optional: JoinBox[] }>, staleTime: 5 * 60_000 }).data;
}
