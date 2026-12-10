// Tareas de una asignatura: la lista (dentro de la asignatura) y la página de cada tarea, con su entrega y su nota.
import { api } from '../api'
import { esc, html } from '../html'
import { markdown } from '../markdown'
import { navigate, type Params } from '../router'
import { usuario } from '../session'
import { ACEPTA, chip, confirmado, cuando, fechaHora, fechaLocal, icono, MAX_BYTES, nota, tamano } from '../ui'

type Tipo = 'practica' | 'examen' | 'proyecto'
type Persona = { id: number; nombre: string }
export type Resumen = {
  id: number; titulo: string; entregaHasta: string; maxMiembros: number; asignatura: { id: number; nombre: string }
  peso: number | null; entregadas: number; entregadoEn: string | null
}
type Entrega = {
  id: number; url: string | null; archivoNombre: string | null; archivoBytes: number | null; entregadoEn: string | null
  miembros: Persona[]; nota: number | null; comentario: string | null
}
type Tarea = {
  id: number; titulo: string; descripcionMd: string; entregaHasta: string; maxMiembros: number; abierta: boolean
  asignatura: { id: number; nombre: string }; evaluacion: { peso: number; tipo: Tipo } | null; editable: boolean
  archivos: { id: number; nombre: string; bytes: number }[]
  miEntrega: Entrega | null
  grupos: { id: number; miembros: Persona[]; entregado: boolean }[]
  entregas?: Entrega[]; sinEntrega?: Persona[]
}

const TIPOS: [Tipo, string][] = [['practica', 'Práctica'], ['examen', 'Examen'], ['proyecto', 'Proyecto']]
const NOMBRE_TIPO = Object.fromEntries(TIPOS) as Record<Tipo, string>
const grupo = (n: number) => (n > 1 ? `En grupos de hasta ${n}` : 'Individual')
const nombres = (p: Persona[]) => p.map((x) => esc(x.nombre)).join(', ')

/** El navegador sube el archivo directamente a Supabase con la URL firmada que da la API (no pasa por Vercel). */
async function subir(uploadUrl: string, archivo: File) {
  const res = await fetch(uploadUrl, { method: 'PUT', body: archivo, headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'x-upsert': 'true' } })
  if (!res.ok) throw new Error(`No se pudo subir ${archivo.name}. Vuelve a intentarlo.`)
}
function comprobarTamano(archivos: File[]) {
  const grande = archivos.find((a) => a.size > MAX_BYTES)
  if (grande) throw new Error(`${grande.name} pesa más de 20 MB`)
}

// ── Formulario (crear y editar) ────────────────────────────────────────────

