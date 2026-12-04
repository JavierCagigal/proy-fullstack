import { devices, expect, test } from '@playwright/test'
import { entrar } from './helpers'

test.beforeEach(({ page }) => entrar(page, 'lucia@dawhub.dev'))

test('la web conecta con la API y la BD', async ({ page }) => {
  // Por el mismo dominio que la web (el rewrite /api/* en producción, el proxy de Vite en local)
  expect(await (await page.request.get('/api/health')).json()).toEqual({ api: true, db: true })
})

test('navegar es SPA: cambia la URL sin recargar la página', async ({ page }) => {
  await page.evaluate(() => ((window as any).sinRecarga = true))

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Asignaturas', exact: true }).click()
  await expect(page).toHaveURL('/asignaturas')
  expect(await page.evaluate(() => (window as any).sinRecarga)).toBe(true)

  await page.goBack()
  await expect(page).toHaveURL('/')
})

test('calendario: se cambia a la vista de mes, se ve el examen en su día y la vista se recuerda', async ({ page }) => {
  // (ya ha entrado Lucía en el beforeEach)
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Calendario', exact: true }).click()
  await page.getByRole('navigation', { name: 'Vista del calendario' }).getByRole('link', { name: 'Mes' }).click()
  await expect(page).toHaveURL('/calendario?vista=mes')

  // El Examen T2 del seed es dentro de 3 días: se va a su mes (puede ser el siguiente)
  const dia = new Date(Date.now() + 3 * 86_400_000)
  await page.goto(`/calendario?vista=mes&mes=${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}`)
  await expect(page.getByRole('link', { name: /Examen: Examen T2/ }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Mes siguiente' }).click()
  await expect(page).toHaveURL(/mes=\d{4}-\d{2}/)

  // Al volver al calendario sigue en la vista de mes
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Hoy', exact: true }).first().click()
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Calendario', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date())) // la mayúscula la pone el CSS
})

test('se puede instalar como app (PWA): manifiesto con nombre, modo app e iconos que existen', async ({ page }) => {
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifiesto = await (await page.request.get(href!)).json()
  expect(manifiesto).toMatchObject({ name: 'Commit', start_url: '/', display: 'standalone' })
  const tamaños = manifiesto.icons.map((i: { sizes: string }) => i.sizes)
  expect(tamaños).toEqual(expect.arrayContaining(['192x192', '512x512']))
  for (const icono of [...manifiesto.icons.map((i: { src: string }) => i.src), await page.locator('link[rel=apple-touch-icon]').getAttribute('href')]) {
    const r = await page.request.get(icono)
    expect(r.ok(), icono).toBe(true)
    expect(r.headers()['content-type']).toBe('image/png')
  }
})

test.describe('en el móvil', () => {
  const { defaultBrowserType: _, ...iphone } = devices['iPhone 13']
  test.use(iphone)

  test('barra de abajo con lo diario y «Más» con el resto, el perfil y Salir', async ({ page }) => {
    // (ya ha entrado Lucía en el beforeEach)
    const nav = page.getByRole('navigation', { name: 'Principal' })
    await expect(nav.getByRole('link', { name: 'Hoy', exact: true })).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('link', { name: 'Horario', exact: true }).click()
    await expect(page).toHaveURL('/horario')

    // «Más» abre una hoja con el resto de secciones; al elegir una, se cierra
    await nav.getByRole('button', { name: 'Más' }).click()
    const hoja = page.getByRole('dialog', { name: 'Más secciones' })
    await expect(hoja).toBeVisible()
    await page.screenshot({ path: process.env.CAPTURA ?? 'test-results/hoja-movil.png' })
    await hoja.getByRole('link', { name: 'Retos', exact: true }).click()
    await expect(page).toHaveURL('/retos')
    await expect(hoja).toBeHidden()

    // Desde la hoja se llega al perfil y se sale
    await nav.getByRole('button', { name: 'Más' }).click()
    await hoja.getByRole('link', { name: 'Lucía' }).click()
    await expect(page.getByRole('link', { name: 'Descargar mis datos' })).toBeVisible()
    await nav.getByRole('button', { name: 'Más' }).click()
    await hoja.getByRole('button', { name: 'Salir' }).click()
    await expect(page).toHaveURL('/login')
  })
})
