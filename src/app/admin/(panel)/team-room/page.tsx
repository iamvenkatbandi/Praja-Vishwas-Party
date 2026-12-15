import { read } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { roomsFor } from "@/lib/rooms";
import TeamRoom from "./TeamRoom";

export const metadata = { title: "Team room" };

export default async function TeamRoomPage() {
  const u = await requireAdmin();
  const team = await read((db) => db.admins.filter((a) => a.active));
  const rooms = roomsFor(u, team);
  const callsReady = !!(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET);
  return <TeamRoom me={{ id: u.id, name: u.name }} rooms={rooms} callsReady={callsReady} />;
}
