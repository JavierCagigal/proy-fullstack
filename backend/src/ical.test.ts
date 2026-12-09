import { describe, expect, it } from 'vitest'
import { ical, plegar } from './ical.js'

describe('iCal', () => {
  it('escapa el texto, usa CRLF y pliega las líneas largas en 75 octetos', () => {
    const texto = ical('Commit · Lucía', [{ uid: 'e1', resumen: 'Examen: T2, tipos; DOM\\eventos', inicio: new Date('2026-12-06T08:30:00Z'), fin: new Date('2026-12-06T09:30:00Z') }], new Date('2026-12-01T00:00:00Z'))
    expect(texto).toContain('SUMMARY:Examen: T2\\, tipos\\; DOM\\\\eventos\r\n')
    expect(texto).toContain('DTSTART:20261206T083000Z\r\nDTEND:20261206T093000Z')
    expect(texto.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(texto.endsWith('END:VCALENDAR\r\n')).toBe(true)
    const larga = plegar(`SUMMARY:${'á'.repeat(80)}`)
    for (const l of larga.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75)
    expect(larga.split('\r\n').slice(1).every((l) => l.startsWith(' '))).toBe(true)
  })

  it('las clases del horario se repiten cada semana, en hora de Madrid, desde el primer día que tocan', () => {
    // 2 de diciembre de 2026 es miércoles: el primer lunes es el 7
    const texto = ical('x', [{ uid: 's1', resumen: 'DWEC', lugar: 'Aula 2.1', semanal: { dia: 1, inicio: '08:30', fin: '09:25', desde: new Date('2026-12-02T10:00:00Z'), hasta: new Date('2027-06-30T23:59:59Z') } }])
    expect(texto).toContain('DTSTART;TZID=Europe/Madrid:20261207T083000\r\nDTEND;TZID=Europe/Madrid:20261207T092500\r\nRRULE:FREQ=WEEKLY;UNTIL=20270630T235959Z')
    expect(texto).toContain('BEGIN:VTIMEZONE\r\nTZID:Europe/Madrid')
    expect(texto).toContain('LOCATION:Aula 2.1')
  })
})
