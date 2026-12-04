import { describe, expect, it } from 'vitest'
import { csvCuaderno, type Cuaderno } from './pages/notas'

describe('csvCuaderno', () => {
  const c: Cuaderno = {
    asignatura: { id: 1, nombre: 'DWEC' },
    evaluaciones: [
      { id: 1, titulo: 'Examen T1', tipo: 'examen', fecha: '2026-12-01T09:00:00Z', peso: 40 },
      { id: 2, titulo: 'Práctica; SPA', tipo: 'practica', fecha: '2026-12-10T09:00:00Z', peso: 60 },
    ],
    alumnos: [{ id: 10, nombre: 'Lucía' }, { id: 11, nombre: '=HYPERLINK("x")' }],
    notas: [
      { evaluacionId: 1, alumnoId: 10, nota: 7.5, comentario: null },
      { evaluacionId: 2, alumnoId: 10, nota: 9, comentario: 'Bien' },
      { evaluacionId: 1, alumnoId: 11, nota: 4, comentario: null },
    ],
  }

  it('una fila por alumno, con «;», coma decimal y la media ponderada', () => {
    const [cabecera, lucia] = csvCuaderno(c).split('\r\n')
    expect(cabecera).toBe('Alumno;Examen T1 (40 %);"Práctica; SPA (60 %)";Media')
    expect(lucia).toBe('Lucía;7,5;9;8,4') // 7,5·0,4 + 9·0,6
  })

  it('sin nota, la casilla vacía; y un nombre que parece fórmula no se ejecuta en Excel', () => {
    expect(csvCuaderno(c).split('\r\n')[2]).toBe(`"'=HYPERLINK(""x"")";4;;4`)
  })
})
