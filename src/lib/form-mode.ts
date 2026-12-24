import { useQuery } from "@tanstack/react-query";
import { fetchView } from "@/lib/api";
import type { JoinBox, JoinField } from "@/lib/join-boxes";

type FormMode = { sms: boolean; photos: boolean; optional: JoinBox[]; order: JoinField[] };

/** What the server can do right now (SMS codes, keeping photos), and how the Founder set up the Join form. */
export function useFormModeQuery() {
  return useQuery({
    queryKey: ["site.formMode", {}],
    queryFn: () => fetchView("site.formMode", {}) as Promise<FormMode>,
    staleTime: 5 * 60_000,
    // After a failure the form is shown with the usual settings; its boxes must not start the loading over.
    retryOnMount: false,
  });
}

/** The same, undefined while loading. */
export const useFormMode = () => useFormModeQuery().data;
