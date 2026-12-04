import { devices, expect, test } from '@playwright/test'
import { entrar } from './helpers'

test('sin sesión, cualquier ruta lleva al login', async ({ page }) => {
  await page.goto('/retos')
  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('heading', { name: 'Hola de nuevo' })).toBeVisible()
})

test('registro con código de clase → espera a que la tutora lo acepte → entra; la sesión sobrevive a recargar y "Salir" la cierra', async ({ page }) => {
  await page.goto('/registro')
  await page.getByLabel('Nombre').fill('Alumna E2E')
  const email = `e2e-${crypto.randomUUID()}@dawhub.dev`
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('contraseña-e2e')
  await page.getByLabel('Código de clase').fill('daw226')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  // Sin aceptar no ve nada: ni el menú ni otras páginas
  await expect(page).toHaveURL('/unirse')
  await expect(page.getByRole('heading', { name: 'Ya casi estás' })).toBeVisible()
  await expect(page.getByText('2º DAW 2026/27')).toBeVisible()
  await page.goto('/notas')
  await expect(page).toHaveURL('/unirse')
  await page.getByRole('button', { name: 'Comprobar' }).click()
  await expect(page.getByRole('status')).toContainText('Todavía no te ha aceptado')
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL('/login')

  // La tutora (Ana) ve la solicitud en La clase y la acepta
  await entrar(page, 'ana@dawhub.dev')
  await page.goto('/clase')
  const solicitud = page.getByRole('listitem').filter({ hasText: email })
  await solicitud.getByRole('button', { name: 'Aceptar' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: email })).toHaveCount(0)
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  await entrar(page, email, 'contraseña-e2e')
  const rail = page.getByRole('navigation', { name: 'Principal' })
  await expect(rail.getByRole('link', { name: 'Alumna E2E' })).toBeVisible()
  await expect(rail.getByText('alumno', { exact: true })).toBeVisible()

  await page.reload()
  await expect(rail.getByRole('link', { name: 'Alumna E2E' })).toBeVisible()

  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
  await page.goto('/')
  await expect(page).toHaveURL('/login')

  // Limpieza: el admin borra la cuenta (borrado en dos pasos)
  await entrar(page, 'admin@dawhub.dev')
  await page.goto('/admin/usuarios')
  const fila = page.getByRole('row', { name: new RegExp(email) })
  await fila.getByRole('button', { name: 'Borrar a Alumna E2E' }).click()
  await fila.getByRole('button', { name: '¿Borrar a Alumna E2E?' }).click()
  await expect(page.getByRole('status')).toHaveText('Alumna E2E se ha borrado.')
})

test('login con contraseña incorrecta muestra el error', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill('lucia@dawhub.dev')
  await page.getByLabel('Contraseña').fill('no-es-esta')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email o contraseña incorrectos')
  await expect(page).toHaveURL('/login')
})

test('solo el admin ve y usa la gestión de usuarios', async ({ page }) => {
  await entrar(page, 'lucia@dawhub.dev')
  await expect(page.getByRole('link', { name: 'Usuarios' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  await entrar(page, 'admin@dawhub.dev')
  await page.getByRole('link', { name: 'Usuarios' }).click()
  await expect(page).toHaveURL('/admin/usuarios')

  const rolDePablo = page.getByLabel('Rol de Pablo')
  await rolDePablo.selectOption('profesor')
  await expect(page.getByRole('status')).toHaveText('Pablo ahora es profesor.')
  await rolDePablo.selectOption('alumno') // lo dejamos como estaba
  await expect(page.getByRole('status')).toHaveText('Pablo ahora es alumno.')
})

test('QR del tutor: quien lo abre crea su cuenta y entra directamente, sin esperar a que lo acepten', async ({ page }) => {
  // La invitación del QR la ve la tutora en La clase (aquí se lee de la API con su sesión)
  await entrar(page, 'ana@dawhub.dev')
  const { clase } = await (await page.request.get('/api/clase')).json()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  await page.goto(`/unirse?invitacion=${clase.invitacion}`)
  await expect(page).toHaveURL('/registro')
  await expect(page.getByText('Vienes del QR de tu tutor')).toBeVisible()
  await expect(page.getByLabel('Código de clase')).toHaveCount(0)
  await page.getByLabel('Nombre').fill('Alumno QR')
  const email = `e2e-qr-${crypto.randomUUID()}@dawhub.dev`
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('contraseña-e2e')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Alumno QR' })).toBeVisible()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')

  // Limpieza
  await entrar(page, 'admin@dawhub.dev')
  await page.goto('/admin/usuarios')
  const fila = page.getByRole('row', { name: new RegExp(email) })
  await fila.getByRole('button', { name: 'Borrar a Alumno QR' }).click()
  await fila.getByRole('button', { name: '¿Borrar a Alumno QR?' }).click()
  await expect(page.getByRole('status')).toHaveText('Alumno QR se ha borrado.')
})

test.describe('en el móvil', () => {
  const { defaultBrowserType: _, ...iphone } = devices['iPhone 13']
  test.use(iphone)

  test('QR del tutor con una cuenta que ya existe: desde «Crea tu cuenta» va a entrar y se une a la clase', async ({ page }) => {
    // Una alumna que se registró con código y aún no la han aceptado
    await page.goto('/registro')
    await page.getByLabel('Nombre').fill('Alumna con cuenta')
    const email = `e2e-qr-cuenta-${crypto.randomUUID()}@dawhub.dev`
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Contraseña').fill('contraseña-e2e')
    await page.getByLabel('Código de clase').fill('daw226')
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page).toHaveURL('/unirse')
    await page.getByRole('button', { name: 'Salir' }).click()
    await expect(page).toHaveURL('/login')

    const { clase } = await (await page.request.post('/api/auth/login', { data: { email: 'ana@dawhub.dev', password: 'dawhub123' } }).then(() => page.request.get('/api/clase'))).json()
    await page.request.post('/api/auth/logout')

    // Escanea el QR: cae en «Crea tu cuenta», y si lo intenta con su email le dice que entre
    await page.goto(`/unirse?invitacion=${clase.invitacion}`)
    await expect(page).toHaveURL('/registro')
    await page.getByLabel('Nombre').fill('Alumna con cuenta')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Contraseña').fill('contraseña-e2e')
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.getByRole('alert')).toHaveText(/ya tiene cuenta: entra con ella/)

    // El aviso del QR, arriba, la lleva a entrar con su cuenta; al entrar se une sin esperar a la tutora
    await page.getByRole('link', { name: 'Entra con ella' }).click()
    await expect(page).toHaveURL('/login')
    await expect(page.getByText('al entrar, te unes a su clase')).toBeVisible()
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Contraseña').fill('contraseña-e2e')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: /^Hoy/ })).toBeVisible()

    // Limpieza (en el móvil, Salir está en «Más»)
    await page.getByRole('button', { name: 'Más' }).click()
    await page.getByRole('button', { name: 'Salir', exact: true }).click()
    await expect(page).toHaveURL('/login')
    await entrar(page, 'admin@dawhub.dev')
    await page.goto('/admin/usuarios')
    const fila = page.getByRole('row', { name: new RegExp(email) })
    await fila.getByRole('button', { name: 'Borrar a Alumna con cuenta' }).click()
    await fila.getByRole('button', { name: '¿Borrar a Alumna con cuenta?' }).click()
    await expect(page.getByRole('status')).toHaveText('Alumna con cuenta se ha borrado.')
  })
})
