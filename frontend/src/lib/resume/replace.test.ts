import { describe, expect, it } from 'vitest';
import { keptContactMessage, listWords, missingSections, missingSectionsMessage } from './replace';
import { EMPTY_JOB, EMPTY_SECTION, toResumeContent } from './types';

const projects = { heading: 'Projects', items: [{ title: 'Trail map', subtitle: '', date: '', bullets: [] }] };
const full = toResumeContent({
  name: 'Dana',
  title: 'Frontend Developer',
  summary: 'Builds things.',
  skills: [{ label: 'Languages', items: ['Ruby'] }],
  experience: [{ title: 'Developer' }],
  education: [{ school: 'Dalhousie' }],
  sections: [projects],
});

describe('missingSections', () => {
  it('finds nothing when every section is still there', () => {
    expect(missingSections(full, { ...full, summary: 'Reworded.' })).toEqual([]);
  });

  it('names the headline and every section that would disappear, in order', () => {
    expect(missingSections(full, toResumeContent({ name: 'Dana' }))).toEqual([
      'Headline',
      'Summary',
      'Skills',
      'Work experience',
      'Education',
      'Projects',
    ]);
  });

  it('ignores sections that were blank to begin with', () => {
    const blank = toResumeContent({ experience: [EMPTY_JOB], sections: [EMPTY_SECTION, { heading: 'Awards', items: [] }] });
    expect(missingSections(blank, toResumeContent({}))).toEqual([]);
  });

  it('matches extra sections by heading, whatever the capitals', () => {
    expect(missingSections(full, { ...full, sections: [{ ...projects, heading: ' PROJECTS ' }] })).toEqual([]);
    expect(missingSections(full, { ...full, sections: [{ ...projects, heading: 'Awards' }] })).toEqual(['Projects']);
  });

  it('counts a heading with nothing under it as missing', () => {
    expect(missingSections(full, { ...full, sections: [{ heading: 'Projects', items: [] }] })).toEqual(['Projects']);
  });

  it("doesn't mix up an extra section with a built-in one of the same name", () => {
    const before = { ...full, sections: [{ ...projects, heading: 'Skills' }] };
    expect(missingSections(before, { ...before, sections: [] })).toEqual(['Skills']);
  });
});

describe('messages', () => {
  it('lists words', () => {
    expect(listWords(['a'])).toBe('a');
    expect(listWords(['a', 'b'])).toBe('a and b');
    expect(listWords(['a', 'b', 'c'], 'or')).toBe('a, b, or c');
  });

  it('says what went missing, and which contact details were kept', () => {
    expect(missingSectionsMessage(['Education', 'Projects'])).toBe(
      'This version has no Education or Projects. Your current one does.',
    );
    expect(missingSectionsMessage([])).toBeNull();
    expect(keptContactMessage(['phone', 'email'])).toBe('Left blank, so we kept what you had saved: phone number and email.');
    expect(keptContactMessage([])).toBeNull();
  });
});
