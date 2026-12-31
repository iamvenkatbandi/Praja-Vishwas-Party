import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Navigate, Outlet, Route, RouterProvider, createBrowserRouter, createRoutesFromElements, useLocation, useNavigate } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/noto-sans-telugu";
import "@fontsource-variable/noto-serif-telugu";
import "./globals.css";
import { queryClient, setNavigator } from "@/lib/api";
import LangRedirect from "@/components/LangRedirect";
import SiteLayout from "@/pages/site/SiteLayout";
import Home from "@/pages/site/Home";
import About from "@/pages/site/About";
import Contact from "@/pages/site/Contact";
import CertificateCheck from "@/pages/site/CertificateCheck";
import Course from "@/pages/site/Course";
import Courses from "@/pages/site/Courses";
import CourseTest from "@/pages/site/CourseTest";
import ApplyForm from "@/pages/site/ApplyForm";
import Events from "@/pages/site/Events";
import FactChecks, { FactCheckPage } from "@/pages/site/FactChecks";
import Grievance from "@/pages/site/Grievance";
import Ideas from "@/pages/site/Ideas";
import Invite from "@/pages/site/Invite";
import Join from "@/pages/site/Join";
import Lesson from "@/pages/site/Lesson";
import MyWork from "@/pages/site/MyWork";
import News from "@/pages/site/News";
import Photo from "@/pages/site/Photo";
import Post from "@/pages/site/Post";
import Privacy from "@/pages/site/Privacy";
import Skills from "@/pages/site/Skills";
import Terms from "@/pages/site/Terms";
import Transparency from "@/pages/site/Transparency";
import Volunteer from "@/pages/site/Volunteer";
import Verify from "@/pages/site/Verify";
import NotFound from "@/pages/site/NotFound";

/*
 * After a new version goes live, a page opened before it still asks for the old version's files,
 * which no longer exist. Then the page reloads itself once to get the new version, instead of going blank.
 */
const RELOADED = "pvp.reloadedForNewVersion";
function reloadForNewVersion(error: unknown): never {
  if (!sessionStorage.getItem(RELOADED)) {
    sessionStorage.setItem(RELOADED, String(Date.now()));
    window.location.reload();
  }
  throw error;
}
window.addEventListener("vite:preloadError", (e) => {
  e.preventDefault();
  reloadForNewVersion((e as Event & { payload?: unknown }).payload);
});
// Once a page has loaded fine for a while, a later new version may reload it again.
setTimeout(() => sessionStorage.removeItem(RELOADED), 10_000);

// The control room is loaded only when someone opens /admin.
const adminModule = () => import("@/pages/admin/routes").catch(reloadForNewVersion);
type AdminPage = keyof Awaited<ReturnType<typeof adminModule>>["pages"];
const admin = (name: AdminPage) => async () => ({ Component: (await adminModule()).pages[name] });

/** Lets server responses redirect through the router. */
function NavigatorBridge() {
  const navigate = useNavigate();
  useEffect(() => setNavigator((to) => navigate(to, { replace: true })), [navigate]);
  return null;
}

