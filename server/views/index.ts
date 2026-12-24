import { siteViews } from "./site";
import { adminViews } from "./admin";
import { skillsViews } from "./skills";

export const views = { ...siteViews, ...adminViews, ...skillsViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews & typeof skillsViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
