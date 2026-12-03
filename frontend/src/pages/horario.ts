// Horario: las horas de clase de la semana. El alumno ve el de su clase; el profesor, el suyo (en todas sus clases).
import { api } from '../api'
import { esc, html } from '../html'
import { navigate } from '../router'
import { usuario } from '../session'
import { chip, confirmado, icono } from '../ui'

export type Sesion = {
  id: number; dia: number; inicio: string; fin: string; aula: string | null
  asignatura: { id: number; nombre: string; profesorId: number; profesor: { nombre: string }; clase: { id: number; nombre: string } }
}

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes']
/** Fecha local "2026-12-07" (la del ordenador, no la de UTC). */
export const hoyLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** La última vez (hoy incluido) que tocó la clase de ese día de la semana (1 = lunes): para pasar lista. */
export const ultimaClase = (dia: number, hoy = new Date()) => hoyLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() - dia + 7) % 7)))
/** Si es tu clase (eres su profesor o admin): puedes pasar lista y editarla. */
const esMia = (s: Sesion) => usuario()?.rol === 'admin' || s.asignatura.profesorId === usuario()?.id
const ahora = () => {
  const d = new Date()
  return { dia: d.getDay(), hora: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
}

/** Lo que se dice de cada hora de clase: al alumno, quién la da; al profesor, a qué clase (y el aula). */
const detalle = (s: Sesion) =>
  [usuario()?.rol === 'alumno' ? s.asignatura.profesor.nombre : s.asignatura.clase.nombre, s.aula].filter(Boolean).map((t) => esc(t!)).join(' · ')

/** Las clases de hoy, con la que está pasando ahora y la siguiente marcadas. Si hoy no hay, dice cuándo es la próxima. */
export function clasesDeHoy(sesiones: Sesion[]) {
  const { dia, hora } = ahora()
  const hoy = sesiones.filter((s) => s.dia === dia)
  if (!hoy.length) {
    const proxima = sesiones.find((s) => s.dia > dia) ?? sesiones[0] // si no queda nada esta semana, el lunes
    return `<p class="mt-3 text-muted">Hoy no tienes clase.${proxima ? ` La próxima: el ${DIAS[proxima.dia - 1]} a las ${proxima.inicio}, ${esc(proxima.asignatura.nombre)}.` : ''}</p>`
  }
  const siguiente = hoy.find((s) => s.inicio > hora)
  return `
    <ol class="mt-3">
      ${hoy.map((s) => {
        const ya = s.fin <= hora
        const enCurso = s.inicio <= hora && hora < s.fin
        return `
        <li class="grid grid-cols-[92px_1fr_auto] items-center gap-x-4 border-t border-line py-3 first:border-0 ${ya ? 'text-muted' : ''}" ${enCurso ? 'aria-current="time"' : ''}>
          <span class="tabular font-semibold">${s.inicio}<span class="block text-sm font-normal text-muted">${s.fin}</span></span>
          <a href="/asignaturas/${s.asignatura.id}" class="min-w-0 hover:underline">
            <span class="flex items-center gap-2.5 font-semibold ${ya ? 'text-muted' : 'text-ink'}">${chip(s.asignatura)}<span class="truncate">${esc(s.asignatura.nombre)}</span></span>
            <span class="mt-0.5 block truncate pl-6 text-sm text-muted">${detalle(s)}</span>
          </a>
          <span class="flex flex-wrap items-center justify-end gap-2">
            ${enCurso ? '<span class="rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white">Ahora</span>' : s === siguiente ? '<span class="rounded-full border border-dashed border-ink px-2.5 py-1 text-xs font-bold">Siguiente</span>' : ''}
            ${esMia(s) ? `<a href="/horario/lista/${s.id}?fecha=${hoyLocal()}" class="text-sm font-semibold text-ink underline">Pasar lista</a>` : ''}
          </span>
        </li>`
      }).join('')}
    </ol>`
}

export async function horarioPage() {
  const u = usuario()!
  const editor = u.rol !== 'alumno'
  const el = html('<div class="space-y-8"></div>')
  type Asistencia = { asignatura: { id: number; nombre: string }; falta: number; retraso: number; justificada: number; dias: { fecha: string; inicio: string; tipo: string }[] }
  const [sesiones, asignaturas, asistencia] = await Promise.all([
    api<Sesion[]>('/horario'),
    editor ? api<{ id: number; nombre: string; profesor: { id: number }; clase: { nombre: string } }[]>('/asignaturas') : Promise.resolve([]),
    editor ? Promise.resolve([] as Asistencia[]) : api<Asistencia[]>('/asistencia'),
  ])
  const TIPO_FALTA: Record<string, string> = { falta: 'Falta', retraso: 'Retraso', justificada: 'Justificada' }
  const mias = asignaturas.filter((a) => u.rol === 'admin' || a.profesor.id === u.id)
  const { dia } = ahora()
  const puedeQuitar = (s: Sesion) => u.rol === 'admin' || s.asignatura.profesorId === u.id

  el.innerHTML = `
    <header>
      <h1 class="font-display text-4xl font-extrabold tracking-tight">Horario</h1>
      <p class="mt-2 text-lg text-muted">${u.rol === 'alumno' ? `El de tu clase${u.clase ? `, ${esc(u.clase.nombre)}` : ''}.` : 'Tus horas de clase en todos tus grupos.'}</p>
    </header>

    <section class="panel p-6" aria-labelledby="hoy">
      <h2 id="hoy" class="font-display text-xl font-extrabold first-letter:uppercase">${dia >= 1 && dia <= 5 ? `Hoy, ${DIAS[dia - 1]}` : 'Hoy'}</h2>
      ${clasesDeHoy(sesiones)}
    </section>

    <section class="panel p-4 sm:p-6" aria-labelledby="semana">
      <h2 id="semana" class="font-display text-xl font-extrabold">La semana</h2>
      ${sesiones.length ? `
        <div class="mt-4 grid gap-3 md:grid-cols-5">
          ${DIAS.map((nombre, i) => `
            <section aria-label="${nombre}" class="rounded-xl p-2 ${i + 1 === dia ? 'bg-lemon/40' : 'bg-[#f7f8fa]'}">
              <h3 class="px-1.5 pb-2 text-sm font-bold first-letter:uppercase ${i + 1 === dia ? 'text-ink' : 'text-muted'}">${nombre}${i + 1 === dia ? ' · hoy' : ''}</h3>
              <ul class="space-y-1.5">
                ${sesiones.filter((s) => s.dia === i + 1).map((s) => `
                  <li class="relative rounded-lg bg-white p-2.5 pr-8 shadow-[0_1px_0_#d9dde3]">
                    <p class="tabular text-xs font-semibold text-muted">${s.inicio}–${s.fin}</p>
                    <a href="/asignaturas/${s.asignatura.id}" class="mt-0.5 flex items-start gap-1.5 text-sm font-semibold leading-snug hover:underline">${chip(s.asignatura)}<span>${esc(s.asignatura.nombre)}</span></a>
                    <p class="mt-0.5 text-xs text-muted">${detalle(s)}</p>
                    ${esMia(s) ? `<a href="/horario/lista/${s.id}?fecha=${ultimaClase(s.dia)}" class="mt-1 inline-block text-xs font-semibold underline" aria-label="Pasar lista de ${esc(s.asignatura.nombre)} del ${nombre} a las ${s.inicio}">Pasar lista</a>` : ''}
                    ${editor && puedeQuitar(s) ? `<button data-quitar="${s.id}" data-confirmar="¿Quitar?" class="btn btn-texto absolute right-1 top-1 px-1.5 py-1 text-xs" aria-label="Quitar ${esc(s.asignatura.nombre)} del ${nombre} a las ${s.inicio}">${icono('borrar', 'size-3.5')}</button>` : ''}
                  </li>`).join('') || '<li class="px-1.5 text-sm text-muted">Sin clase</li>'}
              </ul>
            </section>`).join('')}
        </div>` : `<p class="mt-3 text-muted">${editor ? 'Todavía no hay horas de clase. Añade la primera aquí debajo.' : 'Tus profesores todavía no han puesto el horario.'}</p>`}
    </section>

    ${!editor ? `
      <section class="panel p-6" aria-labelledby="asistencia">
        <h2 id="asistencia" class="font-display text-xl font-extrabold">Tu asistencia</h2>
        ${asistencia.length ? `<ul class="mt-3">${asistencia.map((g) => `
          <li class="border-t border-line py-3 first:border-0">
            <details>
              <summary class="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1">
                <span class="flex min-w-0 flex-1 items-center gap-2.5 font-semibold">${chip(g.asignatura)}${esc(g.asignatura.nombre)}</span>
                <span class="text-sm ${g.falta ? 'font-semibold text-danger' : 'text-muted'}">${g.falta} ${g.falta === 1 ? 'falta' : 'faltas'}</span>
                <span class="text-sm text-muted">· ${g.retraso} ${g.retraso === 1 ? 'retraso' : 'retrasos'} · ${g.justificada} ${g.justificada === 1 ? 'justificada' : 'justificadas'}</span>
              </summary>
              <ul class="mt-2 space-y-1 pl-6 text-sm text-muted">${g.dias.map((d) => `<li><span class="first-letter:uppercase">${new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d.fecha}T12:00:00Z`))}</span>, ${d.inicio}: <b class="font-semibold text-ink">${TIPO_FALTA[d.tipo]}</b></li>`).join('')}</ul>
            </details>
          </li>`).join('')}</ul>` : '<p class="mt-2 text-muted">Ninguna falta ni retraso. Así se hace.</p>'}
      </section>` : ''}

    ${editor && mias.length ? `
      <form class="panel grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        <h2 class="font-display text-xl font-extrabold sm:col-span-full">Añadir una hora de clase</h2>
        <label class="block font-semibold">Asignatura<select name="asignaturaId" class="campo">${mias.map((a) => `<option value="${a.id}">${esc(a.nombre)} · ${esc(a.clase.nombre)}</option>`).join('')}</select></label>
        <label class="block font-semibold">Día<select name="dia" class="campo">${DIAS.map((d, i) => `<option value="${i + 1}">${d[0].toUpperCase() + d.slice(1)}</option>`).join('')}</select></label>
        <label class="block font-semibold">Empieza<input name="inicio" type="time" required value="08:30" class="campo tabular"></label>
        <label class="block font-semibold">Acaba<input name="fin" type="time" required value="09:25" class="campo tabular"></label>
        <label class="block font-semibold">Aula <span class="font-normal text-muted">(opcional)</span><input name="aula" maxlength="40" class="campo" placeholder="Aula 2.1"></label>
        <button class="btn btn-primario">${icono('mas', 'size-4')}Añadir</button>
        <p data-error role="alert" class="text-sm font-medium text-danger empty:hidden sm:col-span-full"></p>
      </form>` : ''}`

  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const { asignaturaId, ...datos } = Object.fromEntries(new FormData(form))
    try {
      await api(`/asignaturas/${asignaturaId}/sesiones`, { method: 'POST', body: JSON.stringify(datos) })
      navigate('/horario')
    } catch (err) {
      form.querySelector('[data-error]')!.textContent = (err as Error).message
    }
  })
  el.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-quitar]')
    if (!b || !confirmado(b)) return
    await api(`/sesiones/${b.dataset.quitar}`, { method: 'DELETE' })
    navigate('/horario')
  })
  return el
}
