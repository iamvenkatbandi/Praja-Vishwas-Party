import { Outlet } from "react-router";
import Boundary, { Loading } from "@/components/Boundary";
import { Suspense } from "react";
import Panel from "./PanelLayout";
import Login from "./Login";
import Dashboard from "./Dashboard";
import Members from "./Members";
import Member from "./Member";
import Activity from "./Activity";
import Referrals from "./Referrals";
import Verification from "./Verification";
import Audit from "./Audit";
import Messages from "./Messages";
import Team from "./Team";
import TeamRoomPage from "./team-room/TeamRoomPage";
import Grievances from "./Grievances";
import GrievanceDetail from "./GrievanceDetail";
import Events from "./Events";
import EventDetail from "./EventDetail";
import Volunteers from "./Volunteers";
import { VolunteerApplications, VolunteerApplication } from "./VolunteerApplications";
import { SkillsDirectory, SkillsProfilePage } from "./Skills";
import Organisation from "./Organisation";
import OrgChart from "./OrgChart";
import SocialWing from "./SocialWing";
import { SocialToday, SocialCalendar, SocialPosts } from "./SocialDesk";
import { SocialNewPost, SocialPostPage } from "./SocialPost";
import { SocialAccounts } from "./SocialAccounts";
import { SocialNewsPage } from "./SocialNews";
import { SocialReplies } from "./SocialReplies";
import { SocialReport } from "./SocialReport";
import { SocialLocals } from "./SocialLocals";
import { SocialElections } from "./SocialElection";
import FarmersWing from "./FarmersWing";
import { FarmersCalls, FarmersDamage, FarmersFamily, FarmersToday } from "./FarmersDesk";
import { FarmersCase, FarmersNew } from "./FarmersCase";
import { FarmersCentres, FarmersMeetings, FarmersReport, FarmersTeams } from "./FarmersField";
import StudentsWing from "./StudentsWing";
import { StudentsCalls, StudentsPrivate, StudentsToday } from "./StudentsDesk";
import { StudentsCase, StudentsNew } from "./StudentsCase";
import { StudentsColleges, StudentsDates, StudentsReport, StudentsVoters } from "./StudentsField";
import YouthWing from "./YouthWing";
import { YouthCalls, YouthToday } from "./YouthDesk";
import { YouthCase, YouthNew } from "./YouthCase";
import { YouthAgents, YouthJobs } from "./YouthJobs";
import { YouthHelpers, YouthReport, YouthTeams } from "./YouthField";
import ItWing from "./ItWing";
import ProfessionalsWing from "./ProfessionalsWing";
import WomensWing from "./WomensWing";
import TradersWing from "./TradersWing";
import EthicsCommittee from "./EthicsCommittee";
import ResearchTeam from "./ResearchTeam";
import TrainingTeam from "./TrainingTeam";
import WorkersWing from "./WorkersWing";
import LegalWing from "./LegalWing";
import { LegalToday, LegalCalls, LegalCases, LegalFilings } from "./LegalDesk";
import { LegalCosts, LegalLawyers, LegalPaperPage, LegalPapers, LegalReport } from "./LegalMore";
import { LegalNewCall, LegalCasePage } from "./LegalCase";
import { LegalCandidatePage, LegalElections } from "./LegalElections";
import ItTeam from "./ItTeam";
import NriWing from "./NriWing";
import NriCountry from "./NriCountry";
import Committee from "./Committee";
import News from "./News";
import WebsiteContent from "./WebsiteContent";
import Forms from "./Forms";
import FormEdit from "./FormEdit";
import FormSubmission from "./FormSubmission";
import FactChecks from "./FactChecks";
import FactCheckEdit from "./FactCheckEdit";
import ResearchDesk from "./ResearchDesk";
import ResearchEdit from "./ResearchEdit";
import Scripts from "./Scripts";
import ScriptEdit from "./ScriptEdit";
import PresentationMaker from "./PresentationMaker";
import BirthdayWishes from "./BirthdayWishes";
import EditPost from "./EditPost";
import MemberCards from "./MemberCards";
import Letters from "./Letters";
import VideoStudio from "./VideoStudio";
import { ProfessionalsQuestions, ProfessionalsToday } from "./ProfessionalsDesk";
import { ProfessionalsCase, ProfessionalsNew } from "./ProfessionalsCase";
import { ProfessionalsDays, ProfessionalsExperts } from "./ProfessionalsField";
import { WomenCalls, WomenPrivate, WomenToday } from "./WomenDesk";
import { WomenCase, WomenNew } from "./WomenCase";
import { WomenLeaders, WomenMeetings } from "./WomenField";
import { WomenReport, WomenTeams } from "./WomenTeams";
import { WorkersAccidents, WorkersCalls, WorkersToday } from "./WorkersDesk";
import { WorkerCase, WorkerNew } from "./WorkersCase";
import { WorkersCamps } from "./WorkersField";
import { WorkersGroups, WorkersReport, WorkersTeams } from "./WorkersTeams";
import { TradersCalls, TradersLosses, TradersToday } from "./TradersDesk";
import { TraderCase, TraderNew } from "./TradersCase";
import { TradersMoney } from "./TradersMoney";
import { TradersPapers } from "./TradersPapers";
import { TradersGroups, TradersReport, TradersTeams } from "./TradersTeams";
import { ProfessionalsReport, ProfessionalsTeams, ProfessionalsVoters } from "./ProfessionalsTeams";
import { Courses } from "./Courses";
import { CourseEdit } from "./CourseEdit";
import { LessonEdit } from "./LessonEdit";
import { PageHead } from "./ui";

