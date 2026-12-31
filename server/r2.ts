import { createHash, createHmac } from "node:crypto";

/*
 * The video store of the party school: Cloudflare R2, which speaks the S3 protocol.
 * A film goes straight from the browser to the store and back, through links that are signed here and soon stop working.
 * Settings: R2_ACCOUNT_ID (or R2_ENDPOINT), R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
 */

const env = () => {
  const { R2_ACCOUNT_ID: account, R2_ENDPOINT, R2_BUCKET: bucket, R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret } = process.env;
  const endpoint = (R2_ENDPOINT || (account && `https://${account}.r2.cloudflarestorage.com`) || "").replace(/\/$/, "");
  return endpoint && bucket && id && secret ? { endpoint, bucket, id, secret } : null;
};

/** Whether the video store is set up. */
export const videosOn = () => !!env();

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (k: string | Buffer, s: string) => createHmac("sha256", k).update(s).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** A link that allows one kind of request on one file, for `seconds` (AWS Signature Version 4, in the address). */
export function signed(method: "GET" | "PUT" | "HEAD" | "DELETE", key: string, seconds: number): string {
  const e = env();
  if (!e) throw new Error("The video store is not set up");
  const url = new URL(`${e.endpoint}/${enc(e.bucket)}/${key.split("/").map(enc).join("/")}`);
  const time = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  const scope = `${time.slice(0, 8)}/auto/s3/aws4_request`;
  const query = Object.entries({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${e.id}/${scope}`, "X-Amz-Date": time, "X-Amz-Expires": String(seconds), "X-Amz-SignedHeaders": "host",
  }).map(([k, v]) => `${k}=${enc(v)}`).join("&");
  const request = [method, url.pathname, query, `host:${url.host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sign = ["auto", "s3", "aws4_request"].reduce<Buffer>((k, part) => hmac(k, part), hmac(`AWS4${e.secret}`, time.slice(0, 8)));
  const signature = createHmac("sha256", sign).update(["AWS4-HMAC-SHA256", time, scope, sha(request)].join("\n")).digest("hex");
  return `${url.origin}${url.pathname}?${query}&X-Amz-Signature=${signature}`;
}

/** The size of a file in the store, or null when it is not there. */
export async function sizeOf(key: string): Promise<number | null> {
  const r = await fetch(signed("HEAD", key, 60), { method: "HEAD", signal: AbortSignal.timeout(8000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`video store: ${r.status}`);
  return Number(r.headers.get("content-length")) || 0;
}

/** Deletes a file. A failure only leaves an unused file behind. */
export async function removeFile(key: string) {
  try {
    const r = await fetch(signed("DELETE", key, 60), { method: "DELETE", signal: AbortSignal.timeout(8000) });
    if (!r.ok && r.status !== 404) throw new Error(String(r.status));
  } catch (e) {
    console.error("video store: could not delete", key, e);
  }
}
