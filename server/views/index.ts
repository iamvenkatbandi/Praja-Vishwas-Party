import { siteViews } from "./site";
import { adminViews } from "./admin";
import { skillsViews } from "./skills";
import { factViews } from "./facts";
import { scriptViews } from "./scripts";
import { activityViews } from "./activity";
import { presentationViews } from "./presentations";

export const views = { ...siteViews, ...adminViews, ...skillsViews, ...factViews, ...scriptViews, ...activityViews, ...presentationViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews & typeof skillsViews & typeof factViews & typeof scriptViews & typeof activityViews & typeof presentationViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
