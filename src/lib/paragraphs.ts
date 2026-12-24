/** Splits the text of a news post at blank lines. Used by the website and by the editor's preview. */
export const paragraphs = (text: string) => text.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
