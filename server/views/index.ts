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
import { socialLocalViews } from "./social-local";
import { farmersViews } from "./farmers";
import { studentsViews } from "./students";
import { youthViews } from "./youth";
import { professionalsViews } from "./professionals";
import { womenViews } from "./women";
import { tradersViews } from "./traders";
import { workersViews } from "./workers";
import { learnViews } from "./learn";
import { courseViews } from "./courses";

export const views = { ...siteViews, ...adminViews, ...skillsViews, ...factViews, ...scriptViews, ...activityViews, ...presentationViews, ...legalViews, ...legalElectionViews, ...socialViews, ...socialMoreViews, ...socialLocalViews, ...farmersViews, ...studentsViews, ...youthViews, ...professionalsViews, ...womenViews, ...workersViews, ...tradersViews, ...learnViews, ...courseViews } as Record<string, (q: URLSearchParams) => Promise<unknown>>;

type All = typeof siteViews & typeof adminViews & typeof skillsViews & typeof factViews & typeof scriptViews & typeof activityViews & typeof presentationViews & typeof legalViews & typeof legalElectionViews & typeof socialViews & typeof socialMoreViews & typeof socialLocalViews & typeof farmersViews & typeof studentsViews & typeof youthViews & typeof professionalsViews & typeof womenViews & typeof workersViews & typeof tradersViews & typeof learnViews & typeof courseViews;
export type ViewName = keyof All;
export type ViewData<N extends ViewName> = Awaited<ReturnType<All[N]>>;
