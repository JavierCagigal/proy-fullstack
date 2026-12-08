import { api } from '../api'
import { esc, html } from '../html'
import { chip, confirmado, cuando, fechaCorta, icono } from '../ui'
import type { Resumen } from './tareas'

type Evaluacion = { id: number; titulo: string; tipo: 'examen' | 'practica' | 'proyecto'; fecha: string; peso: number; asignatura: { id: number; nombre: string }; tarea: { id: number } | null }
type Reto = { id: number; titulo: string; inicio: string; fin: string; estado: string }
type Asig = { id: number; nombre: string }
/** Algo que pasa un día: una evaluación, la fecha límite de una tarea o el inicio o el cierre de un reto. */
type Item = { fecha: Date; titulo: string; href: string; tipo: Evaluacion['tipo'] | 'tarea' | 'inicio' | 'cierre'; asignatura?: Asig }

const TIPO = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto', tarea: 'Tarea' }
const enlaceTarea = (asignaturaId: number, tareaId: number) => `/asignaturas/${asignaturaId}/tareas/${tareaId}`
const mes = (d: Date) => new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(d)
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const mismoDia = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const clave = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

// Calendario: exámenes, entregas y retos. En lista (lo próximo arriba) o en una cuadrícula por meses.
export async function calendarioPage() {
  const [evaluaciones, tareas, retos] = await Promise.all([api<Evaluacion[]>('/evaluaciones'), api<Resumen[]>('/tareas'), api<Reto[]>('/retos')])
  const items: Item[] = [
    // La evaluación de una tarea lleva a la tarea (allí se entrega)
    ...evaluaciones.map((e) => ({ fecha: new Date(e.fecha), titulo: e.titulo, href: e.tarea ? enlaceTarea(e.asignatura.id, e.tarea.id) : `/asignaturas/${e.asignatura.id}`, tipo: e.tipo, asignatura: e.asignatura })),
    // Las que cuentan para nota ya están arriba, como evaluación
    ...tareas.filter((t) => t.peso === null).map((t) => ({ fecha: new Date(t.entregaHasta), titulo: t.titulo, href: enlaceTarea(t.asignatura.id, t.id), tipo: 'tarea' as const, asignatura: t.asignatura })),
    ...retos.flatMap((r) => [
      { fecha: new Date(r.inicio), titulo: r.titulo, href: `/retos/${r.id}`, tipo: 'inicio' as const },
      { fecha: new Date(r.fin), titulo: r.titulo, href: `/retos/${r.id}`, tipo: 'cierre' as const },
    ]),
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime())

  // La vista elegida se recuerda para la próxima vez
  const q = new URLSearchParams(location.search)
  const vista = q.get('vista') ?? localStorage.getItem('calendario') ?? 'lista'
  localStorage.setItem('calendario', vista)
  const enMes = vista === 'mes'

  const el = html(`
    <div class="space-y-8">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-extrabold tracking-tight">Calendario</h1>
          <p class="mt-2 text-lg text-muted">Exámenes, tareas y retos de todas tus asignaturas.</p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <button data-suscribir class="btn btn-secundario" aria-expanded="false" aria-controls="suscribir">${icono('calendario', 'size-4')}Añadir a tu calendario</button>
          <nav aria-label="Vista del calendario" class="flex rounded-full border border-line bg-white p-1">
            ${[['lista', 'Lista'], ['mes', 'Mes']].map(([v, l]) => `<a href="/calendario?vista=${v}" ${v === vista ? 'aria-current="page"' : ''} class="rounded-full px-4 py-1.5 font-semibold text-muted hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-white">${l}</a>`).join('')}
          </nav>
        </div>
      </header>
      <section id="suscribir" hidden class="panel p-6" aria-labelledby="titulo-suscribir"></section>
      ${enMes ? vistaMes(items, q.get('mes')) : vistaLista(items.filter((i) => i.tipo !== 'inicio'))}
    </div>`)

  // Suscripción (iCal): tus exámenes, retos y horario en Google Calendar o en el iPhone, y se actualizan solos
  const panel = el.querySelector<HTMLElement>('#suscribir')!
  const pintarSuscripcion = (token: string) => {
    const url = `${location.origin}/api/calendario/${token}.ics`
    const webcal = url.replace(/^https?:/, 'webcal:')
    panel.innerHTML = `
      <h2 id="titulo-suscribir" class="font-display text-xl font-extrabold">Tu calendario en el móvil o en Google</h2>
      <p class="mt-1 text-muted">Suscríbete una vez y tus exámenes, entregas, retos y tu horario de clase aparecerán en tu app de calendario. Se actualizan solos.</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <a href="${webcal}" class="btn btn-primario">${icono('calendario', 'size-4')}Abrir en tu app de calendario</a>
        <a href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener" class="btn btn-secundario">Añadir a Google Calendar</a>
        <button data-copiar class="btn btn-secundario">Copiar enlace</button>
      </div>
      <p class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>El enlace es privado: quien lo tenga ve tu calendario.</span>
        <button data-cambiar data-confirmar="¿Seguro? El enlace actual dejará de funcionar" class="font-semibold text-ink underline">Cambiar enlace</button>
        <span data-estado-suscribir role="status" class="font-semibold text-ok"></span>
      </p>
      <input data-url readonly value="${url}" aria-label="Enlace de tu calendario" class="campo mt-3 font-mono text-sm">`
  }
  el.addEventListener('click', async (e) => {
    const t = e.target as Element
    const abrir = t.closest<HTMLButtonElement>('[data-suscribir]')
    if (abrir) {
      panel.hidden = !panel.hidden
      abrir.setAttribute('aria-expanded', String(!panel.hidden))
      if (!panel.hidden && !panel.innerHTML) pintarSuscripcion((await api<{ token: string }>('/me/calendario')).token)
    }
    if (t.closest('[data-copiar]')) {
      await navigator.clipboard.writeText(panel.querySelector<HTMLInputElement>('[data-url]')!.value)
      panel.querySelector('[data-estado-suscribir]')!.textContent = 'Copiado'
    }
    const cambiar = t.closest<HTMLButtonElement>('[data-cambiar]')
    if (cambiar && confirmado(cambiar)) {
      pintarSuscripcion((await api<{ token: string }>('/me/calendario', { method: 'POST' })).token)
      panel.querySelector('[data-estado-suscribir]')!.textContent = 'Enlace nuevo: el anterior ya no funciona'
    }
  })
  return el
}

