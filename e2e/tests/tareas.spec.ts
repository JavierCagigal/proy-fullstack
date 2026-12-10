import { expect, test, type Page } from '@playwright/test'
import { entrar } from './helpers'

const salir = async (page: Page) => {
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page).toHaveURL('/login')
}
/** Fecha para un <input type="datetime-local">, en hora local, dentro de n días. */
const enDias = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

test('tareas: la profe crea una en grupo que cuenta para nota, dos alumnos entregan juntos y la nota les llega a los dos', async ({ page }) => {
  const titulo = `Tarea E2E ${crypto.randomUUID().slice(0, 6)}`

  // La profe crea la tarea desde la asignatura
  await entrar(page, 'ana@dawhub.dev')
  const asignaturas: { id: number; nombre: string }[] = await (await page.request.get('/api/asignaturas')).json()
  await page.goto(`/asignaturas/${asignaturas.find((a) => a.nombre === 'Diseño de Interfaces Web')!.id}`)
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const form = page.locator('form[data-tarea-form]')
  await form.getByLabel('Título', { exact: true }).fill(titulo)
  await form.getByLabel(/Enunciado/).fill('Maqueta una **landing** accesible.')
  await form.getByLabel('Fecha límite de entrega').fill(enDias(3))
  await form.getByLabel('Se hace en grupo').check()
  await form.getByLabel('Personas por grupo (máximo)').fill('2')
  await expect(form.getByLabel('Cuenta para nota')).toBeChecked()
  await form.getByLabel('Vale (% de la nota final)').fill('15')
  await form.getByRole('button', { name: 'Publicar tarea' }).click()
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
  await expect(page.getByText('Práctica · 15 % de la nota')).toBeVisible()
  await expect(page.getByText('En grupos de hasta 2')).toBeVisible()
  const url = page.url()
  await salir(page)

  // Lucía forma grupo
  await entrar(page, 'lucia@dawhub.dev')
  await page.goto(url)
  await page.getByRole('button', { name: 'Formar grupo' }).click()
  await expect(page.getByText('Lucía · 1 de 2')).toBeVisible()
  await salir(page)

  // Pablo se une a su grupo y entrega por los dos
  await entrar(page, 'pablo@dawhub.dev')
  await page.goto(url)
  await page.getByRole('region', { name: /Grupos/ }).getByRole('listitem').filter({ hasText: 'Lucía' }).getByRole('button', { name: 'Unirme' }).click()
  await expect(page.getByText('Lucía, Pablo · 2 de 2')).toBeVisible()
  await page.getByLabel(/Enlace/).fill('https://github.com/commit/landing')
  await page.getByRole('button', { name: 'Entregar por el grupo' }).click()
  await expect(page.getByText('¡Entregada!')).toBeVisible()
  await salir(page)

  // La profe la ve y la califica una vez para el grupo
  await entrar(page, 'ana@dawhub.dev')
  await page.goto(url)
  await expect(page.getByRole('link', { name: /Enlace/ })).toHaveAttribute('href', 'https://github.com/commit/landing')
  await page.getByLabel('Nota de Lucía, Pablo').fill('8.5')
  await page.getByLabel('Comentario para Lucía, Pablo').fill('Muy buen contraste')
  await page.getByRole('button', { name: 'Calificar' }).click()
  await expect(page.getByRole('status')).toHaveText('Guardado')
  await salir(page)

  // Lucía ve la nota del grupo en la tarea y en sus notas, con su %
  // La campana le avisa de la nota, y el aviso lleva a la tarea
  await entrar(page, 'lucia@dawhub.dev')
  await page.getByRole('button', { name: /^Notificaciones \(\d+ nuevas?\)/ }).click()
  await page.getByRole('region', { name: 'Notificaciones' }).getByRole('link').filter({ hasText: titulo }).filter({ hasText: 'Tienes un 8,5' }).click()
  await expect(page).toHaveURL(url)
  await expect(page.getByText('Nota del grupo')).toBeVisible()
  await expect(page.getByText('Muy buen contraste')).toBeVisible()
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Notas', exact: true }).click()
  const fila = page.getByRole('row', { name: new RegExp(titulo) })
  await expect(fila).toContainText('8,5')
  await expect(fila).toContainText('15 %')
  await salir(page)

  // Limpieza: la profe borra la tarea, que se lleva su columna del cuaderno
  await entrar(page, 'ana@dawhub.dev')
  await page.goto(url)
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await page.getByRole('button', { name: /¿Borrar con sus entregas y sus notas\?/ }).click()
  await expect(page).toHaveURL(/\/asignaturas\/\d+#tareas$/)
  await expect(page.getByRole('link', { name: new RegExp(titulo) })).toHaveCount(0)
})

test('tareas: con el 100 % de la nota repartido, la profe publica una tarea que no cuenta para nota aunque haya escrito un %', async ({ page }) => {
  const titulo = `Sin nota E2E ${crypto.randomUUID().slice(0, 6)}`
  await entrar(page, 'ana@dawhub.dev')
  const asignaturas: { id: number; nombre: string }[] = await (await page.request.get('/api/asignaturas')).json()
  await page.goto(`/asignaturas/${asignaturas.find((a) => a.nombre === 'Desarrollo Web en Entorno Cliente')!.id}`) // DWEC tiene el 100 % repartido
  await page.getByRole('button', { name: 'Nueva tarea' }).click()
  const form = page.locator('form[data-tarea-form]')
  await form.getByLabel('Título', { exact: true }).fill(titulo)
  await form.getByLabel('Fecha límite de entrega').fill(enDias(3))
  await form.getByLabel('Vale (% de la nota final)').fill('10')
  await form.getByRole('button', { name: 'Publicar tarea' }).click()
  await expect(form.getByRole('alert')).toContainText('desmarca «Cuenta para nota»')

  // Un 0 que no vale (mínimo 1) se queda escondido al desmarcar: antes bloqueaba el envío sin decir nada
  await form.getByLabel('Vale (% de la nota final)').fill('0')
  await form.getByLabel('Cuenta para nota').uncheck()
  await form.getByRole('button', { name: 'Publicar tarea' }).click()
  await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
  await expect(page.getByText('No cuenta para nota', { exact: true })).toBeVisible()
})

test('Hoy y el calendario: la alumna ve lo que le queda por entregar y cada tarea lleva a su página', async ({ page }) => {
  // Del seed: «Práctica · Landing accesible» (DIW, cuenta para nota, Lucía aún sin grupo) y «Ejercicios · Eventos del DOM» (DWEC, no cuenta, cerrada)
  await entrar(page, 'lucia@dawhub.dev')
  await expect(page.locator('header p')).toContainText('por entregar')
  const porEntregar = page.getByRole('region', { name: 'Por entregar' })
  await expect(porEntregar).toContainText('20 %')
  await porEntregar.getByRole('link', { name: /Práctica · Landing accesible/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Práctica · Landing accesible' })).toBeVisible()

  // En el calendario, la evaluación de la tarea lleva a la tarea; la que no cuenta para nota sale como «Tarea»
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Calendario', exact: true }).click()
  await page.getByRole('navigation', { name: 'Vista del calendario' }).getByRole('link', { name: 'Lista' }).click()
  await page.getByText('Ya pasado').click()
  const ejercicios = page.getByRole('listitem').filter({ hasText: 'Ejercicios · Eventos del DOM' })
  await expect(ejercicios).toContainText('Tarea')
  await page.getByRole('link', { name: /Práctica · Landing accesible/ }).click()
  await expect(page).toHaveURL(/\/asignaturas\/\d+\/tareas\/\d+$/)
})
