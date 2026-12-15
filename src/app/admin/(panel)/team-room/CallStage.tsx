"use client";

import { useEffect, useState } from "react";
import { LiveKitRoom, VideoConference, RoomAudioRenderer } from "@livekit/components-react";
import "@livekit/components-styles";

/** Voice or video call for one team room, powered by LiveKit. */
export default function CallStage({ room, video, onLeave }: { room: string; video: boolean; onLeave: () => void }) {
  const [conn, setConn] = useState<{ token: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/admin/room-api/token?room=${encodeURIComponent(room)}`, { cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(await r.json().catch(() => ({})))))
      .then((d) => live && setConn(d))
      .catch((e) => live && setError(e?.error === "calls_not_configured" ? "Calls are not set up yet." : "Could not start the call."));
    return () => { live = false; };
  }, [room]);
  if (error) return <p className="p-6 text-teal-100">{error}</p>;
  if (!conn) return <div className="h-[420px] grid place-items-center text-teal-100/70">Connecting…</div>;
  return (
    <LiveKitRoom serverUrl={conn.url} token={conn.token} connect audio video={video} onDisconnected={onLeave} style={{ height: 460 }}>
      <VideoConference />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}
