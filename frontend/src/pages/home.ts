import { api } from '../api'
import { esc, html } from '../html'
import { usuario } from '../session'
import { chip, cuando, fechaCorta, icono, nota, type Icono } from '../ui'
import { clasesDeHoy, type Sesion } from './horario'
import { panelIA } from './ia'
import type { Resumen } from './tareas'

type Asignatura = { id: number; nombre: string; curso: string }
type Panel = {
  proximas: { id: number; titulo: string; tipo: 'examen' | 'practica' | 'proyecto'; fecha: string; asignatura: Asignatura; tarea: { id: number } | null }[]
  retos: { id: number; titulo: string; fin: string; maxMiembros: number; _count: { equipos: number }; equipos: { nombre: string; _count: { miembros: number } }[] }[]
  recientes: { id: number; tipo: Icono; titulo: string; creadoEn: string; autor: { nombre: string }; tema: { asignatura: Asignatura } }[]
  solicitudes: number
}

const TIPO_EVALUACION = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto' }
const TIPO_RECURSO: Record<string, string> = { apunte: 'apunte', video: 'vídeo', enlace: 'enlace', proyecto: 'proyecto' }

// "Hoy": tus clases de hoy y lo próximo primero (PRODUCT.md, principio 1)
export async function homePage() {
  const [panel, sesiones, todas] = await Promise.all([api<Panel>('/panel'), api<Sesion[]>('/horario'), api<Resumen[]>('/tareas')])
  // Tareas con el plazo abierto; al alumno, solo las que le quedan por entregar
  const alumno = usuario()!.rol === 'alumno'
  const abiertas = todas.filter((t) => new Date(t.entregaHasta) >= new Date())
  const tareas = alumno ? abiertas.filter((t) => !t.entregadoEn) : abiertas
  const hoy = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric' }).format(new Date())
  const reto = panel.retos[0]

  const el = html(`
    <div class="space-y-8">
      <header>
        <h1 class="font-display text-4xl font-extrabold tracking-tight lg:text-[44px]">Hoy, ${hoy}</h1>
        <p class="mt-2 text-lg text-muted">${resumen(panel, sesiones, alumno ? tareas.length : 0)}</p>
      </header>

      <!-- En el móvil las dos columnas se deshacen (contents) para que «Por entregar» suba justo debajo de las clases -->
      <div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="max-lg:contents lg:space-y-6">
        <section class="panel p-6 max-lg:order-first" aria-labelledby="clases-hoy">
          <div class="flex items-baseline justify-between gap-4"><h2 id="clases-hoy" class="font-display text-xl font-extrabold">Tus clases de hoy</h2><a href="/horario" class="text-sm font-semibold text-muted hover:text-ink">Toda la semana</a></div>
          ${sesiones.length ? clasesDeHoy(sesiones) : `<p class="mt-3 text-muted">${usuario()!.rol === 'alumno' ? 'Tus profesores todavía no han puesto el horario.' : 'Aún no tienes horario. Añade tus horas de clase en <a href="/horario" class="font-semibold text-ink underline">Horario</a>.'}</p>`}
        </section>

        <div data-asistente></div>

        <section class="panel p-6" aria-labelledby="proximo">
          <div class="flex items-baseline justify-between gap-4"><h2 id="proximo" class="font-display text-xl font-extrabold">Lo próximo</h2><a href="/calendario" class="text-sm font-semibold text-muted hover:text-ink">Calendario</a></div>
          ${panel.proximas.length ? `
            <ul class="mt-3">
              ${panel.proximas.map((e) => `
                <li class="grid grid-cols-[84px_1fr] items-center gap-x-4 gap-y-1.5 border-t sm:grid-cols-[104px_1fr_auto] border-line py-3.5 first:border-0">
                  <time datetime="${e.fecha}" class="font-semibold">${fechaCorta(e.fecha)}<span class="block text-sm font-normal text-muted">${cuando(e.fecha)}</span></time>
                  <a href="${e.tarea ? `/asignaturas/${e.asignatura.id}/tareas/${e.tarea.id}` : `/asignaturas/${e.asignatura.id}`}" class="flex min-w-0 items-center gap-2.5 hover:underline">${chip(e.asignatura)}<span class="sm:truncate">${esc(e.titulo)}</span></a>
                  <span class="col-start-2 justify-self-start rounded-full px-2.5 py-1 text-xs font-bold sm:col-start-auto ${e.tipo === 'examen' ? 'bg-danger-soft text-danger' : 'bg-[#f1f2f5] text-muted'}">${TIPO_EVALUACION[e.tipo]}</span>
                </li>`).join('')}
            </ul>` : '<p class="mt-3 text-muted">Nada en el horizonte. Buen momento para adelantar el proyecto.</p>'}

          <h2 class="mt-8 font-display text-xl font-extrabold">Últimos recursos</h2>
          ${panel.recientes.length ? `
            <ul class="mt-3">
              ${panel.recientes.map((r) => `
                <li class="border-t border-line first:border-0">
                  <a href="/asignaturas/${r.tema.asignatura.id}#recurso-${r.id}" class="flex items-center gap-3 py-3 hover:underline">
                    ${chip(r.tema.asignatura)}<span class="text-muted">${icono(r.tipo)}</span>
                    <span class="min-w-0 sm:truncate"><b class="font-semibold">${esc(r.titulo)}</b> <span class="text-muted">· ${TIPO_RECURSO[r.tipo]}</span></span>
                    <span class="ml-auto hidden shrink-0 text-sm text-muted sm:block">${esc(r.autor.nombre.split(' ')[0])} · ${cuando(r.creadoEn)}</span>
                  </a>
                </li>`).join('')}
            </ul>` : '<p class="mt-3 text-muted">Todavía no hay recursos publicados.</p>'}
        </section>
        </div>

        <aside class="max-lg:contents lg:space-y-6">
          ${abiertas.length ? panelTareas(tareas, alumno) : ''}
          ${panel.solicitudes ? `
            <section class="panel p-6" aria-labelledby="solicitudes">
              <h2 id="solicitudes" class="font-display text-xl font-extrabold">${panel.solicitudes === 1 ? '1 alumno quiere' : `${panel.solicitudes} alumnos quieren`} entrar en tu clase</h2>
              <p class="mt-2 text-muted">Hasta que los aceptes no ven nada.</p>
              <a href="/clase" class="btn btn-primario mt-4 w-full">${icono('check', 'size-4')}Revisar solicitudes</a>
            </section>` : ''}
          ${reto ? retoActivo(reto) : `
            <section class="panel p-6">
              <h2 class="font-display text-xl font-extrabold">Retos</h2>
              <p class="mt-2 text-muted">No hay ningún reto abierto ahora mismo.</p>
            </section>`}
        </aside>
      </div>
    </div>`)
  el.querySelector('[data-asistente]')!.replaceWith(panelIA()) // el asistente general, con tu agenda
  return el
}

