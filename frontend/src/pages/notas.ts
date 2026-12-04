import { api } from '../api'
import { esc, html } from '../html'
import { usuario } from '../session'
import { confirmado, fechaCorta, fechaLocal, icono, nota, pegatina } from '../ui'

type Tipo = 'examen' | 'practica' | 'proyecto'
type Evaluacion = { id: number; titulo: string; tipo: Tipo; fecha: string; peso: number }
const TIPO: Record<Tipo, string> = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto' }

/** Media de las notas puestas, cada una por su % (la misma regla que el backend). */
function media(items: { nota: number | null; peso: number }[]) {
  const puestas = items.filter((i) => i.nota !== null)
  const pesos = puestas.reduce((s, i) => s + i.peso, 0)
  return pesos ? puestas.reduce((s, i) => s + i.nota! * i.peso, 0) / pesos : null
}

const pct = (n: number) => `${nota(n)} %`
/** Lo que aporta una nota a la final: un 8 en algo que vale el 30 % son 2,4 puntos. */
const aporta = (e: { nota: number | null; peso: number }) => (e.nota === null ? null : (e.nota * e.peso) / 100)

export const notasPage = () => (usuario()!.rol === 'alumno' ? misNotas() : cuaderno())

// ── Alumno: sus notas ──────────────────────────────────────────────────────

type MisNotas = { id: number; nombre: string; media: number | null; evaluaciones: (Evaluacion & { nota: number | null; comentario: string | null })[] }[]

async function misNotas() {
  const asignaturas = await api<MisNotas>('/notas')
  return html(`
    <div class="space-y-8">
      <header>
        <h1 class="font-display text-4xl font-extrabold tracking-tight">Mis notas</h1>
        <p class="mt-2 text-lg text-muted">Solo tú ves estas notas. Cada evaluación vale un % de la nota final: un 8 en algo que vale el 30 % te aporta 2,4 puntos.</p>
      </header>
      ${asignaturas.length ? asignaturas.map((a) => {
        const evaluado = a.evaluaciones.filter((e) => e.nota !== null).reduce((s, e) => s + e.peso, 0)
        const puntos = a.evaluaciones.reduce((s, e) => s + (aporta(e) ?? 0), 0)
        const vale = a.evaluaciones.reduce((s, e) => s + e.peso, 0)
        const completa = evaluado >= 99.99
        return `
        <section class="panel p-6" aria-labelledby="asig-${a.id}">
          <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
            ${pegatina(a)}
            <h2 id="asig-${a.id}" class="min-w-0 flex-1 font-display text-xl font-extrabold">${esc(a.nombre)}</h2>
            <div class="text-right">
              <p class="text-muted">${completa ? 'Nota final' : 'Media'} <b class="tabular ml-1 font-display text-2xl font-extrabold text-ink">${a.media === null ? '—' : nota(a.media)}</b></p>
              ${a.media !== null && !completa ? `<p class="text-sm text-muted">Con el ${pct(evaluado)} evaluado llevas ${nota(Math.round(puntos * 100) / 100)} de ${nota(evaluado / 10)} puntos</p>` : ''}
            </div>
          </div>
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-left">
              <thead class="text-sm text-muted"><tr><th class="py-2 pr-4 font-semibold">Evaluación</th><th class="py-2 pr-4 font-semibold">Fecha</th><th class="py-2 pr-4 text-right font-semibold">Vale</th><th class="py-2 pr-4 text-right font-semibold">Nota</th><th class="py-2 text-right font-semibold">Aporta</th></tr></thead>
              <tbody>
                ${a.evaluaciones.map((e) => `
                  <tr class="border-t border-line align-top">
                    <td class="py-3 pr-4"><span class="font-semibold">${esc(e.titulo)}</span> <span class="text-muted">· ${TIPO[e.tipo]}</span>${e.comentario ? `<p class="mt-1 text-sm text-muted">«${esc(e.comentario)}»</p>` : ''}</td>
                    <td class="whitespace-nowrap py-3 pr-4 text-muted">${fechaCorta(e.fecha)}</td>
                    <td class="tabular whitespace-nowrap py-3 pr-4 text-right text-muted">${pct(e.peso)}</td>
                    <td class="tabular py-3 pr-4 text-right font-display text-lg font-extrabold ${e.nota !== null && e.nota < 5 ? 'text-danger' : ''}">${e.nota === null ? '<span class="font-sans text-sm font-medium text-muted">Sin nota</span>' : nota(e.nota)}</td>
                    <td class="tabular whitespace-nowrap py-3 text-right font-semibold">${aporta(e) === null ? '<span class="font-normal text-muted">—</span>' : `${nota(Math.round(aporta(e)! * 100) / 100)} <span class="font-normal text-muted">de ${nota(e.peso / 10)}</span>`}</td>
                  </tr>`).join('')}
              </tbody>
              <tfoot class="border-t-2 border-ink">
                <tr>
                  <th scope="row" colspan="2" class="py-3 pr-4 font-semibold">Total</th>
                  <td class="tabular py-3 pr-4 text-right font-semibold ${Math.abs(vale - 100) > 0.01 ? 'text-muted' : ''}">${pct(vale)}</td>
                  <td></td>
                  <td class="tabular whitespace-nowrap py-3 text-right font-display text-lg font-extrabold">${evaluado ? `${nota(Math.round(puntos * 100) / 100)} <span class="font-sans text-sm font-normal text-muted">de 10</span>` : '<span class="font-sans text-sm font-medium text-muted">—</span>'}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          ${Math.abs(vale - 100) > 0.01 ? `<p class="mt-3 text-sm text-muted">Tu profesor aún no ha repartido el ${pct(100 - vale)} restante de la nota.</p>` : ''}
        </section>`
      }).join('') : '<p class="panel p-6 text-muted">Aún no hay evaluaciones en tus asignaturas.</p>'}
    </div>`)
}

