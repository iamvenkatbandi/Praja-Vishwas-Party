import { del, head, issueSignedToken, presignUrl, BlobNotFoundError } from "@vercel/blob";

/*
 * The video store of the party school: a private Vercel Blob store, connected to this project in Vercel (Storage).
 * A film goes straight from the browser to the store and back, through links that are signed here and soon stop working.
 * Connecting the store gives BLOB_STORE_ID (and maybe BLOB_READ_WRITE_TOKEN); nobody has to paste a key.
 */

/** The free plan holds 1 GB. Passing it closes the store for 30 days, so the website stops a little before. */
export const STORE_BYTES = 950 * 1024 * 1024;
export const MAX_VIDEO = 100 * 1024 * 1024;

/** Whether the video store is set up. */
export const videosOn = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

/** A link that allows one kind of request on one film, for `seconds`. */
async function link(operation: "get" | "put", pathname: string, seconds: number): Promise<string> {
  const validUntil = Date.now() + seconds * 1000;
  const upload = operation === "put" ? { allowedContentTypes: ["video/mp4"], maximumSizeInBytes: MAX_VIDEO } : {};
  const token = await issueSignedToken({ pathname, operations: [operation], validUntil, ...upload });
  const { presignedUrl } = await presignUrl(token, { operation, pathname, access: "private", validUntil, ...upload, ...(operation === "put" && { addRandomSuffix: false, allowOverwrite: false }) } as Parameters<typeof presignUrl>[1]);
  return presignedUrl;
}
export const watchLink = (key: string, seconds: number) => link("get", key, seconds);
export const sendLink = (key: string, seconds: number) => link("put", key, seconds);

/** The size of a film in the store, or null when it is not there. */
export async function sizeOf(key: string): Promise<number | null> {
  try {
    return (await head(key, { abortSignal: AbortSignal.timeout(8000) })).size;
  } catch (e) {
    if (e instanceof BlobNotFoundError) return null;
    throw e;
  }
}

/** Deletes a film. A failure only leaves an unused file behind. */
export async function removeFile(key: string) {
  try {
    await del(key, { abortSignal: AbortSignal.timeout(8000) });
  } catch (e) {
    console.error("video store: could not delete", key, e);
  }
}
