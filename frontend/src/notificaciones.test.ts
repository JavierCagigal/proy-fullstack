import { describe, expect, it } from 'vitest'
import { sinMarkdown } from './notificaciones'

describe('sinMarkdown', () => {
  it('deja el aviso como texto limpio para la notificación', () => {
    expect(sinMarkdown('Recordad que el **Examen T2** es el `lunes`.\n\n## Ojo')).toBe('Recordad que el Examen T2 es el lunes. Ojo')
    expect(sinMarkdown('Mirad la [guía de Express](https://expressjs.com/es/)')).toBe('Mirad la guía de Express')
  })
})
