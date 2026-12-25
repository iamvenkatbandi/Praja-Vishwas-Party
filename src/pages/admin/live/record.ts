import { download, fileSafe } from "../docs/canvas";

/* Records the live picture and sound to a video file on this computer. */

type Picker = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{ createWritable(): Promise<{ write(b: Blob): Promise<void>; close(): Promise<void> }> }>;
export interface Recording { stop(): Promise<void>; /** Settles when the recording has ended, whether by stop() or by a fault. */ done: Promise<void> }

const kinds = ["video/mp4;codecs=avc1.4D401F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/webm;codecs=vp8,opus", "video/webm"];

/** Returns null when the person closes the "Save as" box. Chrome and Edge write to the file as they go; others keep it in memory. */
export async function startRecording(output: () => MediaStream): Promise<Recording | null> {
  const type = kinds.find((k) => MediaRecorder.isTypeSupported(k));
  if (!type) throw new Error("no recorder");
  const [mime, ext] = type.startsWith("video/mp4") ? ["video/mp4", "mp4"] : ["video/webm", "webm"];
  const now = new Date();
  const stamp = `${now.toLocaleDateString("en-CA")} ${now.toTimeString().slice(0, 5)}`;
  const name = `${fileSafe(`Live ${stamp}`)}.${ext}`;
  const pick = (window as { showSaveFilePicker?: Picker }).showSaveFilePicker;
  let file: Awaited<ReturnType<Awaited<ReturnType<Picker>>["createWritable"]>> | null = null;
  if (pick)
    try {
      file = await (await pick.call(window, { suggestedName: name, types: [{ description: "Video", accept: { [mime]: [`.${ext}`] } }] })).createWritable();
    } catch (e) {
      if ((e as Error).name === "AbortError") return null;
      throw e;
    }
  const stream = output();
  const parts: Blob[] = [];
  let writing = Promise.resolve();
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 160_000 });
  const done = new Promise<void>((resolve, reject) => {
    const end = async () => {
      stream.getTracks().forEach((t) => t.stop());
      await writing;
      if (file) await file.close();
      else download(new Blob(parts, { type: mime }), name);
    };
    rec.ondataavailable = (e) => {
      if (!e.data.size) return;
      if (!file) return void parts.push(e.data);
      writing = writing.then(() => file.write(e.data));
      // For example when the disk is full: stop, so that nobody thinks it is still recording.
      writing.catch(() => rec.state !== "inactive" && rec.stop());
    };
    rec.onstop = () => end().then(resolve, reject);
  });
  rec.start(1000);
  return {
    done,
    stop: () => {
      if (rec.state !== "inactive") rec.stop();
      return done;
    },
  };
}