// ── Lista ──────────────────────────────────────────────────────────────────

/** Lo de cada fila: el enlace con su chip y la etiqueta de tipo. */
function contenido(i: Item) {
  if (i.tipo === 'inicio' || i.tipo === 'cierre') return `
    <a href="${i.href}" class="flex min-w-0 items-center gap-2.5 hover:underline"><span aria-hidden="true" class="inline-block size-3.5 shrink-0 rounded-[5px] bg-ink"></span><span>${i.tipo === 'cierre' ? 'Cierre del reto' : 'Empieza el reto'}: ${esc(i.titulo)}</span></a>
    <span class="col-start-2 justify-self-start rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white sm:col-start-auto">Reto</span>`
  return `
    <a href="${i.href}" class="flex min-w-0 items-center gap-2.5 hover:underline">${chip(i.asignatura!)}<span>${esc(i.titulo)} <span class="text-muted">· ${esc(i.asignatura!.nombre)}</span></span></a>
    <span class="col-start-2 justify-self-start rounded-full px-2.5 py-1 text-xs font-bold sm:col-start-auto ${i.tipo === 'examen' ? 'bg-danger-soft text-danger' : 'bg-[#f1f2f5] text-muted'}">${TIPO[i.tipo]}</span>`
}

const fila = (i: Item, pasado = false) => `
  <li class="grid grid-cols-[84px_1fr] items-center gap-x-4 gap-y-1.5 border-t border-line py-3.5 first:border-0 sm:grid-cols-[110px_1fr_auto] ${pasado ? 'text-muted' : ''}">
    <time datetime="${i.fecha.toISOString()}" class="font-semibold">${fechaCorta(i.fecha)}<span class="block text-sm font-normal text-muted">${cuando(i.fecha)}</span></time>
    ${contenido(i)}
  </li>`

function vistaLista(items: Item[]) {
  const ahora = new Date()
  const proximos = items.filter((i) => i.fecha >= ahora)
  const pasados = items.filter((i) => i.fecha < ahora).reverse()
  const porMes = new Map<string, Item[]>()
  for (const i of proximos) porMes.set(mes(i.fecha), [...(porMes.get(mes(i.fecha)) ?? []), i])
  return `
    ${porMes.size ? [...porMes].map(([m, lista]) => `
      <section class="panel p-6" aria-labelledby="mes-${esc(m).replace(/\W/g, '')}">
        <h2 id="mes-${esc(m).replace(/\W/g, '')}" class="font-display text-xl font-extrabold first-letter:uppercase">${esc(m)}</h2>
        <ul class="mt-3">${lista.map((i) => fila(i)).join('')}</ul>
      </section>`).join('') : '<p class="panel p-6 text-muted">No hay nada por delante. Disfrútalo.</p>'}
    ${pasados.length ? `
      <details class="panel group p-6">
        <summary class="cursor-pointer list-none font-display text-xl font-extrabold">Ya pasado <span class="font-sans text-base font-normal text-muted">(${pasados.length})</span></summary>
        <ul class="mt-3">${pasados.map((i) => fila(i, true)).join('')}</ul>
      </details>` : ''}`
}

// ── Mes ────────────────────────────────────────────────────────────────────

