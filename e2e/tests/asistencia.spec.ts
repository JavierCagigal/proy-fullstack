import { expect, test, type Page } from '@playwright/test'
import { entrar } from './helpers'

const salir = async (page: Page) => {
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
}

test('pasar lista: Luis pone falta a Alba en Bases de Datos y ella la ve en su asistencia', async ({ page }) => {
  await entrar(page, 'luis@dawhub.dev')
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Horario', exact: true }).click()
  await page.getByRole('link', { name: 'Pasar lista de Bases de Datos del lunes a las 12:40' }).click()
  await expect(page.getByRole('heading', { name: 'Pasar lista' })).toBeVisible()
  const alba = page.getByRole('radiogroup', { name: 'Asistencia de Alba' })
  await alba.getByRole('radio', { name: 'Falta' }).click()
  await expect(page.getByRole('status')).toHaveText('Guardado')
  await expect(alba.getByRole('radio', { name: 'Falta' })).toHaveAttribute('aria-checked', 'true')
  const url = page.url()
  await salir(page)

  await entrar(page, 'alba@dawhub.dev')
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Horario', exact: true }).click()
  const asistencia = page.getByRole('region', { name: 'Tu asistencia' })
  await expect(asistencia.getByText('Bases de Datos')).toBeVisible()
  await expect(asistencia.getByText(/^1 falta$/)).toBeVisible()
  await salir(page)

  // Limpieza: vuelve a estar presente
  await entrar(page, 'luis@dawhub.dev')
  await page.goto(url.replace(/^https?:\/\/[^/]+/, ''))
  await page.getByRole('radiogroup', { name: 'Asistencia de Alba' }).getByRole('radio', { name: 'Presente' }).click()
  await expect(page.getByRole('status')).toHaveText('Guardado')
})
