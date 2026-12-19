import en from "@/content/en";

/** Core team roles that can ever take applications (the founder's own role never does). */
export const applicableRoles = en.roles.filter((r) => !("held" in r && r.held)).map((r) => r.slug);

/** Keeps only real, applicable role slugs from the saved list. */
export function openRoleSlugs(saved?: string[]) {
  return (saved || []).filter((x) => applicableRoles.includes(x));
}
