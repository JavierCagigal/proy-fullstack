// Calendario en formato iCalendar (RFC 5545), para suscribirse desde Google Calendar, el iPhone, Outlook…
// Sin librerías: es texto con unas pocas reglas (escapar, plegar líneas largas, CRLF).

export type Evento = { uid: string; resumen: string; descripcion?: string; lugar?: string } & (
  | { inicio: Date; fin: Date }
  | { semanal: { dia: number; inicio: string; fin: string; desde: Date; hasta: Date } } // dia: 1 = lunes … 5 = viernes; horas "08:30" en Madrid
)

const escapar = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const dosCifras = (n: number) => String(n).padStart(2, '0')

/** Pliega una línea en trozos de 75 octetos como mucho; las continuaciones empiezan por un espacio. */
export function plegar(linea: string) {
  const trozos: string[] = []
  let actual = ''
  for (const c of linea) {
    const limite = trozos.length ? 74 : 75 // la continuación ya gasta un octeto en el espacio
    if (Buffer.byteLength(actual + c) > limite) {
      trozos.push(actual)
      actual = ''
    }
    actual += c
  }
  trozos.push(actual)
  return trozos.join('\r\n ')
}

/** La primera vez que cae ese día de la semana desde `desde` (incluido), como AAAAMMDD. */
function primerDia(dia: number, desde: Date) {
  const d = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate()))
  d.setUTCDate(d.getUTCDate() + ((dia - d.getUTCDay() + 7) % 7))
  return `${d.getUTCFullYear()}${dosCifras(d.getUTCMonth() + 1)}${dosCifras(d.getUTCDate())}`
}

const MADRID = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Madrid',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
]

export function ical(nombre: string, eventos: Evento[], ahora = new Date()) {
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Commit//Calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(nombre)}`, 'X-WR-TIMEZONE:Europe/Madrid', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...MADRID,
  ]
  for (const e of eventos) {
    lineas.push('BEGIN:VEVENT', `UID:${e.uid}@commit`, `DTSTAMP:${utc(ahora)}`, `SUMMARY:${escapar(e.resumen)}`)
    if ('semanal' in e) {
      const { dia, inicio, fin, desde, hasta } = e.semanal
      const fecha = primerDia(dia, desde)
      lineas.push(
        `DTSTART;TZID=Europe/Madrid:${fecha}T${inicio.replace(':', '')}00`,
        `DTEND;TZID=Europe/Madrid:${fecha}T${fin.replace(':', '')}00`,
        `RRULE:FREQ=WEEKLY;UNTIL=${utc(hasta)}`,
      )
    } else {
      lineas.push(`DTSTART:${utc(e.inicio)}`, `DTEND:${utc(e.fin)}`)
    }
    if (e.descripcion) lineas.push(`DESCRIPTION:${escapar(e.descripcion)}`)
    if (e.lugar) lineas.push(`LOCATION:${escapar(e.lugar)}`)
    lineas.push('END:VEVENT')
  }
  lineas.push('END:VCALENDAR')
  return lineas.map(plegar).join('\r\n') + '\r\n'
}
