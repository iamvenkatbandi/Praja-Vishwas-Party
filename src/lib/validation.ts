import { z } from "zod";
import { isValidDistrict, stateCodes, type StateCode } from "./places";

export const mobileSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, ""))
  .refine((s) => /^[6-9]\d{9}$/.test(s), "mobile");

export const epicSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase().replace(/\s/g, ""))
  .refine((s) => s === "" || /^[A-Z]{3}\d{7}$/.test(s) || /^[A-Z]{2}\/\d{2}\/\d{3}\/\d{6}$/.test(s), "epic");

export function ageOn(dob: string, at = new Date()) {
  const d = new Date(dob + "T00:00:00Z");
  let age = at.getUTCFullYear() - d.getUTCFullYear();
  const m = at.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

const text = (max: number) => z.string().trim().max(max);
const needed = (max: number) => z.string({ message: "required" }).trim().min(1, "required").max(max);

export const placeSchema = z
  .object({ state: z.string(), district: z.string() })
  .superRefine((v, ctx) => {
    if (!stateCodes.includes(v.state as StateCode)) ctx.addIssue({ code: "custom", path: ["state"], message: "state" });
    else if (v.state !== "OTHER" && !isValidDistrict(v.state as StateCode, v.district))
      ctx.addIssue({ code: "custom", path: ["district"], message: "district" });
  });

/** Every box on the Join and Volunteer forms must be filled, except the referral code and the updates consent (Founder, 2026-12-24). */
export const memberSchema = z
  .object({
    name: text(120).refine((s) => s.length >= 2, "name"),
    mobile: mobileSchema,
    token: z.string().max(100).optional(),
    email: z.string().trim().max(160, "email").refine((s) => z.email().safeParse(s).success, "email"),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "age").refine((d) => ageOn(d) >= 18 && ageOn(d) < 120, "age"),
    gender: z.enum(["female", "male", "other", "na"], { message: "required" }),
    state: z.string().min(1, "state"),
    district: z.string(),
    constituency: needed(120),
    village: needed(120),
    epic: epicSchema.refine((s) => s !== "", "epic"),
    language: z.enum(["te", "en", "hi"]).default("te"),
    occupation: text(120).optional(),
    skills: z.array(z.string().max(30)).max(12).optional(),
    hours: z.string().max(20).optional(),
    ref: text(12).optional(),
    consentMember: z.literal("on", { message: "consent" }),
    consentUpdates: z.string().optional(),
    kind: z.enum(["member", "volunteer"]),
    website: z.string().max(0).optional(), // honeypot
  })
  .refine((v) => v.kind !== "volunteer" || v.hours, { path: ["hours"], message: "required" })
  .refine((v) => v.kind !== "volunteer" || v.occupation, { path: ["occupation"], message: "required" })
  .refine((v) => v.kind !== "volunteer" || v.skills?.length, { path: ["skills"], message: "required" })
  .refine((v) => v.district.trim(), { path: ["district"], message: "district" })
  .and(placeSchema);

export const messageSchema = z.object({
  name: text(120).refine((s) => s.length >= 2, "name"),
  mobile: z
    .string()
    .trim()
    .default("")
    .refine((s) => s === "" || mobileSchema.safeParse(s).success, "mobile")
    .transform((s) => (s === "" ? "" : mobileSchema.parse(s))),
  email: z.string().trim().max(160, "email").default("").refine((s) => s === "" || z.email().safeParse(s).success, "email"),
  topic: z.enum(["general", "media", "idea", "problem", "factcheck", "data"]),
  body: text(4000).refine((s) => s.length >= 5, "message"),
  website: z.string().max(0).optional(),
}).refine((v) => v.mobile || v.email, { path: ["mobile"], message: "contactWay" }); // Without either, nobody could reply.

export const grievanceCategories = ["water", "roads", "power", "pension", "ration", "health", "education", "land", "jobs", "police", "corruption", "other"] as const;

export const grievanceSchema = z
  .object({
    name: text(120).refine((s) => s.length >= 2, "name"),
    mobile: mobileSchema,
    token: z.string().max(100).optional(),
    state: z.string().min(1, "state"),
    district: z.string(),
    mandal: text(120).optional(),
    village: text(120).optional(),
    category: z.enum(grievanceCategories, { message: "category" }),
    description: text(4000).refine((s) => s.length >= 30, "grievance"),
    language: z.enum(["te", "en", "hi"]).default("te"),
    consentMember: z.literal("on", { message: "consent" }),
    website: z.string().max(0).optional(),
  })
  .and(placeSchema);