function resumen({ proximas, retos }: Panel, sesiones: Sesion[], porEntregar: number) {
  const partes: string[] = []
  // Lo primero, la siguiente clase de hoy
  const d = new Date()
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const deHoy = sesiones.filter((s) => s.dia === d.getDay())
  const siguiente = deHoy.find((s) => s.fin > hora)
  if (siguiente) partes.push(siguiente.inicio <= hora ? `ahora tienes ${siguiente.asignatura.nombre}` : `tu siguiente clase es ${siguiente.asignatura.nombre} a las ${siguiente.inicio}`)
  else if (deHoy.length) partes.push('ya has terminado las clases de hoy')
  const examen = proximas.find((e) => e.tipo === 'examen')
  if (examen) partes.push(`${partes.length ? 'hay' : 'tienes'} un examen ${cuando(examen.fecha)}`)
  else if (proximas[0]) partes.push(`tu próxima entrega es ${cuando(proximas[0].fecha)}`)
  if (porEntregar) partes.push(`te ${porEntregar === 1 ? 'queda 1 tarea' : `quedan ${porEntregar} tareas`} por entregar`)
  if (retos[0]) partes.push(`hay un reto abierto que acaba ${cuando(retos[0].fin)}`)
  const u = usuario()!
  if (!partes.length) return `Todo tranquilo, ${esc(u.nombre.split(' ')[0])}.`
  const frase = esc(partes.length > 2 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join(' y '))
  return `${frase[0].toUpperCase()}${frase.slice(1)}.`
}

