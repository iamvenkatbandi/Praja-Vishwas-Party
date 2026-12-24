import { siteViews } from "./site";
import { adminViews } from "./admin";
import { skillsViews } from "./skills";
import { factViews } from "./facts";

export const views = { ...siteViews, ...adminViews, ...skillsViews, ...factViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews & typeof skillsViews & typeof factViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
