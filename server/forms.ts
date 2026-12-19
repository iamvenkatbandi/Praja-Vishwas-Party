/*
 * The built-in Founding member and core team role forms are retired: the team now builds its own
 * application forms in the control room (see actions/appforms.ts). These stay closed for good, and
 * their old on/off settings are ignored.
 */
export function openRoleSlugs(_saved?: string[]): string[] {
  return [];
}
export const foundingFormOpen = (_saved?: boolean) => false;
