import { expect, test } from '@playwright/test'
import { entrar } from './helpers'

test('pregúntale a los apuntes en modo local: el navegador le pasa los apuntes al Ollama del alumno', async ({ page }) => {
  // Ollama simulado (en el ordenador del alumno, localhost:11434)
  let recibido: any = null
  await page.route('http://localhost:11434/api/tags', (r) => r.fulfill({ json: { models: [{ name: 'llama3.2' }] } }))
  await page.route('http://localhost:11434/api/chat', async (r) => {
    recibido = r.request().postDataJSON()
    await r.fulfill({ json: { message: { content: '`const` no se puede reasignar. [Tipos básicos]' } } })
  })

  await entrar(page, 'lucia@dawhub.dev')
  await page.goto('/asignaturas')
  await page.getByRole('link', { name: /Desarrollo Web en Entorno Cliente/ }).click()
  const ia = page.getByRole('region', { name: 'Pregúntale a los apuntes' })
  await ia.getByRole('radio', { name: 'En tu ordenador' }).click()
  await expect(ia.getByLabel('Modelo')).toHaveValue('llama3.2')
  await ia.getByLabel('Tu pregunta sobre esta asignatura').fill('¿Qué diferencia hay entre let y const?')
  await ia.getByRole('button', { name: 'Preguntar' }).click()

  await expect(ia.getByText('no se puede reasignar')).toBeVisible()
  await expect(ia.getByText('Respondido por llama3.2 en tu ordenador')).toBeVisible()
  // Se le pasaron los apuntes publicados, no los ocultos
  expect(recibido.model).toBe('llama3.2')
  expect(recibido.messages[0].content).toContain('Tipos primitivos')
  expect(recibido.messages[0].content).not.toContain('Solución del examen')
  expect(recibido.messages[1]).toEqual({ role: 'user', content: '¿Qué diferencia hay entre let y const?' })
})

test('si no hay Ollama, el panel explica cómo prepararlo', async ({ page }) => {
  await page.route('http://localhost:11434/**', (r) => r.abort())
  await entrar(page, 'lucia@dawhub.dev')
  await page.goto('/asignaturas')
  await page.getByRole('link', { name: /Desarrollo Web en Entorno Cliente/ }).click()
  const ia = page.getByRole('region', { name: 'Pregúntale a los apuntes' })
  await ia.getByRole('radio', { name: 'En tu ordenador' }).click()
  await expect(ia.getByText('No encuentro tu Ollama.')).toBeVisible()
  await expect(ia.getByText('ollama pull llama3.2')).toBeVisible()
})

test('el asistente de Hoy conoce tu agenda y tus notas (modo local, con Ollama simulado)', async ({ page }) => {
  let recibido: any = null
  await page.route('http://localhost:11434/api/tags', (r) => r.fulfill({ json: { models: [{ name: 'llama3.2' }] } }))
  await page.route('http://localhost:11434/api/chat', async (r) => {
    recibido = r.request().postDataJSON()
    await r.fulfill({ json: { message: { content: 'Tienes el **Examen T2** de DWEC el domingo.' } } })
  })
  await entrar(page, 'lucia@dawhub.dev')
  const asistente = page.getByRole('region', { name: 'Pregúntale a tu asistente' })
  await asistente.getByRole('radio', { name: 'En tu ordenador' }).click()
  await expect(asistente.getByLabel('Modelo')).toHaveValue('llama3.2')
  await asistente.getByLabel('Tu pregunta para el asistente').fill('¿Qué exámenes tengo esta semana?')
  await asistente.getByRole('button', { name: 'Preguntar' }).click()
  await expect(asistente.getByText('Examen T2')).toBeVisible()
  const sistema = recibido.messages[0].content
  expect(sistema).toContain('TU AGENDA')
  expect(sistema).toContain('Examen T2 · TypeScript y el DOM')
  expect(sistema).toContain('TUS NOTAS') // Lucía es alumna: van sus notas
  expect(sistema).not.toContain('Solución del examen') // ni rastro de lo oculto
})
