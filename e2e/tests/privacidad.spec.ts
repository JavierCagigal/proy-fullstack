import { expect, test } from '@playwright/test'
import { entrar } from './helpers'

test('la política de privacidad y cookies se lee sin cuenta, desde el login', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('link', { name: 'Privacidad y cookies' }).click()
  await expect(page).toHaveURL('/privacidad')
  await expect(page.getByRole('heading', { name: 'Privacidad y cookies', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cookies', exact: true })).toBeVisible()
  await expect(page.getByText('Solo usamos cookies técnicas')).toBeVisible()
})

test('un alumno descarga sus datos y borra su cuenta; después ya no puede entrar', async ({ page }) => {
  // Cuenta nueva por el QR de la tutora (entra ya aceptada)
  await entrar(page, 'ana@dawhub.dev')
  const { clase } = await (await page.request.get('/api/clase')).json()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
  await page.goto(`/unirse?invitacion=${clase.invitacion}`)
  const email = `e2e-borrar-${crypto.randomUUID()}@dawhub.dev`
  await page.getByLabel('Nombre').fill('Alumna que se va')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('contraseña-e2e')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page).toHaveURL('/')

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Alumna que se va' }).click()
  const descarga = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar mis datos' }).click()
  expect((await descarga).suggestedFilename()).toBe('commit-mis-datos.json')

  await page.getByRole('button', { name: 'Borrar mi cuenta' }).click()
  await page.getByRole('button', { name: /¿Seguro\?/ }).click()
  await expect(page).toHaveURL('/login?cuenta=borrada')
  await expect(page.getByText('Tu cuenta y tus datos se han borrado.')).toBeVisible()

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('contraseña-e2e')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email o contraseña incorrectos')
})
