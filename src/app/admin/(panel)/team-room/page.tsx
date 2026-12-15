import { requireAdmin } from "@/lib/auth";
import { staffOf, team } from "@/lib/chat";
import TeamRoom from "./TeamRoom";

export const metadata = { title: "Team room" };

export default async function TeamRoomPage({ searchParams }: PageProps<"/admin/team-room">) {
  const u = await requireAdmin();
  const sp = await searchParams;
  const staff = staffOf(await team());
  const callsReady = !!(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <TeamRoom
      me={u.id}
      staff={staff}
      callsReady={callsReady}
      canModerate={u.role === "founder"}
      initialChannel={one(sp.c)}
      initialMessage={one(sp.m)}
    />
  );
}
