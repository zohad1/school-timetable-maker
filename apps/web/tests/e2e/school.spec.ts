import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const LIST = [
  'Class\tSubject\tTeacher\tPeriods a week\tDoubles\tRoom',
  '7A\tMathematics\tAmna\t6',
  '7B\tMathematics\tAmna\t6',
  '7A\tScience\tOmar\t5\t1\tLaboratory',
  '7B\tScience\tOmar\t5\t1\tLaboratory',
  '7A\tEnglish\tRosa\t5',
  '7B\tEnglish\tDanish\t5',
  '7A + 7B\tSports\tTomas\t2',
].join('\n');

const noMistakes = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
};
const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
/** The cards on the board, without the head of the page. */
const cards = (page: Page) => page.locator('table button[aria-pressed]');

async function ownSchool(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with your school' }).click();
  await page.getByLabel('Who teaches what').fill(LIST);
  await page.getByRole('button', { name: 'Use this list' }).click();
  await expect(page.getByRole('status')).toContainText('7 lines, 2 classes, 5 teachers');
}

test('a pasted list becomes a timetable without a clash', async ({ page }) => {
  await page.goto('/');
  await noMistakes(page);
  await ownSchool(page);
  await page.getByRole('combobox', { name: 'Teacher' }).selectOption('Omar');
  await page.getByRole('button', { name: 'Monday', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Away on Monday/ })).toHaveCount(8);
  await noMistakes(page);

  await page.getByRole('link', { name: 'Go to the board' }).click();
  await page.getByRole('button', { name: 'Make the timetable' }).click();
  await expect(page.getByRole('button', { name: 'Make it again' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await noMistakes(page);

  // 6 + 5 + 5 + 2 periods, and a double lesson is on the board twice.
  await page.getByRole('button', { name: '7A', exact: true }).click();
  await expect(cards(page)).toHaveCount(18);
  await noMistakes(page);

  // Omar is not there on Monday.
  await page.getByLabel('Show').selectOption('Omar');
  await expect(cards(page)).toHaveCount(10);
  await expect(page.getByText('Not in school')).toHaveCount(8);

  // It is still there after the browser was closed.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Make it again' })).toBeVisible();
});

test('mistakes in the list are named, and the rest is used', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with your school' }).click();
  await page
    .getByLabel('Who teaches what')
    .fill('7A\tMath\tAmna\t6\n7A\tArt\t\t2\n7A\tPE\tOmar\tx');
  await page.getByRole('button', { name: 'Use this list' }).click();
  await expect(page.getByRole('alert')).toContainText('Line 2: "Teacher" is empty.');
  await expect(page.getByRole('alert')).toContainText('Line 3: "x" is not a number of periods');
  await expect(page.getByRole('status')).toContainText('1 lines, 1 classes, 1 teachers');
});

test('a week that is too full is noticed before the search', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start with your school' }).click();
  await page.getByLabel('Who teaches what').fill('7A\tMath\tAmna\t30\n7A\tArt\tOmar\t20');
  await page.getByRole('button', { name: 'Use this list' }).click();
  await page.getByRole('link', { name: 'Go to the board' }).click();
  await expect(page.getByRole('alert')).toContainText(
    '7A has 50 periods of lessons, but the week has only 40.',
  );
});

test('a card moves by hand, and the change can be taken back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look at an example' }).click();
  await page.getByRole('button', { name: '6A', exact: true }).click();
  const before = await cards(page).allTextContents();

  // In a full week something has to make room. Not every card can move, but most can.
  const places = page.getByRole('button', { name: /^(Put here|Swap with)/ });
  for (let i = 0; i < before.length && !(await places.count()); i++) {
    await cards(page).nth(i).click();
  }
  await noMistakes(page);
  await places.first().click();
  await expect(page.getByRole('status')).toContainText('these changed as well');
  await expect(page.getByText('Pinned')).not.toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await cards(page).allTextContents()).not.toEqual(before);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => cards(page).allTextContents()).toEqual(before);
});

test('when a teacher is ill, others are named who are free', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look at an example' }).click();
  await expect(page.getByLabel('Show')).toBeVisible();
  await tab(page, 'Somebody is ill');
  await page.getByRole('combobox', { name: 'Teacher' }).selectOption('Amna Tariq');
  await page.getByRole('combobox', { name: 'Day' }).selectOption('Tuesday');
  const message = page.locator('pre');
  await expect(message).toContainText('Tuesday: Amna Tariq is not here.');
  await expect(page.getByRole('radio', { checked: true })).not.toHaveCount(0);
  await noMistakes(page);

  const other = page.locator('li').first().getByRole('radio').nth(1);
  const name = await page.locator('li').first().locator('label strong').nth(1).textContent();
  await other.check();
  await expect(message).toContainText(`${name}`);
});

test('there is a page to print for each class and teacher', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Look at an example' }).click();
  await expect(page.getByLabel('Show')).toBeVisible();
  await tab(page, 'Print');
  await expect(page.getByRole('article')).toHaveCount(12);
  await noMistakes(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation')).toBeHidden();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(12);
});

test('a school moves to another computer as a file', async ({ page, browser }) => {
  await ownSchool(page);
  await page.getByLabel('Name of the school').fill('Hill School');
  await page.getByLabel('Name of the school').press('Enter');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save as a file' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('Hill School.json');
  const buffer = await readFile(await file.path());

  const other = await (await browser.newContext()).newPage();
  await other.goto(page.url().replace(/#.*/, ''));
  const input = other.getByLabel('Open a saved file');
  await input.setInputFiles({
    name: 'a.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await expect(other.getByRole('alert')).toContainText('not made here');
  await input.setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer });
  await expect(other.getByLabel('Name of the school')).toHaveValue('Hill School');
  await other.close();
});

test('a school can be deleted', async ({ page }) => {
  await ownSchool(page);
  const address = page.url();
  await page.getByRole('button', { name: 'Delete this school' }).click();
  await page.getByRole('button', { name: 'Yes, delete it for good' }).click();
  await expect(page.getByRole('button', { name: 'Start with your school' })).toBeVisible();
  await expect(page.getByText('Your schools')).toHaveCount(0);
  await page.goto(address);
  await expect(page.getByText('This school is not on this device.')).toBeVisible();
});
