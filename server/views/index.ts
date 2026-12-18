import { siteViews } from "./site";
import { adminViews } from "./admin";

export const views = { ...siteViews, ...adminViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
