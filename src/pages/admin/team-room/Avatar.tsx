import { hue, initials } from "./format";

export default function Avatar({ id, name, size = 36, online }: { id: string; name: string; size?: number; online?: boolean }) {
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid h-full w-full place-items-center rounded-full font-bold text-white"
        style={{ background: `hsl(${hue(id)} 45% 36%)`, fontSize: Math.max(10, size / 3) }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {online !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-white ${online ? "bg-emerald-500" : "bg-white border border-teal-900/30"}`}
          title={online ? "Online" : "Away"}
        />
      )}
    </span>
  );
}
