import { expect, test } from '@playwright/test'
import { entrar } from './helpers'

test('herramientas: el profesor añade una descarga a su asignatura y la clase la ve allí y en Herramientas', async ({ page }) => {
  const nombre = `Herramienta E2E ${crypto.randomUUID().slice(0, 6)}`
  await entrar(page, 'luis@dawhub.dev')
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Herramientas', exact: true }).click()
  await page.getByRole('button', { name: 'Añadir herramienta' }).click()
  await page.getByLabel('Asignatura').selectOption({ label: 'Bases de Datos · 1º DAW 2026/27' })
  await page.getByLabel('Nombre').fill(nombre)
  await page.getByLabel('Enlace').fill('https://dbeaver.io/download/')
  await page.getByLabel('Es un programa que hay que descargar').check()
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: nombre })).toBeVisible()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  // Alba es de 1º DAW: la ve con su botón de descarga, también dentro de la asignatura
  await entrar(page, 'alba@dawhub.dev')
  await page.goto('/herramientas')
  const descarga = page.getByRole('link', { name: `Descargar ${nombre}` })
  await expect(descarga).toHaveAttribute('href', 'https://dbeaver.io/download/')
  await expect(page.getByRole('button', { name: 'Añadir herramienta' })).toHaveCount(0)
  await page.getByRole('link', { name: /Bases de Datos/ }).first().click()
  await expect(page.getByRole('link', { name: `Descargar ${nombre}` })).toBeVisible()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  // Limpieza: la quita su profesor
  await entrar(page, 'luis@dawhub.dev')
  await page.goto('/herramientas')
  const fila = page.getByRole('listitem').filter({ hasText: nombre })
  await fila.getByRole('button', { name: `Quitar ${nombre}` }).click()
  await fila.getByRole('button', { name: '¿Quitar?' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: nombre })).toHaveCount(0)
})
