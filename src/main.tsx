import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Outlet, Route, RouterProvider, createBrowserRouter, createRoutesFromElements, useLocation, useNavigate } from "react-router";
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
import CoreTeam from "@/pages/site/CoreTeam";
import Role from "@/pages/site/Role";
import Events from "@/pages/site/Events";
import Founding from "@/pages/site/Founding";
import Grievance from "@/pages/site/Grievance";
import Ideas from "@/pages/site/Ideas";
import Join from "@/pages/site/Join";
import News from "@/pages/site/News";
import Post from "@/pages/site/Post";
import Privacy from "@/pages/site/Privacy";
import Terms from "@/pages/site/Terms";
import Transparency from "@/pages/site/Transparency";
import Volunteer from "@/pages/site/Volunteer";
import NotFound from "@/pages/site/NotFound";

// The control room is loaded only when someone opens /admin.
const adminModule = () => import("@/pages/admin/routes");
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
    <Route element={<Root />}>
      <Route path="/" element={<LangRedirect />} />
      <Route path="/admin" lazy={async () => ({ Component: (await adminModule()).AdminShell })}>
        <Route path="login" lazy={async () => ({ Component: (await adminModule()).LoginPage })} />
        <Route lazy={async () => ({ Component: (await adminModule()).PanelPage })}>
          <Route index lazy={admin("Dashboard")} />
          <Route path="members" lazy={admin("Members")} />
          <Route path="members/:id" lazy={admin("Member")} />
          <Route path="verification" lazy={admin("Verification")} />
          <Route path="founders" lazy={admin("Founders")} />
          <Route path="applicants" lazy={admin("Applicants")} />
          <Route path="applicants/:id" lazy={admin("Application")} />
          <Route path="audit" lazy={admin("Audit")} />
          <Route path="messages" lazy={admin("Messages")} />
          <Route path="team" lazy={admin("Team")} />
          <Route path="team-room" lazy={admin("TeamRoomPage")} />
          <Route path="grievances" lazy={admin("Grievances")} />
          <Route path="grievances/:id" lazy={admin("GrievanceDetail")} />
          <Route path="events" lazy={admin("Events")} />
          <Route path="events/:id" lazy={admin("EventDetail")} />
          <Route path="volunteers" lazy={admin("Volunteers")} />
          <Route path="organisation" lazy={admin("Organisation")} />
          <Route path="organisation/chart" lazy={admin("OrgChart")} />
          <Route path="organisation/committees/:id" lazy={admin("Committee")} />
          <Route path="content" lazy={admin("Content")} />
          <Route path="forms" lazy={admin("Forms")} />
          <Route path="content/posts/:id" lazy={admin("EditPost")} />
          <Route path="membership-card" lazy={admin("MemberCards")} />
          <Route path="letterheads" lazy={admin("Letters")} />
          <Route path="*" lazy={admin("AdminNotFound")} />
        </Route>
      </Route>
      <Route path="/:lang" element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="core-team" element={<CoreTeam />} />
        <Route path="core-team/:role" element={<Role />} />
        <Route path="events" element={<Events />} />
        <Route path="founding-members" element={<Founding />} />
        <Route path="grievance" element={<Grievance />} />
        <Route path="ideas" element={<Ideas />} />
        <Route path="join" element={<Join />} />
        <Route path="news" element={<News />} />
        <Route path="news/:slug" element={<Post />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="transparency" element={<Transparency />} />
        <Route path="volunteer" element={<Volunteer />} />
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