/** Tareas con el plazo abierto: al alumno, lo que le queda por entregar (lo de menos de un día, en rojo); al profesor, cuántas entregas lleva. */
function panelTareas(tareas: Resumen[], alumno: boolean) {
  return `
    <section class="panel p-6 max-lg:order-first" aria-labelledby="tareas-hoy">
      <h2 id="tareas-hoy" class="font-display text-xl font-extrabold">${alumno ? 'Por entregar' : 'Tus tareas abiertas'}</h2>
      ${tareas.length ? `
        <ul class="mt-2">
          ${tareas.slice(0, 5).map((t) => {
            const urge = alumno && new Date(t.entregaHasta).getTime() - Date.now() < 86_400_000
            return `
            <li class="border-t border-line first:border-0">
              <a href="/asignaturas/${t.asignatura.id}/tareas/${t.id}" class="group flex items-start gap-2.5 py-3">
                <span class="mt-1.5">${chip(t.asignatura)}</span>
                <span class="min-w-0 flex-1">
                  <b class="block font-semibold group-hover:underline">${esc(t.titulo)}</b>
                  <span class="text-sm ${urge ? 'font-semibold text-danger' : 'text-muted'}">Entrega ${cuando(t.entregaHasta)} · ${fechaCorta(t.entregaHasta)}${t.peso !== null ? ` · ${nota(t.peso)} %` : ''}</span>
                </span>
                ${alumno ? '' : `<span class="tabular shrink-0 text-sm text-muted"><b class="font-display text-lg font-extrabold text-ink">${t.entregadas}</b> ${t.entregadas === 1 ? 'entrega' : 'entregas'}</span>`}
              </a>
            </li>`
          }).join('')}
        </ul>
        ${tareas.length > 5 ? `<p class="mt-1 text-sm text-muted">Y ${tareas.length - 5} más en tus asignaturas.</p>` : ''}`
      : '<p class="mt-2 flex items-center gap-2 font-semibold text-ok">' + icono('check', 'size-4') + 'Lo tienes todo entregado.</p>'}
    </section>`
}

function retoActivo(reto: Panel['retos'][number]) {
  const ms = new Date(reto.fin).getTime() - Date.now()
  const dias = Math.floor(ms / 86_400_000)
  const horas = Math.floor((ms % 86_400_000) / 3_600_000)
  const minutos = Math.floor((ms % 3_600_000) / 60_000)
  // Con menos de un día, horas y minutos (un "0 días" no dice nada)
  const tiempo: [number, string][] = dias > 0
    ? [[dias, dias === 1 ? 'día' : 'días'], [horas, horas === 1 ? 'hora' : 'horas']]
    : [[horas, horas === 1 ? 'hora' : 'horas'], [minutos, minutos === 1 ? 'minuto' : 'minutos']]
  const equipo = reto.equipos[0]
  return `
    <section class="relative rounded-[14px] bg-ink p-6 text-white" aria-labelledby="reto">
      ${equipo ? '<span class="sticker absolute -top-3.5 right-5 rotate-6 bg-mint px-3 py-1.5 text-sm">¡Estás dentro!</span>' : ''}
      <h2 id="reto" class="font-display text-2xl font-extrabold leading-tight"><a href="/retos/${reto.id}" class="hover:underline">${esc(reto.titulo)}</a></h2>
      <p class="mt-2 font-semibold text-lemon">Abierto hasta el ${fechaCorta(reto.fin)}</p>
      <p class="mt-1 text-rail-text">${equipo ? `Tu equipo: <b class="text-white">${esc(equipo.nombre)}</b> · ${equipo._count.miembros}/${reto.maxMiembros}` : 'Todavía no tienes equipo.'}</p>
      <dl class="mt-5 grid grid-cols-3 gap-2.5 text-center">
        ${[...tiempo, [reto._count.equipos, 'equipos']].map(([n, l]) => `
          <div class="flex flex-col-reverse rounded-[10px] bg-rail py-2.5"><dt class="text-xs text-rail-muted">${l}</dt><dd class="tabular font-display text-2xl font-extrabold">${n}</dd></div>`).join('')}
      </dl>
      <a href="/retos/${reto.id}" class="btn mt-5 w-full bg-white text-ink hover:bg-ground">${equipo ? 'Ir a tu equipo' : 'Ver el reto y unirme'}</a>
    </section>`
}
