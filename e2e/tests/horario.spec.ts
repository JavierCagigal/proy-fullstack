import { expect, test, type Page } from '@playwright/test'
import { entrar } from './helpers'

const salir = async (page: Page) => {
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
}

test('horario: el profesor añade una hora (sin choques) y la alumna de esa clase la ve en su semana', async ({ page }) => {
  await entrar(page, 'luis@dawhub.dev')
  await expect(page.getByRole('heading', { name: 'Tus clases de hoy' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Horario', exact: true }).click()
  const form = page.locator('form')
  await form.getByLabel('Asignatura').selectOption({ label: 'Bases de Datos · 1º DAW 2026/27' })

  // El lunes a las 08:30 Luis ya da Programación en 1º: choque
  await form.getByLabel('Día').selectOption({ label: 'Lunes' })
  await form.getByRole('button', { name: 'Añadir' }).click()
  await expect(form.getByRole('alert')).toContainText('ese día')

  // A las 15:00 está libre
  await form.getByLabel('Empieza').fill('15:00')
  await form.getByLabel('Acaba').fill('15:55')
  await form.getByLabel(/Aula/).fill('Lab E2E')
  await form.getByRole('button', { name: 'Añadir' }).click()
  const lunes = page.getByRole('region', { name: 'lunes' })
  await expect(lunes.getByText('Lab E2E')).toBeVisible()
  await salir(page)

  await entrar(page, 'alba@dawhub.dev') // 1º DAW
  await page.goto('/horario')
  await expect(page.getByRole('region', { name: 'lunes' }).getByText('15:00–15:55')).toBeVisible()
  await expect(page.getByRole('button', { name: /Quitar/ })).toHaveCount(0) // la alumna no edita
  await salir(page)

  // Limpieza
  await entrar(page, 'luis@dawhub.dev')
  await page.goto('/horario')
  const quitar = page.getByRole('button', { name: 'Quitar Bases de Datos del lunes a las 15:00' })
  await quitar.click()
  await page.getByRole('button', { name: '¿Quitar?' }).click()
  await expect(page.getByRole('region', { name: 'lunes' }).getByText('Lab E2E')).toHaveCount(0)
})

test('clases: solo el admin las crea, elige tutor y asigna profesores; un profesor ya no puede crearlas', async ({ page }) => {
  await entrar(page, 'ana@dawhub.dev')
  await page.goto('/clase')
  await expect(page.getByRole('button', { name: 'Nueva clase' })).toHaveCount(0)
  await salir(page)

  const nombre = `Clase E2E ${crypto.randomUUID().slice(0, 6)}`
  await entrar(page, 'admin@dawhub.dev')
  await page.getByRole('link', { name: 'Clases', exact: true }).click()
  await page.getByLabel('Nombre').fill(nombre)
  await page.getByRole('combobox', { name: 'Tutor', exact: true }).first().selectOption({ label: 'Luis Profesor' })
  await page.getByRole('button', { name: 'Crear clase' }).click()
  const clase = page.getByRole('region', { name: nombre })
  await expect(clase.getByText('tutor', { exact: true })).toBeVisible()

  await clase.getByLabel('Añadir profesor').selectOption({ label: 'Ana Profesora' })
  await clase.getByRole('button', { name: 'Asignar' }).click()
  await expect(page.getByRole('region', { name: nombre }).getByRole('button', { name: `Quitar a Ana Profesora de ${nombre}` })).toBeVisible()

  // Limpieza: se borra la clase (en dos pasos)
  await page.getByRole('button', { name: `Borrar la clase ${nombre}` }).click()
  await page.getByRole('button', { name: '¿Borrar con sus asignaturas y retos?' }).click()
  await expect(page.getByRole('region', { name: nombre })).toHaveCount(0)
})
