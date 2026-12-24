import { useEffect, useMemo, useState } from "react";
import { AudioLines, Film, Upload as UploadIcon, X } from "lucide-react";
import type { Media, ProofKind } from "@/content/factcheck";
import { accepts, clock, fileTypes, openUpload, pieceOf, type Upload } from "./docs/upload";
import type { Original } from "./docs/original";
import { cx, input } from "./ui";

/** A box that takes several proofs together. */
export function ProofsUpload({ busy, onFiles }: { busy: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!busy) onFiles([...e.dataTransfer.files]);
      }}
      className="relative flex min-h-24 cursor-pointer items-center gap-4 rounded-md border-2 border-dashed border-teal-700/40 bg-teal-50 px-4 py-3 focus-within:ring-2 focus-within:ring-teal-600/40 hover:border-teal-700"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded bg-teal-800 text-white"><UploadIcon className="size-5" /></span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-teal-900">{busy ? "Opening the files…" : "Upload proofs: choose one or several files together"}</span>
        <span className="block text-[13px] text-muted">Clippings, photos, documents, videos and audios. Hold Ctrl to choose several, or drop them all here.</span>
      </span>
      <input
        type="file"
        multiple
        aria-label="Upload proofs"
        accept={Object.values(fileTypes).join(",")}
        disabled={busy}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
        className="sr-only"
      />
    </label>
  );
}

/** A box to choose or drop a file. Once chosen it shows the file and, for video and audio, which part is used. */
export default function FactUpload({ label, media, kind, value, onChange, onMore }: { label: string; /** Set for the item that was checked: only files that suit it are taken. */ media?: Media; kind: ProofKind; value: Upload | null; onChange: (u: Upload | null) => void; /** Takes the other files when several are chosen together. */ onMore?: (files: File[]) => void }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const original = value?.original;
  const picture = original?.kind === "image" ? original.blob : null;
  const thumb = useMemo(() => (picture ? URL.createObjectURL(picture) : ""), [picture]);
  useEffect(() => () => URL.revokeObjectURL(thumb), [thumb]);
  const bad = value && pieceOf(value, kind);

  const choose = async (files: File[]) => {
    const [file, ...more] = files;
    if (!file || opening) return;
    if (more.length && !onMore) return setError("Only one file fits here. If the others are proofs, add them under “Proof and sources”.");
    setOpening(true);
    const r = await openUpload(file, media);
    setOpening(false);
    setError(typeof r === "string" ? r : "");
    if (typeof r !== "string") onChange(r);
    // After this file has its place, so that no other one is put there.
    if (more.length) onMore?.(more);
  };
  return (
    <div className="min-w-0">
      <div className="relative">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void choose([...e.dataTransfer.files]);
          }}
          className={cx("relative flex min-h-16 cursor-pointer items-center gap-3 rounded-md border-2 px-3 py-2.5 focus-within:ring-2 focus-within:ring-teal-600/40 hover:border-teal-700", original ? "border-line bg-white pr-12" : "border-dashed border-teal-700/40 bg-teal-50")}
        >
          {thumb ? <img src={thumb} alt="" className="size-12 shrink-0 rounded object-cover" /> : (
            <span className="grid size-12 shrink-0 place-items-center rounded bg-teal-800 text-white">{original?.kind === "video" ? <Film className="size-5" /> : original ? <AudioLines className="size-5" /> : <UploadIcon className="size-5" />}</span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-teal-900">{opening ? "Opening…" : original ? original.name : label}</span>
            <span className="block text-[13px] text-muted">{original ? "Click to change the file" : "Choose a file or drop it here"}</span>
          </span>
          <input
            type="file"
            aria-label={label}
            accept={(media ? accepts[media] : (Object.keys(fileTypes) as Original["kind"][])).map((k) => fileTypes[k]).join(",")}
            multiple={!!onMore}
            disabled={opening}
            onChange={(e) => {
              void choose([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
            className="sr-only"
          />
        </label>
        {original && <button type="button" aria-label={`Remove ${original.name}`} onClick={() => { setError(""); onChange(null); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-700"><X className="size-5" /></button>}
      </div>
      {value && original && original.kind !== "image" && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          Play from
          {(["from", "to"] as const).map((k) => (
            <span key={k} className="contents">
              {k === "to" && "to"}
              <input value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} aria-label={k === "from" ? "Start" : "End"} className={cx(input, "w-20 text-center")} />
            </span>
          ))}
          of {clock(original.seconds)}
        </div>
      )}
      {(error || typeof bad === "string") && <p role="alert" className="mt-2 text-[13px] font-semibold text-red-700">{error || (bad as string)}</p>}
    </div>
  );
}
