// Herramientas: las webs y programas que cada profesor recomienda en su asignatura (VS Code, AWS, Ollama, DBeaver…).
import { api } from '../api'
import { esc } from '../html'
import { usuario } from '../session'
import { chip, icono } from '../ui'
import { campo, dominio, paginaConFormulario } from './comunidad'

type Herramienta = { id: number; nombre: string; url: string; descripcion: string | null; descarga: boolean; asignatura: { id: number; nombre: string; profesorId: number } }

/** El botón de una herramienta: "Descargar" o "Abrir", siempre en otra pestaña. */
export const botonHerramienta = (h: { nombre: string; url: string; descarga: boolean }, clase = '') =>
  `<a href="${esc(h.url)}" target="_blank" rel="noopener" class="btn btn-secundario px-3 py-2 text-sm ${clase}" aria-label="${h.descarga ? 'Descargar' : 'Abrir'} ${esc(h.nombre)}">${icono(h.descarga ? 'descargar' : 'externo', 'size-4')}${h.descarga ? 'Descargar' : 'Abrir'}</a>`

export async function herramientasPage() {
  const u = usuario()!
  // El profesor añade herramientas a sus asignaturas (el admin, a cualquiera)
  const suyas = u.rol === 'alumno' ? [] : (await api<{ id: number; nombre: string; profesor: { id: number }; clase: { nombre: string } }[]>('/asignaturas'))
    .filter((a) => u.rol === 'admin' || a.profesor.id === u.id)

  return paginaConFormulario({
    titulo: 'Herramientas',
    sub: u.rol === 'alumno'
      ? 'Los programas y webs que te piden tus profesores, por asignatura. Descárgalos antes de la clase.'
      : 'Lo que necesita tu clase para cada asignatura: programas que descargar y webs que usar.',
    boton: 'Añadir herramienta',
    formulario: suyas.length ? `
      <label class="block font-semibold sm:col-span-2">Asignatura<select name="asignaturaId" class="campo">${suyas.map((a) => `<option value="${a.id}">${esc(a.nombre)} · ${esc(a.clase.nombre)}</option>`).join('')}</select></label>
      ${campo('Nombre', 'name="nombre" required maxlength="60" placeholder="DBeaver"')}
      ${campo('Enlace', 'name="url" type="url" required placeholder="https://dbeaver.io/download/"')}
      ${campo('Para qué sirve <span class="font-normal text-muted">(opcional)</span>', 'name="descripcion" maxlength="200" placeholder="Cliente para conectarte a la base de datos"', 'sm:col-span-2')}
      <label class="flex items-center gap-2.5 font-semibold sm:col-span-2"><input type="checkbox" name="descarga" class="size-4 accent-ink">Es un programa que hay que descargar</label>` : '',
    enviar: ({ asignaturaId, ...d }) => api(`/asignaturas/${asignaturaId}/herramientas`, { method: 'POST', body: JSON.stringify(d) }),
    acciones: { borrar: (id) => api(`/herramientas/${id}`, { method: 'DELETE' }) },
    cargar: async () => {
      const todas = await api<Herramienta[]>('/herramientas')
      if (!todas.length) return `<p class="panel p-6 text-muted">${suyas.length ? 'Todavía no hay herramientas. Añade la primera: VS Code, DBeaver, la consola de AWS…' : 'Tus profesores todavía no han añadido herramientas.'}</p>`
      const porAsignatura = new Map<number, Herramienta[]>()
      for (const h of todas) porAsignatura.set(h.asignatura.id, [...(porAsignatura.get(h.asignatura.id) ?? []), h])
      return `<div class="space-y-6">${[...porAsignatura.values()].map((lista) => `
        <section class="panel p-6" aria-label="${esc(lista[0].asignatura.nombre)}">
          <a href="/asignaturas/${lista[0].asignatura.id}" class="inline-flex items-center gap-2.5 font-display text-xl font-extrabold hover:underline">${chip(lista[0].asignatura)}${esc(lista[0].asignatura.nombre)}</a>
          <ul class="mt-3">${lista.map((h) => `
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3.5 first:border-0">
              <div class="min-w-0 flex-1 basis-56">
                <p class="font-semibold">${esc(h.nombre)}</p>
                ${h.descripcion ? `<p class="mt-0.5">${esc(h.descripcion)}</p>` : ''}
                <p class="mt-0.5 text-sm text-muted">${esc(dominio(h.url))}${h.descarga ? ' · programa' : ' · web'}</p>
              </div>
              <div class="flex shrink-0 items-center gap-2">
                ${botonHerramienta(h)}
                ${u.rol === 'admin' || h.asignatura.profesorId === u.id ? `<button data-accion="borrar" data-id="${h.id}" data-confirmar="¿Quitar?" class="btn btn-texto" aria-label="Quitar ${esc(h.nombre)}">${icono('borrar', 'size-4')}</button>` : ''}
              </div>
            </li>`).join('')}</ul>
        </section>`).join('')}</div>`
    },
  })
}
