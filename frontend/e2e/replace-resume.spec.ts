import { expect, type Page } from '@playwright/test';
import { card, signIn, test } from './helpers';

// To read what "Copy current JSON" put on the clipboard.
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const NEW_RESUME = {
  name: 'Dana Whitfield',
  title: 'Design Systems Engineer',
  location: 'Toronto, ON',
  phone: '+1 416 555 0100',
  email: 'dana@example.com',
  links: ['dana.example.com'],
  summary: 'Builds design systems people enjoy using.',
  skills: [{ label: 'Design systems', items: ['React', 'Storybook'] }],
  experience: [{ title: 'Frontend Developer', company: 'Tidewater Apps', start: '2022-08', end: 'Present', bullets: ['Built the component library.'] }],
  education: [{ school: 'Dalhousie University', degree: 'Bachelor of Computer Science', date: '2019-05' }],
};
const SEEDED_SUMMARY = /^Frontend developer with five years/;

const summary = (page: Page) => page.getByLabel('Professional summary');
const pasteBox = (page: Page) => page.getByLabel('New resume JSON');
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save changes' });
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true });
const notice = (page: Page) => page.getByRole('status').filter({ hasText: 'New version loaded' });

async function openBase(page: Page) {
  await page.goto('/resumes');
  await page.getByRole('link', { name: /Frontend v3/ }).first().click();
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);
}

async function load(page: Page, json: unknown) {
  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await pasteBox(page).fill(typeof json === 'string' ? json : JSON.stringify(json, null, 2));
  await page.getByRole('button', { name: 'Load into editor' }).click();
}

/** Reloads, leaving any unsaved changes behind. */
async function reload(page: Page) {
  page.once('dialog', (dialog) => dialog.accept());
  await page.reload();
}

/** Holds the server's answer to a paste until you call the function it returns. */
async function holdPasteCheck(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/graphql', async (route) => {
    if (route.request().postDataJSON()?.operationName === 'CheckResumePaste') await held;
    await route.continue();
  });
  return release;
}

test.beforeEach(async ({ page }) => {
  await signIn(page, 'replace-resume');
});

test('loads new JSON as unsaved changes, and saving keeps it and nothing else changes', async ({ page }) => {
  await openBase(page);
  const preview = page.locator('aside [data-pdf-page="1"] canvas');
  await expect(preview).toBeVisible({ timeout: 30_000 });
  const oldPdf = await page.getByRole('link', { name: 'Download PDF' }).getAttribute('href');
  await page.getByLabel('Page size').selectOption('A4');
  await page.locator('aside').getByRole('button', { name: /^Design/ }).click();
  await page.locator('aside').getByRole('radio', { name: /Modern/ }).click();
  await saveButton(page).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await expect(page.getByText(/^This replaces everything in your resume, so paste the whole thing\./)).toBeVisible();
  await expect(page.getByText(/You have unsaved edits/)).toHaveCount(0);
  await expect(pasteBox(page)).toHaveValue('');
  await pasteBox(page).fill(JSON.stringify(NEW_RESUME));
  await page.getByRole('button', { name: 'Load into editor' }).click();

  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await expect(page.locator('#resume-headline')).toHaveValue(NEW_RESUME.title);
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
  await expect(notice(page)).not.toContainText('This version has no');
  await expect(page.getByText('Preview shows your unsaved changes.')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('link', { name: 'Download PDF' })).not.toHaveAttribute('href', oldPdf!);

  // Not saved yet: reloading brings the old one back.
  await reload(page);
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);

  await load(page, NEW_RESUME);
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await saveButton(page).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(undo(page)).toHaveCount(0);

  await page.reload();
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await expect(page.locator('#resume-email')).toHaveValue(NEW_RESUME.email);
  await expect(page.locator('#resume-title')).toHaveValue('Frontend v3');
  await expect(page.getByLabel('Page size')).toHaveValue('A4');
  await expect(page.getByLabel('Job application')).toHaveValue('');
  await expect(page.locator('aside').getByRole('radio', { name: /Modern/ })).toBeChecked();
});

test('works on a tailored resume, and keeps its application', async ({ page }) => {
  await card(page, 'Brightline').getByRole('link').first().click();
  await page.getByRole('button', { name: 'Copy it as it is' }).click();
  await expect(page).toHaveURL(/\/resumes\/\d+$/);
  const application = await page.getByLabel('Job application').inputValue();
  expect(application).not.toBe('');

  await load(page, NEW_RESUME);
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await saveButton(page).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  await page.reload();
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await expect(page.getByLabel('Job application')).toHaveValue(application);
  await expect(page.locator('#resume-title')).toHaveValue('Frontend v3 – Brightline');
});