function formTarea(t?: Tarea) {
  const ev = t?.evaluacion
  return `
    <form data-tarea-form ${t ? `data-id="${t.id}"` : ''} class="group space-y-5 ${t ? 'panel p-6' : 'mt-4 rounded-xl bg-[#f5f6f8] p-5'}">
      ${t ? '<h2 class="font-display text-xl font-extrabold">Editar tarea</h2>' : ''}
      <label class="block font-semibold">Título<input name="titulo" required value="${esc(t?.titulo ?? '')}" class="campo" placeholder="Práctica: consumir una API con fetch"></label>
      <label class="block font-semibold">Enunciado <span class="font-normal text-muted">(Markdown: ## títulos, **negrita**, \`código\`, listas)</span>
        <textarea name="descripcionMd" rows="5" class="campo font-mono text-sm">${esc(t?.descripcionMd ?? '')}</textarea>
      </label>
      <div class="grid gap-5 sm:grid-cols-2">
        <label class="block font-semibold">Fecha límite de entrega<input name="entregaHasta" type="datetime-local" required value="${t ? fechaLocal(new Date(t.entregaHasta)) : ''}" class="campo"></label>
        <div>
          <label class="flex cursor-pointer items-center gap-2.5 font-semibold sm:mt-8"><input type="checkbox" name="enGrupo" ${t && t.maxMiembros > 1 ? 'checked' : ''} class="size-4 accent-ink">Se hace en grupo</label>
          <label class="mt-3 hidden font-semibold group-has-[[name=enGrupo]:checked]:block">Personas por grupo (máximo)<input name="maxMiembros" type="number" min="2" max="10" value="${t && t.maxMiembros > 1 ? t.maxMiembros : 3}" class="campo"></label>
        </div>
      </div>
      <div>
        <label class="flex cursor-pointer items-center gap-2.5 font-semibold"><input type="checkbox" name="cuenta" ${!t || ev ? 'checked' : ''} class="size-4 accent-ink">Cuenta para nota</label>
        <fieldset data-nota ${t && !ev ? 'disabled' : ''} class="mt-3 hidden gap-5 group-has-[[name=cuenta]:checked]:grid sm:grid-cols-2">
          <label class="block font-semibold">Tipo
            <select name="tipo" class="campo">${TIPOS.map(([v, l]) => `<option value="${v}" ${(ev?.tipo ?? 'practica') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </label>
          <label class="block font-semibold">Vale (% de la nota final)<input name="peso" type="number" min="1" max="100" step="any" value="${ev?.peso ?? ''}" class="campo" placeholder="20"></label>
          <p class="text-sm text-muted sm:col-span-2">Sale como una columna más del cuaderno de notas. La nota que pongas a cada entrega llega allí sola, la misma para todo el grupo.</p>
        </fieldset>
        ${ev ? '<p class="mt-2 hidden text-sm font-medium text-danger group-has-[[name=cuenta]:not(:checked)]:block">Si deja de contar, su columna y sus notas se borran del cuaderno.</p>' : ''}
      </div>
      <label class="block font-semibold">${t?.archivos.length ? 'Añadir archivos' : 'Archivos'} <span class="font-normal text-muted">(opcional: plantillas, PDF, ZIP o código; máx. 20 MB cada uno)</span>
        <input name="archivos" type="file" multiple accept="${ACEPTA}" class="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:font-semibold file:text-white">
      </label>
      <p data-error role="alert" class="text-sm font-medium text-danger empty:hidden"></p>
      <div class="flex gap-2">
        <button class="btn btn-primario">${t ? 'Guardar cambios' : 'Publicar tarea'}</button>
        <button type="button" data-cancelar class="btn btn-texto">Cancelar</button>
      </div>
    </form>`
}

// Si no cuenta para nota, su % y su tipo se desactivan: el navegador no los valida (un 0 escondido bloqueaba el envío sin decir nada).
document.addEventListener('change', (e) => {
  const c = e.target as HTMLInputElement
  if (c.name === 'cuenta' && c.form?.matches('[data-tarea-form]')) c.form.querySelector<HTMLFieldSetElement>('[data-nota]')!.disabled = !c.checked
})

/** Guarda la tarea (nueva o editada) y sube sus archivos. Devuelve su id. */
async function guardarTarea(form: HTMLFormElement, asignaturaId: number | string, aviso: (t: string) => void) {
  const f = new FormData(form)
  const cuenta = !!f.get('cuenta')
  if (cuenta && !f.get('peso')) throw new Error('Pon cuánto vale sobre la nota final (o desmarca «Cuenta para nota»)')
  const archivos = (f.getAll('archivos') as File[]).filter((a) => a.size)
  comprobarTamano(archivos)
  const body = JSON.stringify({
    titulo: f.get('titulo'),
    descripcionMd: f.get('descripcionMd'),
    entregaHasta: new Date(String(f.get('entregaHasta'))).toISOString(),
    maxMiembros: f.get('enGrupo') ? Number(f.get('maxMiembros')) : 1,
    peso: cuenta ? f.get('peso') : '',
    tipo: f.get('tipo'),
  })
  const id = form.dataset.id
  const t = await api<{ id: number }>(id ? `/tareas/${id}` : `/asignaturas/${asignaturaId}/tareas`, { method: id ? 'PUT' : 'POST', body })
  for (const [i, archivo] of archivos.entries()) {
    aviso(`Subiendo archivo ${i + 1} de ${archivos.length}…`)
    const { uploadUrl } = await api<{ uploadUrl: string }>(`/tareas/${t.id}/archivos`, { method: 'POST', body: JSON.stringify({ nombre: archivo.name, bytes: archivo.size }) })
    await subir(uploadUrl, archivo)
  }
  return t.id
}

// ── Lista, dentro de la asignatura ─────────────────────────────────────────

/** Panel de tareas de una asignatura. Se pinta y se maneja solo (la página de la asignatura lo vuelve a colocar al repintarse). */
export function panelTareas(asignaturaId: number, editable: boolean) {
  const el = html(`<section id="tareas" class="panel scroll-mt-8 p-6" aria-labelledby="titulo-tareas"></section>`)

  api<Resumen[]>(`/asignaturas/${asignaturaId}/tareas`).then((tareas) => {
    el.hidden = !tareas.length && !editable
    el.innerHTML = `
      <div class="flex flex-wrap items-center gap-3">
        <h2 id="titulo-tareas" class="flex flex-1 items-center gap-2 font-display text-xl font-extrabold">${icono('notas', 'size-5')}Tareas</h2>
        ${editable ? `<button data-nueva-tarea data-solo-profe class="btn btn-secundario px-3 py-2 text-sm">${icono('mas', 'size-4')}Nueva tarea</button>` : ''}
      </div>
      <div data-nueva></div>
      ${tareas.length ? `<ul class="mt-2">${tareas.map((t) => fila(t, asignaturaId, editable)).join('')}</ul>`
        : '<p class="mt-3 text-muted">Todavía no hay tareas. Crea una con su fecha límite y, si quieres, que cuente para nota.</p>'}`
  }, (err) => (el.innerHTML = `<p class="font-medium text-danger">No se han podido cargar las tareas (${esc(err.message)}).</p>`))

  el.addEventListener('click', (e) => {
    const t = e.target as Element
    if (t.closest('[data-nueva-tarea]')) {
      el.querySelector('[data-nueva]')!.innerHTML = formTarea()
      el.querySelector<HTMLInputElement>('[data-nueva] [name=titulo]')!.focus()
    }
    if (t.closest('[data-cancelar]')) el.querySelector('[data-nueva]')!.innerHTML = ''
  })

  el.addEventListener('submit', async (e) => {
    const form = e.target as HTMLFormElement
    if (!form.matches('[data-tarea-form]')) return
    e.preventDefault()
    const enviar = form.querySelector<HTMLButtonElement>('button:not([type=button])')!
    enviar.disabled = true
    try {
      const id = await guardarTarea(form, asignaturaId, (t) => (enviar.textContent = t))
      navigate(`/asignaturas/${asignaturaId}/tareas/${id}`)
    } catch (err) {
      form.querySelector('[data-error]')!.textContent = (err as Error).message
      enviar.disabled = false
      enviar.textContent = 'Publicar tarea'
    }
  })
  return el
}

function fila(t: Resumen, asignaturaId: number, editable: boolean) {
  const cerrada = new Date(t.entregaHasta) < new Date()
  const estado = editable
    ? `<span class="tabular text-sm text-muted"><b class="font-display text-lg font-extrabold text-ink">${t.entregadas}</b> ${t.entregadas === 1 ? 'entrega' : 'entregas'}</span>`
    : t.entregadoEn ? `<span class="inline-flex items-center gap-1 text-sm font-semibold text-ok">${icono('check', 'size-4')}Entregada</span>`
    : cerrada ? '<span class="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger">Sin entregar</span>'
    : '<span class="inline-flex rounded-full border border-dashed border-muted px-2 py-0.5 text-xs font-semibold text-muted">Pendiente</span>'
  return `
    <li class="border-t border-line first:border-0">
      <a href="/asignaturas/${asignaturaId}/tareas/${t.id}" class="group flex items-center gap-3.5 py-3.5">
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1f2f5]">${icono('notas')}</span>
        <span class="min-w-0 flex-1">
          <span class="block font-semibold group-hover:underline">${esc(t.titulo)}</span>
          <span class="mt-0.5 block text-sm text-muted">${cerrada ? 'Cerró' : 'Entrega'} ${fechaHora(t.entregaHasta)} (${cuando(t.entregaHasta)}) · ${grupo(t.maxMiembros)}${t.peso !== null ? ` · ${nota(t.peso)} % de la nota` : ''}</span>
        </span>
        ${estado}
      </a>
    </li>`
}

// ── Página de la tarea ─────────────────────────────────────────────────────

export async function tareaPage({ id: asignaturaId, tarea: id }: Params) {
  const el = html(`<div></div>`)
  const alumno = usuario()!.rol === 'alumno'
  let t: Tarea
  let editando = false
  let recienEntregada = false // para "pegar" la pegatina una sola vez, al entregar

  async function pintar() {
    t = await api<Tarea>(`/tareas/${id}`)
    if (String(t.asignatura.id) !== asignaturaId) return navigate(`/asignaturas/${t.asignatura.id}/tareas/${t.id}`)
    el.innerHTML = vista(t, alumno, editando, recienEntregada)
    recienEntregada = false
  }
  try {
    await pintar()
  } catch {
    return html(`<div class="space-y-4"><h1 class="font-display text-3xl font-extrabold">Esa tarea no existe</h1><a href="/asignaturas/${esc(asignaturaId)}" class="font-semibold underline">Volver a la asignatura</a></div>`)
  }
  const error = (mensaje: string) => (el.querySelector('[data-error-tarea]')!.textContent = mensaje)

  el.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-accion]')
    if (!b) return
    if (b.dataset.confirmar && !confirmado(b)) return
    const { accion, id: bid } = b.dataset
    try {
      if (accion === 'editar') {
        editando = !editando
        await pintar()
        if (editando) el.querySelector<HTMLInputElement>('[data-tarea-form] [name=titulo]')!.focus()
        return
      }
      if (accion === 'borrar-tarea') {
        await api(`/tareas/${t.id}`, { method: 'DELETE' })
        return navigate(`/asignaturas/${t.asignatura.id}#tareas`)
      }
      if (accion === 'borrar-archivo') await api(`/tareas/archivos/${bid}`, { method: 'DELETE' })
      if (accion === 'formar-grupo') await api(`/tareas/${t.id}/grupo`, { method: 'POST' })
      if (accion === 'unirse') await api(`/entregas/${bid}/unirse`, { method: 'POST' })
      if (accion === 'salir') await api(`/entregas/${bid}/salir`, { method: 'POST' })
      await pintar()
    } catch (err) {
      error((err as Error).message)
    }
  })
  el.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('[data-cancelar]')) return
    editando = false
    pintar()
  })

  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const enviar = form.querySelector<HTMLButtonElement>('button:not([type=button])')!
    const textoBoton = enviar.textContent
    const fallo = form.querySelector('[data-error]')!
    fallo.textContent = ''
    enviar.disabled = true
    try {
      if (form.matches('[data-tarea-form]')) {
        await guardarTarea(form, t.asignatura.id, (x) => (enviar.textContent = x))
        editando = false
        return await pintar()
      }
      if (form.matches('[data-nota-form]')) return await calificar(form)
      // La entrega del alumno: un enlace, un archivo o los dos
      const f = new FormData(form)
      const archivo = f.get('archivo') as File | null
      if (archivo?.size) comprobarTamano([archivo])
      const { uploadUrl } = await api<{ uploadUrl: string | null }>(`/tareas/${t.id}/entrega`, {
        method: 'PUT',
        body: JSON.stringify({ url: f.get('url'), archivo: archivo?.size ? { nombre: archivo.name, bytes: archivo.size } : undefined }),
      })
      if (uploadUrl && archivo) {
        enviar.textContent = 'Subiendo archivo…'
        await subir(uploadUrl, archivo)
      }
      recienEntregada = true
      await pintar()
    } catch (err) {
      fallo.textContent = (err as Error).message
      enviar.disabled = false
      enviar.textContent = textoBoton
    }
  })

  /** Calificar sin repintar: así no se pierden las notas que el profesor esté escribiendo en otras entregas. */
  async function calificar(form: HTMLFormElement) {
    const f = new FormData(form)
    const estado = form.querySelector('[role=status]')!
    estado.textContent = 'Guardando…'
    await api(`/entregas/${form.dataset.entrega}/nota`, { method: 'PUT', body: JSON.stringify({ nota: f.get('nota'), comentario: f.get('comentario') }) })
    estado.textContent = f.get('nota') === '' ? 'Nota quitada' : 'Guardado'
    form.querySelector<HTMLButtonElement>('button')!.disabled = false
  }

  return el
}

