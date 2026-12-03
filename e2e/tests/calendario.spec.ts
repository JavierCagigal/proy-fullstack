import { expect, test } from '@playwright/test'
import { entrar } from './helpers'

test('calendario: el enlace de suscripción (iCal) trae los exámenes y el horario; al cambiarlo, el viejo deja de valer', async ({ page }) => {
  await entrar(page, 'lucia@dawhub.dev')
  await page.goto('/calendario')
  await page.getByRole('button', { name: 'Añadir a tu calendario' }).click()
  const enlace = page.getByLabel('Enlace de tu calendario')
  await expect(enlace).toHaveValue(/\/api\/calendario\/[0-9a-f-]{36}\.ics$/)
  const url = await enlace.inputValue()

  const ics = await page.request.get(url) // como lo pediría Google Calendar
  expect(ics.headers()['content-type']).toContain('text/calendar')
  const texto = await ics.text()
  expect(texto).toContain('BEGIN:VCALENDAR')
  expect(texto).toContain('Examen T2 · TypeScript y el DOM')
  expect(texto).toContain('RRULE:FREQ=WEEKLY') // el horario de clase, cada semana

  await page.getByRole('button', { name: 'Cambiar enlace' }).click()
  await page.getByRole('button', { name: /¿Seguro\?/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Enlace nuevo' })).toBeVisible()
  expect(await enlace.inputValue()).not.toBe(url)
  expect((await page.request.get(url)).status()).toBe(404)
})
