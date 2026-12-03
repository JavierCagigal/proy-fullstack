import { expect, test, type Page } from '@playwright/test'
import { entrar } from './helpers'

const salir = async (page: Page) => {
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
}

test('avisos: la profesora publica un aviso y a la alumna le llega a la campana; al abrirla, deja de estar pendiente', async ({ page }) => {
  const texto = `Recordad que el examen es el día 22 (${crypto.randomUUID().slice(0, 6)})`
  // La alumna abre antes la campana, para que solo quede pendiente el aviso nuevo
  await entrar(page, 'lucia@dawhub.dev')
  await page.getByRole('button', { name: /^Notificaciones/ }).first().click()
  await page.keyboard.press('Escape')
  await salir(page)

  await entrar(page, 'ana@dawhub.dev')
  await page.goto('/asignaturas')
  await page.getByRole('link', { name: /Desarrollo Web en Entorno Cliente/ }).click()
  await page.getByLabel('Nuevo aviso para la clase').fill(texto)
  await page.getByRole('button', { name: 'Publicar aviso' }).click()
  await expect(page.getByRole('region', { name: 'Avisos' }).getByText(texto)).toBeVisible()
  await salir(page)

  await entrar(page, 'lucia@dawhub.dev')
  const campana = page.getByRole('button', { name: /^Notificaciones \(\d+ nuevas?\)/ }).first()
  await expect(campana).toBeVisible()
  await campana.click()
  const panel = page.getByRole('region', { name: 'Notificaciones' })
  await expect(panel.getByText(texto)).toBeVisible()
  await panel.getByRole('link').filter({ hasText: texto }).click()
  await expect(page).toHaveURL(/\/asignaturas\/\d+#avisos/)
  await expect(page.getByRole('region', { name: 'Avisos' }).getByText(texto)).toBeVisible()
  await expect(page.getByRole('button', { name: /nuevas?\)/ })).toHaveCount(0) // ya vistas
  await expect(page.getByRole('button', { name: 'Publicar aviso' })).toHaveCount(0) // la alumna no escribe
  await salir(page)

  // Limpieza
  await entrar(page, 'ana@dawhub.dev')
  await page.goto('/asignaturas')
  await page.getByRole('link', { name: /Desarrollo Web en Entorno Cliente/ }).click()
  const avisos = page.getByRole('region', { name: 'Avisos' })
  await avisos.getByRole('listitem').filter({ hasText: texto }).getByRole('button', { name: /Borrar el aviso/ }).click()
  await avisos.getByRole('button', { name: '¿Borrar?' }).click()
  await expect(avisos.getByText(texto)).toHaveCount(0)
})