function vista(t: Tarea, alumno: boolean, editando: boolean, recienEntregada: boolean) {
  const ev = t.evaluacion
  const pildora = (texto: string, clase = 'bg-[#f1f2f5] text-ink') => `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${clase}">${texto}</span>`
  return `
    <div class="space-y-8">
      <header class="space-y-4">
        <a href="/asignaturas/${t.asignatura.id}#tareas" class="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><span class="rotate-180">${icono('flecha', 'size-4')}</span>${chip(t.asignatura)}${esc(t.asignatura.nombre)}</a>
        <div class="flex flex-wrap items-start gap-x-6 gap-y-3">
          <div class="min-w-[min(100%,20rem)] flex-1">
            <div class="flex flex-wrap items-center gap-2">
              ${ev ? pildora(`${NOMBRE_TIPO[ev.tipo]} · ${nota(ev.peso)} % de la nota`, ev.tipo === 'examen' ? 'bg-danger-soft text-danger' : 'bg-ink text-white') : pildora('No cuenta para nota')}
              ${pildora(`${icono('usuarios', 'size-3.5')}${grupo(t.maxMiembros)}`)}
            </div>
            <h1 class="mt-3 font-display text-3xl font-extrabold tracking-tight lg:text-4xl">${esc(t.titulo)}</h1>
            <p class="mt-1.5 text-lg text-muted">${t.abierta ? 'Se entrega hasta el' : 'El plazo cerró el'} ${fechaHora(t.entregaHasta)} <span class="whitespace-nowrap">(${cuando(t.entregaHasta)})</span></p>
          </div>
          ${t.editable ? `
            <div class="flex w-full gap-2 sm:w-auto">
              <button data-accion="editar" aria-expanded="${editando}" class="btn btn-secundario">${icono('editar', 'size-4')}Editar</button>
              <button data-accion="borrar-tarea" data-confirmar="¿Borrar con sus entregas${ev ? ' y sus notas' : ''}? Pulsa otra vez" class="btn btn-secundario">${icono('borrar', 'size-4')}Borrar</button>
            </div>` : ''}
        </div>
        <p data-error-tarea role="alert" class="font-medium text-danger empty:hidden"></p>
      </header>

      ${editando ? formTarea(t) : ''}

      <!-- En el móvil va enunciado, tu entrega y luego el resto (la columna izquierda se deshace con contents) -->
      <div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="max-lg:contents lg:space-y-6">
          <section class="panel p-6" aria-labelledby="enunciado">
            <h2 id="enunciado" class="font-display text-xl font-extrabold">Enunciado</h2>
            ${t.descripcionMd ? `<div class="prosa mt-3">${markdown(t.descripcionMd)}</div>` : '<p class="mt-3 text-muted">Sin enunciado escrito: mira los archivos.</p>'}
            ${t.archivos.length ? `
              <ul class="mt-5 space-y-2">
                ${t.archivos.map((a) => `
                  <li class="flex items-center gap-2 rounded-xl bg-[#f5f6f8] p-2.5 pl-3.5">
                    ${icono('archivo', 'size-4 text-muted')}
                    <span class="min-w-0 flex-1 truncate font-medium">${esc(a.nombre)} <span class="text-sm font-normal text-muted">(${tamano(a.bytes)})</span></span>
                    <a href="/api/tareas/archivos/${a.id}" class="btn btn-secundario px-3 py-1.5 text-sm" aria-label="Descargar ${esc(a.nombre)}">${icono('descargar', 'size-4')}<span class="hidden sm:inline">Descargar</span></a>
                    ${t.editable ? `<button data-accion="borrar-archivo" data-id="${a.id}" data-confirmar="¿Quitar?" class="btn btn-texto px-2 py-1.5" aria-label="Quitar ${esc(a.nombre)}">${icono('borrar', 'size-4')}</button>` : ''}
                  </li>`).join('')}
              </ul>` : ''}
          </section>
          ${t.editable ? entregas(t) : alumno && t.maxMiembros > 1 ? grupos(t) : ''}
        </div>
        <aside class="space-y-6 max-lg:order-1">${alumno ? tuEntrega(t, recienEntregada) : t.editable ? resumen(t) : ''}</aside>
      </div>
    </div>`
}

