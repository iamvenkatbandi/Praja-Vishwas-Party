import { useSearchParams } from "react-router";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import TeamRoom from "./TeamRoom";

export default function TeamRoomPage() {
  const [sp] = useSearchParams();
  const { me, staff, callsReady, canModerate } = useView("admin.teamRoom");
  return (
    <>
      <AdminTitle title="Team room" />
      <TeamRoom
        me={me}
        staff={staff}
        callsReady={callsReady}
        canModerate={canModerate}
        initialChannel={sp.get("c") ?? undefined}
        initialMessage={sp.get("m") ?? undefined}
      />
    </>
  );
}