/** Frame for every control-room page. */
export function AdminShell() {
  return (
    <div className="min-h-screen bg-surface">
      <meta name="robots" content="noindex, nofollow" />
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

export function LoginPage() {
  return (
    <Boundary notFound={null}>
      <Login />
    </Boundary>
  );
}

/** Side bar and page area for signed-in staff. */
export function PanelPage() {
  return (
    <Boundary notFound={null} resetOnNavigate={false}>
      <Panel />
    </Boundary>
  );
}

export function AdminNotFound() {
  return <PageHead title="Not found" sub="There is no such page in the control room." />;
}

/** The pages, by name, for the router in src/main.tsx. This whole module loads only when someone opens /admin. */
export const pages = {
  Dashboard, Members, Member, Activity, Referrals, Verification, Audit, Messages, Team,
  TeamRoomPage, Grievances, GrievanceDetail, Events, EventDetail, Volunteers, VolunteerApplications, VolunteerApplication, SkillsDirectory, SkillsProfilePage, Organisation, OrgChart, SocialWing, SocialToday, SocialCalendar, SocialPosts, SocialNewPost, SocialPostPage, SocialAccounts, SocialNewsPage, SocialReplies, SocialReport, SocialLocals, SocialElections, LegalWing, LegalToday, LegalCalls, LegalNewCall, LegalCases, LegalCasePage, LegalElections, LegalCandidatePage, LegalFilings, LegalCosts, LegalPapers, LegalPaperPage, LegalLawyers, LegalReport, ItWing, ProfessionalsWing, WomensWing, WorkersWing, TradersWing, EthicsCommittee, ResearchTeam, TrainingTeam, FarmersWing, StudentsWing, YouthWing, ItTeam, NriWing, NriCountry, Committee, News, WebsiteContent, EditPost, Forms, FormEdit, FormSubmission, MemberCards, Letters, VideoStudio, FactChecks, FactCheckEdit, ResearchDesk, ResearchEdit, Scripts, ScriptEdit, PresentationMaker, BirthdayWishes,
  FarmersToday, FarmersCalls, FarmersDamage, FarmersFamily, FarmersNew, FarmersCase, FarmersCentres, FarmersMeetings, FarmersTeams, FarmersReport,
  StudentsToday, StudentsCalls, StudentsPrivate, StudentsNew, StudentsCase, StudentsDates, StudentsColleges, StudentsVoters, StudentsReport,
  YouthToday, YouthCalls, YouthNew, YouthCase, YouthJobs, YouthAgents, YouthHelpers, YouthTeams, YouthReport,
  WomenToday, WomenCalls, WomenPrivate, WomenNew, WomenCase, WomenMeetings, WomenLeaders, WomenTeams, WomenReport,
  WorkersToday, WorkersCalls, WorkersAccidents, WorkerNew, WorkerCase, WorkersCamps, WorkersGroups, WorkersTeams, WorkersReport,
  TradersToday, TradersCalls, TradersLosses, TradersPapers, TraderNew, TraderCase, TradersGroups, TradersTeams, TradersReport, TradersMoney,
  ProfessionalsToday, ProfessionalsQuestions, ProfessionalsNew, ProfessionalsCase, ProfessionalsDays, ProfessionalsExperts, ProfessionalsVoters, ProfessionalsTeams, ProfessionalsReport,
  Courses, CourseEdit, LessonEdit,
  AdminNotFound,
};
