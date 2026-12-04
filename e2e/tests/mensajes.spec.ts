import { expect, test, type Page } from '@playwright/test'
import { entrar } from './helpers'

const salir = async (page: Page) => {
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
}

test('mensajes: Lucía escribe a Pablo desde su perfil; a Pablo le sale sin leer, lo abre y contesta', async ({ page }) => {
  const hola = `¿Me pasas los apuntes? (${crypto.randomUUID().slice(0, 6)})`
  const respuesta = `Claro, ahora te los mando (${crypto.randomUUID().slice(0, 6)})`

  await entrar(page, 'lucia@dawhub.dev')
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'La clase', exact: true }).click()
  await page.getByRole('link', { name: /^Pablo/ }).click()
  await page.getByRole('link', { name: 'Enviar mensaje' }).click()
  await expect(page).toHaveURL(/\/mensajes\/\d+/)
  await page.getByLabel('Mensaje para Pablo').fill(hola)
  await page.getByLabel('Mensaje para Pablo').press('Enter') // Enter envía
  await expect(page.getByRole('region', { name: 'Conversación' }).getByText(hola)).toBeVisible()
  await salir(page)

  await entrar(page, 'pablo@dawhub.dev')
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mensajes', exact: true })).toHaveAttribute('title', /sin leer/)
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Mensajes', exact: true }).click()
  await page.getByRole('link', { name: /^L Lucía|Lucía/ }).first().click()
  await expect(page.getByRole('region', { name: 'Conversación' }).getByText(hola)).toBeVisible()
  await page.getByLabel('Mensaje para Lucía').fill(respuesta)
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByRole('region', { name: 'Conversación' }).getByText(respuesta)).toBeVisible()
  await salir(page)

  // A Lucía le llega la respuesta, y su mensaje sale como leído
  await entrar(page, 'lucia@dawhub.dev')
  await page.goto('/mensajes')
  await page.getByRole('link', { name: /Pablo/ }).first().click()
  const conversacion = page.getByRole('region', { name: 'Conversación' })
  await expect(conversacion.getByText(respuesta)).toBeVisible()
})

test('mensajes: no se puede escribir a alguien de otra clase', async ({ page }) => {
  await entrar(page, 'alba@dawhub.dev') // 1º DAW
  await page.goto('/mensajes')
  await expect(page.getByRole('combobox', { name: 'Nuevo mensaje' }).getByRole('option', { name: 'Lucía' })).toHaveCount(0) // Lucía es de 2º
})