/** Los grupos de la tarea, para unirse (el alumno ve quién está, no lo que han entregado). */
function grupos(t: Tarea) {
  const puedoUnirme = !t.miEntrega && t.abierta
  return `
    <section class="panel p-6 max-lg:order-2" aria-labelledby="grupos">
      <h2 id="grupos" class="font-display text-xl font-extrabold">Grupos <span class="font-sans text-base font-normal text-muted">(${t.grupos.length + (t.miEntrega ? 1 : 0)})</span></h2>
      ${t.grupos.length ? `
        <ul class="mt-2">
          ${t.grupos.map((g) => `
            <li class="flex flex-wrap items-center gap-3 border-t border-line py-3.5 first:border-0">
              <span class="min-w-0 flex-1">
                <span class="block font-semibold">${nombres(g.miembros)}</span>
                <span class="mt-0.5 block text-sm text-muted">${g.miembros.length} de ${t.maxMiembros}${g.entregado ? ' · ya han entregado' : ''}</span>
              </span>
              ${puedoUnirme && g.miembros.length < t.maxMiembros ? `<button data-accion="unirse" data-id="${g.id}" class="btn btn-secundario px-3 py-2 text-sm">Unirme</button>` : ''}
            </li>`).join('')}
        </ul>` : `<p class="mt-3 text-muted">${t.miEntrega ? 'Solo está el tuyo, de momento.' : 'Todavía no hay grupos. Forma el primero.'}</p>`}
    </section>`
}