/** Scrolls to the top on page change, or to #anchor when there is one. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

/** Shown if a page fails to load at all, instead of a blank screen. */
function RootError() {
  return (
    <div role="alert" style={{ maxWidth: 560, margin: "0 auto", padding: "96px 20px", textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <p style={{ fontSize: 26, fontWeight: 600 }}>Something went wrong · ఏదో పొరపాటు జరిగింది</p>
      <p style={{ marginTop: 12, color: "#4a5f60" }}>The website may have just been updated. Reloading usually fixes it.</p>
      <button onClick={() => window.location.reload()} style={{ marginTop: 28, padding: "12px 28px", borderRadius: 999, border: 0, background: "#e8a824", fontWeight: 600, cursor: "pointer" }}>
        Reload · మళ్ళీ లోడ్ చేయండి
      </button>
    </div>
  );
}

/** Wraps every page: redirect helper and scroll handling. */
function Root() {
  return (
    <>
      <NavigatorBridge />
      <ScrollManager />
      <Outlet />
    </>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Root />} errorElement={<RootError />}>
      <Route path="/" element={<LangRedirect />} />
      <Route path="/admin" lazy={async () => ({ Component: (await adminModule()).AdminShell })}>
        <Route path="login" lazy={async () => ({ Component: (await adminModule()).LoginPage })} />
        <Route lazy={async () => ({ Component: (await adminModule()).PanelPage })}>
          <Route index lazy={admin("Dashboard")} />
          <Route path="members" lazy={admin("Members")} />
          <Route path="members/:id" lazy={admin("Member")} />
          <Route path="activity" lazy={admin("Activity")} />
          <Route path="referrals" lazy={admin("Referrals")} />
          <Route path="verification" lazy={admin("Verification")} />
          <Route path="audit" lazy={admin("Audit")} />
          <Route path="messages" lazy={admin("Messages")} />
          <Route path="team" lazy={admin("Team")} />
          <Route path="team-room" lazy={admin("TeamRoomPage")} />
          <Route path="grievances" lazy={admin("Grievances")} />
          <Route path="grievances/:id" lazy={admin("GrievanceDetail")} />
          <Route path="events" lazy={admin("Events")} />
          <Route path="events/:id" lazy={admin("EventDetail")} />
          <Route path="volunteers" lazy={admin("Volunteers")} />
          <Route path="volunteers/applications" lazy={admin("VolunteerApplications")} />
          <Route path="volunteers/applications/:id" lazy={admin("VolunteerApplication")} />
          <Route path="skills" lazy={admin("SkillsDirectory")} />
          <Route path="skills/:id" lazy={admin("SkillsProfilePage")} />
          <Route path="organisation" lazy={admin("Organisation")} />
          <Route path="organisation/chart" lazy={admin("OrgChart")} />
          <Route path="social-media-wing" lazy={admin("SocialToday")} />
          <Route path="social-media-wing/calendar" lazy={admin("SocialCalendar")} />
          <Route path="social-media-wing/posts" lazy={admin("SocialPosts")} />
          <Route path="social-media-wing/posts/new" lazy={admin("SocialNewPost")} />
          <Route path="social-media-wing/posts/:id" lazy={admin("SocialPostPage")} />
          <Route path="social-media-wing/accounts" lazy={admin("SocialAccounts")} />
          <Route path="social-media-wing/news" lazy={admin("SocialNewsPage")} />
          <Route path="social-media-wing/replies" lazy={admin("SocialReplies")} />
          <Route path="social-media-wing/report" lazy={admin("SocialReport")} />
          <Route path="social-media-wing/locals" lazy={admin("SocialLocals")} />
          <Route path="social-media-wing/election" lazy={admin("SocialElections")} />
          <Route path="social-media-wing/map" lazy={admin("SocialWing")} />
          <Route path="legal-wing" lazy={admin("LegalToday")} />
          <Route path="legal-wing/calls" lazy={admin("LegalCalls")} />
          <Route path="legal-wing/calls/new" lazy={admin("LegalNewCall")} />
          <Route path="legal-wing/cases" lazy={admin("LegalCases")} />
          <Route path="legal-wing/cases/:id" lazy={admin("LegalCasePage")} />
          <Route path="legal-wing/elections" lazy={admin("LegalElections")} />
          <Route path="legal-wing/elections/:id" lazy={admin("LegalCandidatePage")} />
          <Route path="legal-wing/filings" lazy={admin("LegalFilings")} />
          <Route path="legal-wing/costs" lazy={admin("LegalCosts")} />
          <Route path="legal-wing/papers" lazy={admin("LegalPapers")} />
          <Route path="legal-wing/papers/:id" lazy={admin("LegalPaperPage")} />
          <Route path="legal-wing/lawyers" lazy={admin("LegalLawyers")} />
          <Route path="legal-wing/report" lazy={admin("LegalReport")} />
          <Route path="legal-wing/map" lazy={admin("LegalWing")} />
          <Route path="it-wing" lazy={admin("ItWing")} />
          <Route path="professionals-wing" lazy={admin("ProfessionalsToday")} />
          <Route path="professionals-wing/new" lazy={admin("ProfessionalsNew")} />
          <Route path="professionals-wing/questions" lazy={admin("ProfessionalsQuestions")} />
          <Route path="professionals-wing/questions/:id" lazy={admin("ProfessionalsCase")} />
          <Route path="professionals-wing/service-days" lazy={admin("ProfessionalsDays")} />
          <Route path="professionals-wing/experts" lazy={admin("ProfessionalsExperts")} />
          <Route path="professionals-wing/council-voters" lazy={admin("ProfessionalsVoters")} />
          <Route path="professionals-wing/teams" lazy={admin("ProfessionalsTeams")} />
          <Route path="professionals-wing/report" lazy={admin("ProfessionalsReport")} />
          <Route path="professionals-wing/map" lazy={admin("ProfessionalsWing")} />
          <Route path="womens-wing" lazy={admin("WomenToday")} />
          <Route path="womens-wing/new" lazy={admin("WomenNew")} />
          <Route path="womens-wing/calls" lazy={admin("WomenCalls")} />
          <Route path="womens-wing/private" lazy={admin("WomenPrivate")} />
          <Route path="womens-wing/problems/:id" lazy={admin("WomenCase")} />
          <Route path="womens-wing/meetings" lazy={admin("WomenMeetings")} />
          <Route path="womens-wing/leaders" lazy={admin("WomenLeaders")} />
          <Route path="womens-wing/teams" lazy={admin("WomenTeams")} />
          <Route path="womens-wing/report" lazy={admin("WomenReport")} />
          <Route path="womens-wing/map" lazy={admin("WomensWing")} />
          <Route path="workers-wing" lazy={admin("WorkersToday")} />
          <Route path="workers-wing/new" lazy={admin("WorkerNew")} />
          <Route path="workers-wing/calls" lazy={admin("WorkersCalls")} />
          <Route path="workers-wing/accidents" lazy={admin("WorkersAccidents")} />
          <Route path="workers-wing/problems/:id" lazy={admin("WorkerCase")} />
          <Route path="workers-wing/camps" lazy={admin("WorkersCamps")} />
          <Route path="workers-wing/groups" lazy={admin("WorkersGroups")} />
          <Route path="workers-wing/teams" lazy={admin("WorkersTeams")} />
          <Route path="workers-wing/report" lazy={admin("WorkersReport")} />
          <Route path="workers-wing/map" lazy={admin("WorkersWing")} />
          <Route path="research-team" lazy={admin("ResearchTeam")} />
          <Route path="training-team" lazy={admin("TrainingTeam")} />
          <Route path="ethics-committee" lazy={admin("EthicsCommittee")} />
          <Route path="traders-wing" lazy={admin("TradersToday")} />
          <Route path="traders-wing/new" lazy={admin("TraderNew")} />
          <Route path="traders-wing/calls" lazy={admin("TradersCalls")} />
          <Route path="traders-wing/losses" lazy={admin("TradersLosses")} />
          <Route path="traders-wing/papers" lazy={admin("TradersPapers")} />
          <Route path="traders-wing/problems/:id" lazy={admin("TraderCase")} />
          <Route path="traders-wing/groups" lazy={admin("TradersGroups")} />
          <Route path="traders-wing/teams" lazy={admin("TradersTeams")} />
          <Route path="traders-wing/report" lazy={admin("TradersReport")} />
          <Route path="traders-wing/money" lazy={admin("TradersMoney")} />
          <Route path="traders-wing/map" lazy={admin("TradersWing")} />
          <Route path="farmers-wing" lazy={admin("FarmersToday")} />
          <Route path="farmers-wing/new" lazy={admin("FarmersNew")} />
          <Route path="farmers-wing/calls" lazy={admin("FarmersCalls")} />
          <Route path="farmers-wing/damage" lazy={admin("FarmersDamage")} />
          <Route path="farmers-wing/family" lazy={admin("FarmersFamily")} />
          <Route path="farmers-wing/problems/:id" lazy={admin("FarmersCase")} />
          <Route path="farmers-wing/centres" lazy={admin("FarmersCentres")} />
          <Route path="farmers-wing/meetings" lazy={admin("FarmersMeetings")} />
          <Route path="farmers-wing/teams" lazy={admin("FarmersTeams")} />
          <Route path="farmers-wing/report" lazy={admin("FarmersReport")} />
          <Route path="farmers-wing/map" lazy={admin("FarmersWing")} />
          <Route path="students-wing" lazy={admin("StudentsToday")} />
          <Route path="students-wing/new" lazy={admin("StudentsNew")} />
          <Route path="students-wing/calls" lazy={admin("StudentsCalls")} />
          <Route path="students-wing/private" lazy={admin("StudentsPrivate")} />
          <Route path="students-wing/problems/:id" lazy={admin("StudentsCase")} />
          <Route path="students-wing/dates" lazy={admin("StudentsDates")} />
          <Route path="students-wing/colleges" lazy={admin("StudentsColleges")} />
          <Route path="students-wing/voters" lazy={admin("StudentsVoters")} />
          <Route path="students-wing/report" lazy={admin("StudentsReport")} />
          <Route path="students-wing/map" lazy={admin("StudentsWing")} />
          <Route path="youth-wing" lazy={admin("YouthToday")} />
          <Route path="youth-wing/new" lazy={admin("YouthNew")} />
          <Route path="youth-wing/calls" lazy={admin("YouthCalls")} />
          <Route path="youth-wing/problems/:id" lazy={admin("YouthCase")} />
          <Route path="youth-wing/jobs" lazy={admin("YouthJobs")} />
          <Route path="youth-wing/agents" lazy={admin("YouthAgents")} />
          <Route path="youth-wing/blood-and-relief" lazy={admin("YouthHelpers")} />
          <Route path="youth-wing/teams" lazy={admin("YouthTeams")} />
          <Route path="youth-wing/report" lazy={admin("YouthReport")} />
          <Route path="youth-wing/map" lazy={admin("YouthWing")} />
          <Route path="it-team" lazy={admin("ItTeam")} />
          <Route path="nri-wing" lazy={admin("NriWing")} />
          <Route path="nri-wing/:id" lazy={admin("NriCountry")} />
          <Route path="organisation/committees/:id" lazy={admin("Committee")} />
          <Route path="fact-checks" lazy={admin("FactChecks")} />
          <Route path="fact-checks/:id" lazy={admin("FactCheckEdit")} />
          <Route path="research" lazy={admin("ResearchDesk")} />
          <Route path="research/:id" lazy={admin("ResearchEdit")} />
          <Route path="courses" lazy={admin("Courses")} />
          <Route path="courses/:id" lazy={admin("CourseEdit")} />
          <Route path="courses/:id/:lesson" lazy={admin("LessonEdit")} />
          <Route path="scripts" lazy={admin("Scripts")} />
          <Route path="scripts/:id" lazy={admin("ScriptEdit")} />
          <Route path="presentations" lazy={admin("PresentationMaker")} />
          <Route path="birthday-wishes" lazy={admin("BirthdayWishes")} />
          {/* The address of this page before it was called Presentation Maker. */}
          <Route path="slides" element={<Navigate to="/admin/presentations" replace />} />
          <Route path="news" lazy={admin("News")} />
          <Route path="news/:id" lazy={admin("EditPost")} />
          <Route path="website-content" lazy={admin("WebsiteContent")} />
          {/* The address of both pages before they were separated. */}
          <Route path="content/*" element={<Navigate to="/admin/news" replace />} />
          <Route path="forms" lazy={admin("Forms")} />
          <Route path="forms/:id" lazy={admin("FormEdit")} />
          <Route path="forms/:id/applications/:sid" lazy={admin("FormSubmission")} />
          <Route path="membership-card" lazy={admin("MemberCards")} />
          <Route path="letterheads" lazy={admin("Letters")} />
          <Route path="video-studio" lazy={admin("VideoStudio")} />
          <Route path="*" lazy={admin("AdminNotFound")} />
        </Route>
      </Route>
      {/* The phone page of a mandal or village. Its secret code stands behind the #, so it reaches no server log. */}
      <Route path="/local" lazy={async () => ({ Component: (await import("@/pages/site/LocalPosts").catch(reloadForNewVersion)).default })} />
      <Route path="/:lang" element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="apply/:slug" element={<ApplyForm />} />
        <Route path="courses" element={<Courses />} />
        <Route path="courses/:id" element={<Course />} />
        <Route path="courses/:id/test" element={<CourseTest />} />
        <Route path="courses/:id/:n" element={<Lesson />} />
        <Route path="certificate" element={<CertificateCheck />} />
        <Route path="certificate/:no" element={<CertificateCheck />} />
        <Route path="events" element={<Events />} />
        <Route path="fact-check" element={<FactChecks />} />
        <Route path="fact-check/:ref" element={<FactCheckPage />} />
        <Route path="grievance" element={<Grievance />} />
        <Route path="ideas" element={<Ideas />} />
        <Route path="join" element={<Join />} />
        <Route path="join/:code" element={<Join />} />
        <Route path="invite" element={<Invite />} />
        <Route path="my-work" element={<MyWork />} />
        <Route path="photo" element={<Photo />} />
        <Route path="news" element={<News />} />
        <Route path="news/:slug" element={<Post />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="skills" element={<Skills />} />
        <Route path="terms" element={<Terms />} />
        <Route path="transparency" element={<Transparency />} />
        <Route path="volunteer" element={<Volunteer />} />
        <Route path="verify" element={<Verify />} />
        <Route path="verify/:no" element={<Verify />} />
        {/* Pages that were removed: old shared links go to the join page. */}
        <Route path="core-team/*" element={<Navigate to="../join" replace />} />
        <Route path="founding-members" element={<Navigate to="../join" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<LangRedirect />} />
    </Route>,
  ),
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