test('names missing sections and kept contact details, and Undo brings back unsaved edits', async ({ page }) => {
  await openBase(page);
  await summary(page).fill('An edit I have not saved.');
  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await expect(page.getByText("You have unsaved edits. They'll be replaced too.")).toBeVisible();

  // Copying takes what's in the editor, unsaved edit included.
  await page.getByRole('button', { name: 'Copy current JSON' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(copied).toMatchObject({ name: 'Dana Whitfield', summary: 'An edit I have not saved.' });

  await pasteBox(page).fill('{ "name": "Dana Whitfield", "summary": "First try.", "phone": "" }');
  await page.getByRole('button', { name: 'Load into editor' }).click();
  await expect(notice(page)).toContainText('This version has no Headline, Skills, Work experience, or Education. Your current one does.');
  await expect(notice(page)).toContainText('we kept what you had saved: location, phone number, email, and links.');
  await expect(page.locator('#resume-email')).toHaveValue('dana.whitfield@example.com');

  // A second paste is still compared with, and undone to, what was there before the first.
  await load(page, { ...NEW_RESUME, education: [] });
  await expect(notice(page)).toContainText('This version has no Education. Your current one does.');
  await undo(page).click();
  await expect(summary(page)).toHaveValue('An edit I have not saved.');
  await expect(page.getByLabel('School', { exact: true })).toHaveValue('Dalhousie University');
  await expect(page.getByText('Your earlier version is back.')).toBeVisible();
  await expect(undo(page)).toHaveCount(0);

  // Editing the content after loading puts Undo away. Renaming the resume doesn't.
  await load(page, NEW_RESUME);
  await page.locator('#resume-title').fill('Renamed');
  await expect(undo(page)).toBeVisible();
  await summary(page).fill('Edited after loading.');
  await expect(undo(page)).toHaveCount(0);
});

test('broken JSON says what to fix and changes nothing', async ({ page }) => {
  await openBase(page);
  await summary(page).fill('An edit I have not saved.');
  const broken = '{\n  "name": "Dana"\n  "summary": "Missing a comma"\n}';
  await load(page, broken);

  await expect(page.getByRole('alert')).toContainText('Line 2: missing a comma');
  await expect(pasteBox(page)).toHaveValue(broken);
  await expect(summary(page)).toHaveValue('An edit I have not saved.');
  await expect(undo(page)).toHaveCount(0);

  await reload(page);
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);
});

test('works by keyboard', async ({ page }) => {
  await openBase(page);
  const open = page.getByRole('button', { name: 'Replace with JSON' });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(pasteBox(page)).toBeFocused();

  // Cancel goes back to the button that opened the box.
  await page.keyboard.type('{}');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Load into editor' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(open).toBeFocused();
  await expect(pasteBox(page)).toHaveCount(0);

  await page.keyboard.press('Enter');
  await expect(pasteBox(page)).toBeFocused();
  await page.keyboard.insertText(JSON.stringify(NEW_RESUME));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await expect(undo(page)).toBeFocused();
  // Loading didn't press the editor's own Save.
  await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);
  await expect(page.getByText('Your earlier version is back.')).toBeVisible();
});

test('on a phone, the missing-section message and Undo show on the Preview tab too', async ({ page }) => {
  await openBase(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page, { ...NEW_RESUME, education: [] });
  await page.getByRole('tab', { name: 'Preview' }).click();
  await expect(notice(page)).toContainText('This version has no Education. Your current one does.');
  await undo(page).click();
  await page.getByRole('tab', { name: 'Edit' }).click();
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);
});

test('when the browser blocks copying, it shows the JSON to copy by hand', async ({ page }) => {
  await openBase(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Blocked'));
  });
  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await page.getByRole('button', { name: 'Copy current JSON' }).click();

  await expect(page.getByText("Your browser didn't allow copying. Select the JSON and copy it yourself:")).toBeVisible();
  await expect(page.getByLabel('Current JSON', { exact: true })).toHaveValue(/"name": "Dana Whitfield"/);
  await expect(page.getByRole('button', { name: 'Copied' })).toHaveCount(0);
});

test('on a phone, the paste box keeps its text and errors while you look at the Preview tab', async ({ page }) => {
  await openBase(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const broken = '{\n  "name": "Dana"\n  "summary": "Missing a comma"\n}';
  await load(page, broken);
  await expect(page.getByRole('alert')).toContainText('Line 2: missing a comma');

  await page.getByRole('tab', { name: 'Preview' }).click();
  await expect(pasteBox(page)).toHaveCount(0);
  await page.getByRole('tab', { name: 'Edit' }).click();
  await expect(pasteBox(page)).toHaveValue(broken);
  await expect(page.getByRole('alert')).toContainText('Line 2: missing a comma');

  // Cancel does empty it.
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await expect(pasteBox(page)).toHaveValue('');
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('Cancel while a paste is being checked leaves the editor alone', async ({ page }) => {
  await openBase(page);
  const release = await holdPasteCheck(page);
  await load(page, NEW_RESUME);
  await expect(page.getByRole('button', { name: 'Loading…' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  // Open again, so the button shows when the late answer has come in.
  await page.getByRole('button', { name: 'Replace with JSON' }).click();
  await expect(page.getByRole('button', { name: 'Loading…' })).toBeVisible();

  release();
  await expect(page.getByRole('button', { name: 'Load into editor' })).toBeVisible();
  await expect(pasteBox(page)).toHaveValue('');
  await expect(summary(page)).toHaveValue(SEEDED_SUMMARY);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

test('Undo brings back what you typed while a paste was being checked', async ({ page }) => {
  await openBase(page);
  const release = await holdPasteCheck(page);
  await load(page, NEW_RESUME);
  await expect(page.getByRole('button', { name: 'Loading…' })).toBeVisible();
  await summary(page).fill('Typed while waiting.');
  // Saving waits for the paste, so the two can't cross.
  await expect(saveButton(page)).toBeDisabled();

  release();
  await expect(summary(page)).toHaveValue(NEW_RESUME.summary);
  await undo(page).click();
  await expect(summary(page)).toHaveValue('Typed while waiting.');
});
