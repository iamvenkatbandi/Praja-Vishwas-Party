import { can, requireAdmin } from "../auth";
import { read } from "../db";
import { notFound } from "../http";
import { getPresentation, listPresentations, presentationsOn } from "../presentations";

/* Presentations saved for the team, for the Presentation Maker. */
export const presentationViews = {
  "admin.presentations": async () => {
    const u = await requireAdmin();
    const on = await presentationsOn();
    const list = on ? await listPresentations() : [];
    const deletedSlides = await read((db) => db.settings?.deletedSlides ?? []);
    return { on, deletedSlides, canDeleteSlides: can.deleteSlides(u), list: list.map(({ createdById, ...p }) => ({ ...p, canDelete: createdById === u.id || can.deletePresentations(u) })) };
  },
  "admin.presentation": async (q: URLSearchParams) => {
    await requireAdmin();
    const p = (await presentationsOn()) ? await getPresentation(q.get("id") ?? "") : null;
    if (!p) notFound();
    return p;
  },
};
