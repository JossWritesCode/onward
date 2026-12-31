import type { ResumeContent } from './types';

// What to tell someone after they load pasted JSON over a resume.

const CONTACT_FIELD_NAMES: Record<string, string> = {
  name: 'name',
  location: 'location',
  phone: 'phone number',
  email: 'email',
  links: 'links',
};

/** "a", "a and b", "a, b, and c". */
export function listWords(words: readonly string[], joiner: 'and' | 'or' = 'and') {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')}${words.length > 2 ? ',' : ''} ${joiner} ${words[words.length - 1]}`;
}

/** The server's contact field names in plain words, like "phone number and email". */
export const contactFieldList = (fields: readonly string[]) =>
  listWords(fields.map((field) => CONTACT_FIELD_NAMES[field] ?? field));

/** True if there's any text in here, however deep. A blank job someone just added has none. */
function hasText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim() !== '';
  if (typeof value === 'object' && value !== null) return Object.values(value).some(hasText);
  return false;
}

/** The names of the sections with something in them, by a key to compare them with. The headline counts too. */
function filledSections(content: ResumeContent) {
  const names = new Map<string, string>();
  if (hasText(content.title)) names.set('headline', 'Headline');
  if (hasText(content.summary)) names.set('summary', 'Summary');
  if (hasText(content.skills)) names.set('skills', 'Skills');
  if (hasText(content.experience)) names.set('experience', 'Work experience');
  if (hasText(content.education)) names.set('education', 'Education');
  for (const section of content.sections) {
    if (!hasText(section.items)) continue;
    const heading = section.heading.trim();
    // The prefix keeps an extra section someone called "Skills" apart from the real one.
    const key = `extra:${heading.toLowerCase()}`;
    if (!names.has(key)) names.set(key, heading || 'untitled section');
  }
  return names;
}

/** Sections that have content in `before` and none in `after`, in the order the editor shows them. */
export function missingSections(before: ResumeContent, after: ResumeContent): string[] {
  const kept = filledSections(after);
  return [...filledSections(before)].filter(([key]) => !kept.has(key)).map(([, name]) => name);
}

/** "This version has no Education or Projects. Your current one does." or null if nothing went missing. */
export function missingSectionsMessage(missing: readonly string[]) {
  return missing.length > 0 ? `This version has no ${listWords(missing, 'or')}. Your current one does.` : null;
}

/** Which contact details the paste left blank, or null if it had them all. */
export function keptContactMessage(fields: readonly string[]) {
  return fields.length > 0 ? `Left blank, so we kept what you had saved: ${contactFieldList(fields)}.` : null;
}
