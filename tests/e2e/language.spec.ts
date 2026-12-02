import { expect, test } from '@playwright/test'
import { languageStorageKey } from '../../src/i18n/locale'
import { storageKey } from '../../src/progress'

test.use({ locale: 'ru-RU' })

test('defaults to English and switches the lesson, SQL editor and quiz without losing work', async ({ page, context }) => {
  await page.goto('./#/lesson/relational-tables')
  const html = page.locator('html')
  const language = page.locator('.language-switch select')
  await expect(html).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Databases and relational tables' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'List category names' }).locator('.cm-content')).toBeVisible()
  const sql = 'SELECT name FROM categories;'
  await page.getByRole('region', { name: 'List category names' }).locator('.cm-content').fill(sql)
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).drafts['read-categories'], storageKey)).toBe(sql)

  await page.getByRole('button', { name: 'Quiz 10 questions', exact: true }).click()
  await page.getByRole('radio', { name: 'A product record', exact: true }).check()
  await language.selectOption('uz')
  await expect(html).toHaveAttribute('lang', 'uz')
  await expect(page.getByRole('heading', { name: 'Ma’lumotlar bazalari va relyatsion jadvallar' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'products jadvalidagi bitta satr nimani ifodalaydi?' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Bitta mahsulot yozuvi', exact: true })).toBeChecked()

  await language.selectOption('ru')
  await expect(html).toHaveAttribute('lang', 'ru')
  await expect(page.getByRole('heading', { name: 'Базы данных и реляционные таблицы' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Запись об одном товаре', exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Упражнения по SQL 2', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Вывести названия категорий' }).locator('.cm-content')).toHaveText(sql)
  await expect(page.getByRole('textbox', { name: 'Редактор SQL: Вывести названия категорий' })).toBeVisible()
  await page.reload()
  await expect(html).toHaveAttribute('lang', 'ru')
  await expect(language).toHaveValue('ru')

  const other = await context.newPage()
  await other.goto('./#/map?view=list')
  await expect(other.getByRole('heading', { name: 'Карта курса' })).toBeVisible()
  const search = other.getByRole('searchbox', { name: 'Поиск по курсу' })
  await search.fill('Транзакции')
  await expect(other.getByRole('button', { name: 'Транзакции и ACID Закрыт' })).toBeVisible()
  await language.selectOption('en')
  await expect(other.locator('html')).toHaveAttribute('lang', 'en')
  await expect(other.getByRole('heading', { name: 'Learning map' })).toBeVisible()
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), languageStorageKey)).toBe('en')
  await expect(page.getByRole('region', { name: 'List category names' }).locator('.cm-content')).toHaveText(sql)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
})
