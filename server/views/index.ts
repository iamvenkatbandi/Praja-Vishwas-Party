import { siteViews } from "./site";
import { adminViews } from "./admin";
import { skillsViews } from "./skills";
import { factViews } from "./facts";
import { scriptViews } from "./scripts";
import { activityViews } from "./activity";
import { presentationViews } from "./presentations";
import { legalViews } from "./legal";
import { legalElectionViews } from "./legal-elections";
import { socialViews } from "./social";
import { socialMoreViews } from "./social-more";

export const views = { ...siteViews, ...adminViews, ...skillsViews, ...factViews, ...scriptViews, ...activityViews, ...presentationViews, ...legalViews, ...legalElectionViews, ...socialViews, ...socialMoreViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews & typeof skillsViews & typeof factViews & typeof scriptViews & typeof activityViews & typeof presentationViews & typeof legalViews & typeof legalElectionViews & typeof socialViews & typeof socialMoreViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
