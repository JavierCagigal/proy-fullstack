// Pasar lista de una hora de clase en un día concreto. Cada cambio se guarda al momento.
import { api } from '../api'
import { esc, html } from '../html'
import { type Params } from '../router'
import { avatar, chip, icono } from '../ui'
import { hoyLocal, type Sesion } from './horario'

type Tipo = 'falta' | 'retraso' | 'justificada'
type Lista = { sesion: Sesion; fecha: string; alumnos: { id: number; nombre: string; avatarUrl: string | null; tipo: Tipo | null }[] }

const OPCIONES: [Tipo | '', string][] = [['', 'Presente'], ['falta', 'Falta'], ['retraso', 'Retraso'], ['justificada', 'Justificada']]
/** "2026-12-07" ± días. */
const mover = (fecha: string, dias: number) => new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10)
const larga = (fecha: string) => new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${fecha}T12:00:00Z`))


export async function listaPage({ id }: Params) {
  const fecha = new URLSearchParams(location.search).get('fecha') ?? hoyLocal()
  let datos: Lista
  try {
    datos = await api<Lista>(`/sesiones/${id}/lista?fecha=${fecha}`)
  } catch (err) {
    return html(`<div class="space-y-4"><h1 class="font-display text-3xl font-extrabold">No se puede pasar lista</h1><p class="text-muted">${esc((err as Error).message)}</p><a href="/horario" class="font-semibold underline">Volver al horario</a></div>`)
  }
  const s = datos.sesion
  const resumen = () => {
    const n = (t: Tipo) => datos.alumnos.filter((a) => a.tipo === t).length
    return `${datos.alumnos.length} alumnos · <b class="text-ink">${n('falta')} ${n('falta') === 1 ? 'falta' : 'faltas'}</b> · ${n('retraso')} ${n('retraso') === 1 ? 'retraso' : 'retrasos'} · ${n('justificada')} ${n('justificada') === 1 ? 'justificada' : 'justificadas'}`
  }

  const el = html(`
    <div class="space-y-6">
      <a href="/horario" class="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><span class="rotate-180">${icono('flecha', 'size-4')}</span>Horario</a>
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-extrabold tracking-tight">Pasar lista</h1>
          <p class="mt-2 flex flex-wrap items-center gap-2 text-lg text-muted">${chip(s.asignatura)}<span><b class="font-semibold text-ink">${esc(s.asignatura.nombre)}</b> · ${esc(s.asignatura.clase.nombre)} · <span class="first-letter:uppercase">${larga(datos.fecha)}</span>, ${s.inicio}–${s.fin}</span></p>
        </div>
        <nav aria-label="Otras semanas" class="flex gap-2">
          <a href="/horario/lista/${id}?fecha=${mover(datos.fecha, -7)}" class="btn btn-secundario px-3 py-2 text-sm"><span class="rotate-180">${icono('flecha', 'size-4')}</span>Semana anterior</a>
          <a href="/horario/lista/${id}?fecha=${mover(datos.fecha, 7)}" class="btn btn-secundario px-3 py-2 text-sm">Semana siguiente${icono('flecha', 'size-4')}</a>
        </nav>
      </header>
      <p class="flex flex-wrap items-center gap-3 text-muted"><span data-resumen>${resumen()}</span><span data-estado role="status" class="text-sm font-semibold text-ok"></span></p>
      ${datos.alumnos.length ? `
        <ul class="panel divide-y divide-line">
          ${datos.alumnos.map((a) => `
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
              ${avatar(a.nombre, 'size-9 text-base', a.avatarUrl)}
              <span class="min-w-0 flex-1 basis-40 font-semibold">${esc(a.nombre)}</span>
              <div role="radiogroup" aria-label="Asistencia de ${esc(a.nombre)}" class="flex flex-wrap gap-1 rounded-full border border-line bg-white p-1 text-sm">
                ${OPCIONES.map(([t, l]) => `<button type="button" role="radio" data-alumno="${a.id}" data-tipo="${t}" aria-checked="${(a.tipo ?? '') === t}" class="rounded-full px-3 py-1 font-semibold text-muted hover:text-ink aria-checked:text-white ${t === 'falta' ? 'aria-checked:bg-danger' : t === '' ? 'aria-checked:bg-ok' : 'aria-checked:bg-ink'}">${l}</button>`).join('')}
              </div>
            </li>`).join('')}
        </ul>` : '<p class="panel p-6 text-muted">Esta clase todavía no tiene alumnos.</p>'}
    </div>`)

  el.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-alumno]')
    if (!b || b.getAttribute('aria-checked') === 'true') return
    const alumno = datos.alumnos.find((a) => a.id === Number(b.dataset.alumno))!
    const estado = el.querySelector('[data-estado]')!
    try {
      await api(`/sesiones/${id}/lista/${alumno.id}`, { method: 'PUT', body: JSON.stringify({ fecha: datos.fecha, tipo: b.dataset.tipo || null }) })
      alumno.tipo = (b.dataset.tipo || null) as Tipo | null
      b.parentElement!.querySelectorAll('[role=radio]').forEach((x) => x.setAttribute('aria-checked', String(x === b)))
      el.querySelector('[data-resumen]')!.innerHTML = resumen()
      estado.className = 'text-sm font-semibold text-ok'
      estado.textContent = 'Guardado'
    } catch (err) {
      estado.className = 'text-sm font-semibold text-danger'
      estado.textContent = (err as Error).message
    }
  })
  return el
}