// ── Profesor y admin: cuaderno de notas de una asignatura ──────────────────

type Cuaderno = {
  asignatura: { id: number; nombre: string }
  evaluaciones: Evaluacion[]
  alumnos: { id: number; nombre: string }[]
  notas: { evaluacionId: number; alumnoId: number; nota: number; comentario: string | null }[]
}

async function cuaderno() {
  const u = usuario()!
  const todas = await api<{ id: number; nombre: string; profesor: { id: number } }[]>('/asignaturas')
  const mias = todas.filter((a) => u.rol === 'admin' || a.profesor.id === u.id)
  const el = html(`<div class="space-y-8"></div>`)
  if (!mias.length) {
    el.append(html(`<p class="panel p-6 text-muted">No tienes asignaturas. Crea una en <a href="/asignaturas" class="font-semibold underline">Asignaturas</a>.</p>`))
    return el
  }
  let actual = Number(new URLSearchParams(location.search).get('asignatura')) || mias[0].id
  if (!mias.some((a) => a.id === actual)) actual = mias[0].id

  async function pintar() {
    const c = await api<Cuaderno>(`/asignaturas/${actual}/notas`)
    const valor = (e: number, a: number) => c.notas.find((n) => n.evaluacionId === e && n.alumnoId === a)?.nota ?? null
    el.innerHTML = `
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-extrabold tracking-tight">Notas</h1>
          <p class="mt-2 text-lg text-muted">Escribe o corrige la nota y sal de la casilla: se guarda sola. Cada evaluación vale un % de la nota final.</p>
        </div>
        <label class="font-semibold">Asignatura
          <select data-asignatura class="campo w-72 max-w-full">${mias.map((a) => `<option value="${a.id}" ${a.id === actual ? 'selected' : ''}>${esc(a.nombre)}</option>`).join('')}</select>
        </label>
      </header>

      <section class="panel p-6" aria-labelledby="titulo-cuaderno">
        <div class="flex flex-wrap items-center gap-4">
          ${pegatina(c.asignatura)}
          <h2 id="titulo-cuaderno" class="font-display text-xl font-extrabold">${esc(c.asignatura.nombre)}</h2>
          <p data-estado role="status" class="ml-auto text-sm font-medium text-muted"></p>
        </div>
        <p class="mt-2 text-sm ${Math.abs(repartido(c) - 100) > 0.01 ? 'font-medium text-ink' : 'text-muted'}">Has repartido el ${pct(repartido(c))} de la nota${repartido(c) < 99.99 ? `: queda un ${pct(100 - repartido(c))} por asignar` : '.'}</p>
        ${c.evaluaciones.length ? `
          <div class="mt-4 overflow-x-auto">
            <table class="w-full text-left">
              <thead class="align-bottom text-sm">
                <tr>
                  <th class="py-2 pr-4 font-semibold text-muted">Alumno</th>
                  ${c.evaluaciones.map((e) => `
                    <th class="min-w-28 px-2 py-2 font-semibold">
                      <span class="block">${esc(e.titulo)}</span>
                      <span class="block font-normal text-muted">${fechaCorta(e.fecha)} · ${pct(e.peso)}</span>
                      <span class="-ml-2 mt-1 flex">
                        <button data-editar-eval="${e.id}" class="btn btn-texto px-2 py-1 text-xs" aria-label="Editar la evaluación ${esc(e.titulo)}">${icono('editar', 'size-3.5')}</button>
                        <button data-borrar-eval="${e.id}" data-confirmar="¿Borrar?" class="btn btn-texto px-2 py-1 text-xs" aria-label="Borrar la evaluación ${esc(e.titulo)} y sus notas">${icono('borrar', 'size-3.5')}</button>
                      </span>
                    </th>`).join('')}
                  <th class="py-2 pl-2 text-right font-semibold text-muted">Media</th>
                </tr>
              </thead>
              <tbody>
                ${c.alumnos.map((a) => `
                  <tr class="border-t border-line">
                    <th scope="row" class="py-2 pr-4 font-semibold">${esc(a.nombre)}</th>
                    ${c.evaluaciones.map((e) => `
                      <td class="px-2 py-2"><input type="number" min="0" max="10" step="0.1" inputmode="decimal" value="${valor(e.id, a.id) ?? ''}" data-eval="${e.id}" data-alumno="${a.id}" aria-label="Nota de ${esc(a.nombre)} en ${esc(e.titulo)}" class="campo tabular mt-0 w-20 py-1.5 text-right"></td>`).join('')}
                    <td data-media="${a.id}" class="tabular py-2 pl-2 text-right font-display text-lg font-extrabold">${fmtMedia(c, a.id)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : '<p class="mt-4 text-muted">Esta asignatura aún no tiene evaluaciones. Crea la primera aquí debajo.</p>'}
      </section>

      ${formulario(c)}`
    datos = c
  }

  /** El formulario de abajo: crea una evaluación nueva o, con `e`, corrige esa (nombre, tipo, fecha o %). */
  const formulario = (c: Cuaderno, e?: Evaluacion) => {
    const libre = 100 - repartido(c) + (e?.peso ?? 0) // lo que puede valer sin pasar del 100 %
    return `
      <form data-nueva ${e ? `data-editando="${e.id}"` : ''} class="panel grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_100px_auto] lg:items-end">
        <h2 class="font-display text-xl font-extrabold sm:col-span-full">${e ? `Editar «${esc(e.titulo)}»` : 'Nueva evaluación'}</h2>
        <label class="block font-semibold">Título<input name="titulo" required value="${esc(e?.titulo ?? '')}" class="campo" placeholder="Examen T3"></label>
        <label class="block font-semibold">Tipo<select name="tipo" class="campo">${Object.entries(TIPO).map(([v, l]) => `<option value="${v}" ${v === e?.tipo ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="block font-semibold">Fecha<input name="fecha" type="datetime-local" required value="${e ? fechaLocal(new Date(e.fecha)) : `${fechaLocal(new Date(Date.now() + 7 * 86_400_000)).slice(0, 11)}09:00`}" class="campo"></label>
        <label class="block font-semibold">Vale (%)<input name="peso" type="number" required min="0.1" max="${Math.max(0.1, libre)}" step="0.1" value="${e ? e.peso : libre > 0 ? nota(libre).replace(',', '.') : ''}" class="campo tabular"></label>
        <div class="flex gap-2 ${e ? 'sm:col-span-full' : ''}">
          <button class="btn btn-primario">${e ? `${icono('check', 'size-4')}Guardar cambios` : `${icono('mas', 'size-4')}Añadir`}</button>
          ${e ? '<button type="button" data-cancelar class="btn btn-secundario">Cancelar</button>' : ''}
        </div>
        <p data-error role="alert" class="text-sm font-medium text-danger empty:hidden sm:col-span-full"></p>
      </form>`
  }
  let datos: Cuaderno
  const repartido = (c: Cuaderno) => Math.round(c.evaluaciones.reduce((s, e) => s + e.peso, 0) * 100) / 100
  const fmtMedia = (c: Cuaderno, alumnoId: number) => {
    const m = media(c.evaluaciones.map((e) => ({ peso: e.peso, nota: c.notas.find((n) => n.evaluacionId === e.id && n.alumnoId === alumnoId)?.nota ?? null })))
    return m === null ? '<span class="font-sans text-sm font-medium text-muted">—</span>' : nota(Math.round(m * 100) / 100)
  }

  await pintar()

  el.addEventListener('change', async (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement
    if (t.matches('[data-asignatura]')) {
      if (Number(t.value) === actual) return
      actual = Number(t.value)
      history.replaceState(null, '', `/notas?asignatura=${actual}`)
      return pintar()
    }
    if (!t.matches('[data-eval]')) return
    const estado = el.querySelector<HTMLElement>('[data-estado]')!
    const [evaluacionId, alumnoId] = [Number(t.dataset.eval), Number(t.dataset.alumno)]
    try {
      if (t.value === '') {
        await api(`/evaluaciones/${evaluacionId}/notas/${alumnoId}`, { method: 'PUT', body: JSON.stringify({ nota: '' }) })
        datos.notas = datos.notas.filter((n) => !(n.evaluacionId === evaluacionId && n.alumnoId === alumnoId))
      } else {
        const n = await api<Cuaderno['notas'][number]>(`/evaluaciones/${evaluacionId}/notas/${alumnoId}`, { method: 'PUT', body: JSON.stringify({ nota: Number(t.value) }) })
        datos.notas = [...datos.notas.filter((x) => !(x.evaluacionId === evaluacionId && x.alumnoId === alumnoId)), n]
      }
      el.querySelector(`[data-media="${alumnoId}"]`)!.innerHTML = fmtMedia(datos, alumnoId)
      t.removeAttribute('aria-invalid')
      estado.className = 'ml-auto text-sm font-medium text-ok'
      estado.textContent = 'Guardado'
    } catch (err) {
      t.setAttribute('aria-invalid', 'true')
      estado.className = 'ml-auto text-sm font-medium text-danger'
      estado.textContent = (err as Error).message
    }
  })

  el.addEventListener('click', async (e) => {
    const t = e.target as Element
    const editar = t.closest<HTMLButtonElement>('[data-editar-eval]')
    if (editar || t.closest('[data-cancelar]')) {
      const ev = editar ? datos.evaluaciones.find((x) => x.id === Number(editar.dataset.editarEval)) : undefined
      const form = el.querySelector('form[data-nueva]')!
      form.outerHTML = formulario(datos, ev)
      if (ev) el.querySelector<HTMLInputElement>('form[data-nueva] [name=titulo]')!.focus()
      return
    }
    const b = t.closest<HTMLButtonElement>('[data-borrar-eval]')
    if (!b || !confirmado(b)) return
    await api(`/evaluaciones/${b.dataset.borrarEval}`, { method: 'DELETE' })
    await pintar()
  })

  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const f = Object.fromEntries(new FormData(form))
    try {
      const body = JSON.stringify({ ...f, fecha: new Date(String(f.fecha)).toISOString() })
      if (form.dataset.editando) await api(`/evaluaciones/${form.dataset.editando}`, { method: 'PATCH', body })
      else await api(`/asignaturas/${actual}/evaluaciones`, { method: 'POST', body })
      await pintar()
    } catch (err) {
      form.querySelector('[data-error]')!.textContent = (err as Error).message
    }
  })

  return el
}
