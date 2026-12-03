// Gestión de clases (solo admin): crear grupos, elegir su tutor y asignar los profesores que dan clase en cada uno.
import { api } from '../api'
import { esc, html } from '../html'
import { navigate } from '../router'
import { usuario, type Usuario } from '../session'
import { avatar, confirmado, icono } from '../ui'

type Clase = {
  id: number; nombre: string; codigo: string; tutor: { id: number; nombre: string }
  profesores: { profesor: { id: number; nombre: string } }[]
  _count: { alumnos: number; asignaturas: number }
}

export async function adminClasesPage() {
  if (usuario()?.rol !== 'admin') return html(`<p class="panel p-6 font-medium">Solo los administradores pueden gestionar las clases.</p>`)

  const [clases, profesores] = await Promise.all([
    api<Clase[]>('/clases'),
    api<Usuario[]>('/admin/usuarios').then((us) => us.filter((u) => u.rol === 'profesor')),
  ])
  const opciones = (elegido?: number) => profesores.map((p) => `<option value="${p.id}" ${p.id === elegido ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')

  const el = html(`
    <div class="space-y-8">
      <header>
        <h1 class="font-display text-4xl font-extrabold tracking-tight">Clases</h1>
        <p class="mt-2 text-lg text-muted">Cada clase tiene un tutor, que acepta a los alumnos, y los profesores que dan clase en ella. Solo esos profesores pueden crear asignaturas y retos en la clase.</p>
      </header>
      <p data-msg role="status" class="font-medium empty:hidden"></p>

      <form data-nueva class="panel grid gap-4 p-6 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
        <h2 class="font-display text-xl font-extrabold sm:col-span-full">Nueva clase</h2>
        <label class="block font-semibold">Nombre<input name="nombre" required maxlength="60" class="campo" placeholder="1º DAW 2027/28"></label>
        <label class="block font-semibold">Tutor<select name="tutorId" required class="campo">${opciones()}</select></label>
        <button class="btn btn-primario">${icono('mas', 'size-4')}Crear clase</button>
      </form>

      ${clases.map((c) => `
        <section class="panel p-6" aria-labelledby="clase-${c.id}">
          <div class="flex flex-wrap items-start gap-x-6 gap-y-3">
            <div class="min-w-0 flex-1 basis-64">
              <h2 id="clase-${c.id}" class="font-display text-2xl font-extrabold">${esc(c.nombre)}</h2>
              <p class="mt-1 text-muted">${c._count.alumnos} alumnos · ${c._count.asignaturas} asignaturas · código <b class="font-mono text-ink">${esc(c.codigo)}</b></p>
            </div>
            <label class="font-semibold">Tutor<select data-tutor="${c.id}" class="campo mt-1 w-56">${opciones(c.tutor.id)}</select></label>
            <button data-borrar-clase="${c.id}" data-confirmar="¿Borrar con sus asignaturas y retos?" class="btn btn-texto self-end" aria-label="Borrar la clase ${esc(c.nombre)}">${icono('borrar', 'size-4')}</button>
          </div>
          <h3 class="mt-5 text-sm font-bold text-muted">Profesores</h3>
          <ul class="mt-2 flex flex-wrap gap-2">
            ${c.profesores.map(({ profesor: p }) => `
              <li class="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-2">
                ${avatar(p.nombre, 'size-7 text-xs')}<span class="font-medium">${esc(p.nombre)}</span>
                ${p.id === c.tutor.id ? '<span class="text-xs font-bold text-muted">tutor</span>' : `<button data-quitar="${c.id}:${p.id}" class="rounded-full p-1 text-muted hover:bg-ground hover:text-ink" aria-label="Quitar a ${esc(p.nombre)} de ${esc(c.nombre)}">${icono('borrar', 'size-3.5')}</button>`}
              </li>`).join('')}
          </ul>
          ${profesores.some((p) => !c.profesores.some((x) => x.profesor.id === p.id)) ? `
            <form data-asignar="${c.id}" class="mt-3 flex flex-wrap items-end gap-2">
              <label class="font-semibold">Añadir profesor<select name="profesorId" class="campo mt-1 w-56">${profesores.filter((p) => !c.profesores.some((x) => x.profesor.id === p.id)).map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></label>
              <button class="btn btn-secundario">${icono('mas', 'size-4')}Asignar</button>
            </form>` : ''}
        </section>`).join('')}
      ${!clases.length ? '<p class="panel p-6 text-muted">Todavía no hay clases. Crea la primera arriba.</p>' : ''}
    </div>`)

  const msg = el.querySelector<HTMLElement>('[data-msg]')!
  /** Hace la petición y vuelve a pintar la página; si falla, enseña el error. */
  const hacer = async (peticion: Promise<unknown>) => {
    try {
      await peticion
      navigate('/admin/clases')
    } catch (err) {
      msg.className = 'font-medium text-danger'
      msg.textContent = (err as Error).message
    }
  }

  el.addEventListener('submit', (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const datos = Object.fromEntries(new FormData(form))
    if (form.matches('[data-nueva]')) hacer(api('/clases', { method: 'POST', body: JSON.stringify(datos) }))
    else hacer(api(`/clases/${form.dataset.asignar}/profesores/${datos.profesorId}`, { method: 'PUT' }))
  })
  el.addEventListener('change', (e) => {
    const s = (e.target as Element).closest<HTMLSelectElement>('[data-tutor]')
    if (s) hacer(api(`/clases/${s.dataset.tutor}`, { method: 'PATCH', body: JSON.stringify({ tutorId: s.value }) }))
  })
  el.addEventListener('click', (e) => {
    const t = e.target as Element
    const quitar = t.closest<HTMLButtonElement>('[data-quitar]')
    if (quitar) {
      const [claseId, profesorId] = quitar.dataset.quitar!.split(':')
      return void hacer(api(`/clases/${claseId}/profesores/${profesorId}`, { method: 'DELETE' }))
    }
    const borrar = t.closest<HTMLButtonElement>('[data-borrar-clase]')
    if (borrar && confirmado(borrar)) hacer(api(`/clases/${borrar.dataset.borrarClase}`, { method: 'DELETE' }))
  })
  return el
}