/** Lo que el alumno entregó (o el formulario para entregar), su grupo y su nota. */
function tuEntrega(t: Tarea, recienEntregada: boolean) {
  const e = t.miEntrega
  const enGrupo = t.maxMiembros > 1
  if (!e && enGrupo) {
    return `
      <section class="panel space-y-4 p-6" aria-labelledby="tu-entrega">
        <h2 id="tu-entrega" class="font-display text-xl font-extrabold">Tu grupo</h2>
        ${t.abierta ? `
          <p class="text-muted">Forma un grupo (y que se unan tus compañeros) o únete a uno de la lista. Entregáis una vez para todos y la nota es la misma.</p>
          <button data-accion="formar-grupo" class="btn btn-primario w-full">${icono('usuarios', 'size-4')}Formar grupo</button>`
        : '<p class="text-muted">El plazo ya ha terminado y no estabas en ningún grupo.</p>'}
      </section>`
  }
  return `
    <section class="relative rounded-[14px] bg-ink p-6 text-white" aria-labelledby="tu-entrega">
      ${e?.entregadoEn ? `<span class="sticker ${recienEntregada ? 'pegar' : ''} absolute -top-3.5 right-5 rotate-6 bg-mint px-3 py-1.5 text-sm">¡Entregada!</span>` : ''}
      <h2 id="tu-entrega" class="font-display text-2xl font-extrabold leading-tight">${enGrupo ? 'Tu grupo' : 'Tu entrega'}</h2>
      ${enGrupo && e ? `<p class="mt-1 text-rail-text">${nombres(e.miembros)} · ${e.miembros.length} de ${t.maxMiembros}</p>` : ''}
      ${e?.nota !== null && e?.nota !== undefined ? `
        <div class="mt-5 rounded-xl bg-white/10 p-4">
          <p class="text-sm font-semibold text-rail-text">Nota${enGrupo ? ' del grupo' : ''}</p>
          <p class="font-display text-4xl font-extrabold tabular">${nota(e.nota)}</p>
          ${e.comentario ? `<p class="mt-2">${esc(e.comentario)}</p>` : ''}
        </div>` : ''}
      ${e?.entregadoEn ? `
        <p class="mt-4 text-rail-text">Entregada ${cuando(e.entregadoEn)} (${fechaHora(e.entregadoEn)})</p>
        <p class="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener" class="font-semibold underline">Enlace</a>` : ''}
          ${e.archivoNombre ? `<a href="/api/entregas/${e.id}/archivo" class="font-semibold underline">${esc(e.archivoNombre)}</a>` : ''}
        </p>` : ''}
      ${t.abierta ? `
        <form data-entrega-form class="mt-5 space-y-3">
          <label class="block text-sm font-semibold">Enlace <span class="font-normal text-rail-text">(repo, demo, documento…)</span><input name="url" type="url" value="${esc(e?.url ?? '')}" placeholder="https://github.com/…" class="campo"></label>
          <label class="block text-sm font-semibold">Archivo <span class="font-normal text-rail-text">(${e?.archivoNombre ? 'sustituye al anterior' : 'opcional'}; máx. 20 MB)</span>
            <input name="archivo" type="file" accept="${ACEPTA}" class="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-semibold file:text-ink">
          </label>
          <p data-error role="alert" class="text-sm font-medium text-[#ffb4a1] empty:hidden"></p>
          <button class="btn w-full bg-white text-ink hover:bg-ground">${icono('enviar', 'size-4')}${e?.entregadoEn ? 'Volver a entregar' : enGrupo ? 'Entregar por el grupo' : 'Entregar'}</button>
        </form>
        ${enGrupo && e ? `<button data-accion="salir" data-id="${e.id}" data-confirmar="¿Salir del grupo?" class="btn btn-texto mt-3 w-full text-rail-text hover:bg-rail hover:text-white">Salir del grupo</button>` : ''}`
      : e?.entregadoEn ? '' : '<p class="mt-4 text-rail-text">El plazo ya ha terminado y no llegaste a entregar.</p>'}
    </section>`
}

/** Para el profesor: cuántos han entregado y adónde va la nota. */
function resumen(t: Tarea) {
  const hechas = t.entregas!.filter((e) => e.entregadoEn)
  const calificadas = t.entregas!.filter((e) => e.nota !== null).length
  return `
    <section class="panel space-y-4 p-6" aria-labelledby="resumen">
      <h2 id="resumen" class="font-display text-xl font-extrabold">Cómo va</h2>
      <p class="tabular"><b class="font-display text-4xl font-extrabold">${hechas.length}</b> <span class="text-muted">${hechas.length === 1 ? 'entrega' : 'entregas'}${t.sinEntrega!.length ? ` · ${t.sinEntrega!.length} sin entregar` : ''}</span></p>
      ${t.evaluacion
        ? `<p class="text-muted">${calificadas} calificada${calificadas === 1 ? '' : 's'}. Cada nota va al <a href="/notas?asignatura=${t.asignatura.id}" class="font-semibold text-ink underline">cuaderno de notas</a>, en la columna «${esc(t.titulo)}».</p>`
        : '<p class="text-muted">No cuenta para nota: edítala y marca «Cuenta para nota» con su % para poder calificar.</p>'}
    </section>`
}

/** Para el profesor: todas las entregas, con su enlace, su archivo y la nota (la misma para todo el grupo). */
function entregas(t: Tarea) {
  const lista = [...t.entregas!].sort((a, b) => Number(!a.entregadoEn) - Number(!b.entregadoEn))
  return `
    <section class="panel p-6 max-lg:order-2" aria-labelledby="entregas">
      <h2 id="entregas" class="font-display text-xl font-extrabold">Entregas</h2>
      ${lista.length ? `<ul class="mt-2">${lista.map((e) => `
        <li class="border-t border-line py-4 first:border-0">
          <p class="font-semibold">${nombres(e.miembros)}</p>
          <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            ${e.entregadoEn ? `<span class="inline-flex items-center gap-1 font-semibold text-ok">${icono('check', 'size-4')}Entregada ${cuando(e.entregadoEn)}</span>`
              : '<span class="inline-flex rounded-full border border-dashed border-muted px-2 py-0.5 text-xs font-semibold text-muted">Grupo formado, sin entregar</span>'}
            ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 font-semibold underline">Enlace${icono('externo', 'size-3.5')}</a>` : ''}
            ${e.archivoNombre ? `<a href="/api/entregas/${e.id}/archivo" class="inline-flex items-center gap-1 font-semibold underline">${icono('descargar', 'size-3.5')}${esc(e.archivoNombre)} <span class="font-normal text-muted">(${tamano(e.archivoBytes ?? 0)})</span></a>` : ''}
          </p>
          ${t.evaluacion ? `
            <form data-nota-form data-entrega="${e.id}" class="mt-3 grid gap-2 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-end">
              <label class="block text-sm font-semibold">Nota<input name="nota" type="number" min="0" max="10" step="0.1" value="${e.nota ?? ''}" class="campo mt-1 tabular" aria-label="Nota de ${nombres(e.miembros)}"></label>
              <label class="block text-sm font-semibold">Comentario <span class="font-normal text-muted">(lo ve${e.miembros.length > 1 ? 'n' : ''})</span><input name="comentario" maxlength="500" value="${esc(e.comentario ?? '')}" class="campo mt-1" aria-label="Comentario para ${nombres(e.miembros)}"></label>
              <button class="btn btn-primario">Calificar</button>
              <p class="text-sm sm:col-span-full"><span role="status" class="font-semibold text-ok"></span><span data-error role="alert" class="font-medium text-danger"></span></p>
            </form>` : ''}
        </li>`).join('')}</ul>` : '<p class="mt-3 text-muted">Todavía no ha entregado nadie.</p>'}
      ${t.sinEntrega!.length ? `
        <h3 class="mt-5 text-sm font-bold text-muted">Sin entregar ni grupo (${t.sinEntrega!.length})</h3>
        <p class="mt-1">${nombres(t.sinEntrega!)}</p>` : ''}
    </section>`
}