/** Una etiqueta pequeña dentro del día: el color dice qué es (examen en rojo, reto en negro). */
function etiqueta(i: Item) {
  const estilo = i.tipo === 'examen' ? 'bg-danger-soft text-danger'
    : i.tipo === 'cierre' ? 'bg-ink text-white'
    : i.tipo === 'inicio' ? 'border border-dashed border-ink'
    : 'bg-[#f1f2f5]'
  const que = i.tipo === 'cierre' ? 'Cierre del reto' : i.tipo === 'inicio' ? 'Empieza el reto' : TIPO[i.tipo]
  return `<a href="${i.href}" title="${que}: ${esc(i.titulo)}" class="flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-semibold hover:underline ${estilo}">${i.asignatura ? chip(i.asignatura) : ''}<span class="sr-only">${que}: </span><span class="truncate">${esc(i.titulo)}</span></a>`
}

function vistaMes(items: Item[], param: string | null) {
  const hoy = new Date()
  const [a, m] = (param && /^\d{4}-\d{2}$/.test(param) ? param : clave(hoy)).split('-').map(Number)
  const primero = new Date(a, m - 1, 1)
  const desde = new Date(a, m - 1, 1 - ((primero.getDay() + 6) % 7)) // el lunes de la primera semana
  const semanas = Math.ceil(((primero.getDay() + 6) % 7 + new Date(a, m, 0).getDate()) / 7)
  const dias = Array.from({ length: semanas * 7 }, (_, n) => new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + n))
  const delDia = (d: Date) => items.filter((i) => mismoDia(i.fecha, d))
  const delMes = items.filter((i) => i.fecha.getFullYear() === a && i.fecha.getMonth() === m - 1)
  const enlace = (d: Date) => `/calendario?vista=mes&mes=${clave(d)}`
  const titulo = mes(primero)

  return `
    <section class="panel p-4 sm:p-6" aria-labelledby="titulo-mes">
      <div class="flex flex-wrap items-center gap-3">
        <h2 id="titulo-mes" class="min-w-0 flex-1 font-display text-2xl font-extrabold first-letter:uppercase">${esc(titulo)}</h2>
        ${clave(primero) !== clave(hoy) ? `<a href="${enlace(hoy)}" class="btn btn-texto px-3 py-2 text-sm">Hoy</a>` : ''}
        <a href="${enlace(new Date(a, m - 2, 1))}" class="btn btn-secundario px-2.5 py-2" aria-label="Mes anterior"><span class="rotate-180">${icono('flecha', 'size-4')}</span></a>
        <a href="${enlace(new Date(a, m, 1))}" class="btn btn-secundario px-2.5 py-2" aria-label="Mes siguiente">${icono('flecha', 'size-4')}</a>
      </div>
      <div class="mt-4 grid grid-cols-7 overflow-hidden rounded-xl border border-line text-sm" role="presentation">
        ${DIAS.map((d) => `<div aria-hidden="true" class="border-b border-line bg-[#f7f8fa] py-2 text-center text-xs font-bold text-muted"><span class="sm:hidden">${d[0].toUpperCase()}</span><span class="hidden sm:inline">${d.slice(0, 3)}</span></div>`).join('')}
        ${dias.map((d, n) => {
          const fuera = d.getMonth() !== m - 1
          const lista = delDia(d)
          return `
          <div class="min-h-16 border-line p-1 sm:min-h-28 sm:p-1.5 ${n % 7 ? 'border-l' : ''} ${n >= 7 ? 'border-t' : ''} ${fuera ? 'bg-[#fafbfc]' : 'bg-white'}">
            <span class="sr-only">${fechaCorta(d)}${mismoDia(d, hoy) ? ' (hoy)' : ''}</span>
            <span aria-hidden="true" class="tabular grid size-6 place-items-center rounded-full text-xs font-bold ${mismoDia(d, hoy) ? 'bg-ink text-white' : fuera ? 'text-[#b4bac2]' : ''}">${d.getDate()}</span>
            ${lista.length ? `
              <div class="mt-1 hidden space-y-1 sm:block">${lista.map(etiqueta).join('')}</div>
              <div class="mt-1 flex flex-wrap gap-1 sm:hidden" aria-hidden="true">${lista.map((i) => `<span class="size-2 rounded-full ${i.tipo === 'examen' ? 'bg-danger' : i.tipo === 'cierre' || i.tipo === 'inicio' ? 'bg-ink' : 'bg-muted'}"></span>`).join('')}</div>` : ''}
          </div>`
        }).join('')}
      </div>
      <p class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-danger-soft ring-1 ring-danger"></span>Examen</span>
        <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-[#f1f2f5] ring-1 ring-line"></span>Práctica, proyecto o tarea</span>
        <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-sm border border-dashed border-ink"></span>Empieza un reto</span>
        <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-sm bg-ink"></span>Cierre de un reto</span>
      </p>
    </section>

    <!-- En el móvil la cuadrícula solo marca los días: debajo va la lista del mes -->
    <section class="panel p-6 sm:hidden" aria-label="Este mes">
      ${delMes.length ? `<ul>${delMes.map((i) => fila(i, i.fecha < hoy)).join('')}</ul>` : '<p class="text-muted">Nada este mes.</p>'}
    </section>`
}
