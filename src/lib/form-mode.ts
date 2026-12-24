import { useQuery } from "@tanstack/react-query";
import { fetchView } from "@/lib/api";

/** What the server can do right now: SMS codes, and keeping photos. Undefined while loading. */
export function useFormMode() {
  return useQuery({ queryKey: ["site.formMode", {}], queryFn: () => fetchView("site.formMode", {}) as Promise<{ sms: boolean; photos: boolean }>, staleTime: 5 * 60_000 }).data;
}
