// Campana de notificaciones: lo nuevo que han añadido otros (sobre todo los profesores) en tus clases.
// Se refresca al cambiar de página (sin tiempo real) y, al abrirla, todo pasa a visto.
import { api } from './api'
import { esc, html } from './html'
import { cuando, fechaCorta, icono, type Icono } from './ui'

type Notificacion = { tipo: 'aviso' | 'recurso' | 'evaluacion' | 'tarea' | 'nota' | 'reto' | 'herramienta'; titulo: string; texto: string; fecha: string; href: string; cuando?: string }
type Datos = { noLeidas: number; vistasEn: string | null; items: Notificacion[]; mensajesSinLeer: number }

const ICONO: Record<Notificacion['tipo'], Icono> = { aviso: 'campana', recurso: 'apunte', evaluacion: 'calendario', tarea: 'archivo', nota: 'notas', reto: 'retos', herramienta: 'herramientas' }

/** El aviso es Markdown: en la notificación va como texto limpio ([enlace](url) → enlace, sin ** ni #). */
export const sinMarkdown = (t: string) => t.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim()

let datos: Datos | null = null
const panel = html(`<section id="notificaciones" hidden aria-label="Notificaciones" class="panel fixed inset-x-3 top-16 z-40 max-h-[75vh] overflow-y-auto text-ink shadow-[0_12px_40px_rgb(0_0_0/0.18)] lg:inset-x-auto lg:left-[200px] lg:top-5 lg:w-[400px]"></section>`)
document.body.append(panel)

/** El botón de la campana (hay uno en el menú de escritorio y otro en el del móvil). */
export const botonCampana = (clase = '') => `
  <button data-campana aria-controls="notificaciones" aria-expanded="false" aria-label="Notificaciones" class="relative shrink-0 rounded-lg p-2 text-rail-text hover:bg-rail-2 hover:text-white ${clase}">
    ${icono('campana')}<span data-badge hidden class="tabular absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-lemon px-1 text-xs font-bold text-ink"></span>
  </button>`

/** Pide las notificaciones y pone el número en la campana. */
export async function actualizarNotificaciones() {
  try {
    datos = await api<Datos>('/notificaciones')
  } catch {
    return // sin sesión o sin clase: no hay campana que actualizar
  }
  pintarNumero()
}

function pintarNumero() {
  // Mensajes sin leer: en su enlace del menú
  const m = datos?.mensajesSinLeer ?? 0
  for (const b of document.querySelectorAll<HTMLElement>('[data-sin-leer]')) {
    b.hidden = !m
    b.textContent = m > 9 ? '9+' : String(m)
    b.closest('a')!.title = m ? `${m} sin leer` : ''
  }
  const n = datos?.noLeidas ?? 0
  for (const b of document.querySelectorAll<HTMLElement>('[data-campana]')) {
    const badge = b.querySelector<HTMLElement>('[data-badge]')!
    badge.hidden = !n
    badge.textContent = n > 9 ? '9+' : String(n)
    b.setAttribute('aria-label', n ? `Notificaciones (${n} ${n === 1 ? 'nueva' : 'nuevas'})` : 'Notificaciones')
  }
}

function abrir() {
  const vistasEn = datos?.vistasEn ? new Date(datos.vistasEn) : new Date(0)
  const items = datos?.items ?? []
  panel.innerHTML = `
    <h2 class="border-b border-line px-4 py-3 font-display text-lg font-extrabold">Notificaciones</h2>
    ${items.length ? `<ul>${items.map((i) => {
      const nueva = new Date(i.fecha) > vistasEn
      return `
      <li class="border-t border-line first:border-0">
        <a href="${esc(i.href)}" class="flex gap-3 px-4 py-3 hover:bg-[#f7f8fa]">
          <span class="mt-0.5 text-muted">${icono(ICONO[i.tipo], 'size-4')}</span>
          <span class="min-w-0 flex-1">
            <span class="block font-semibold">${esc(i.titulo)}</span>
            <span class="line-clamp-2 block text-sm text-muted">${esc(sinMarkdown(i.texto))}${i.cuando && i.tipo === 'evaluacion' ? ` · el ${fechaCorta(i.cuando)}` : ''}${i.cuando && i.tipo === 'tarea' ? ` · entrega el ${fechaCorta(i.cuando)}` : ''}</span>
            <span class="mt-0.5 block text-xs text-muted">${cuando(i.fecha)}</span>
          </span>
          ${nueva ? '<span class="mt-1.5 size-2.5 shrink-0 rounded-full bg-tomato"><span class="sr-only">Nueva</span></span>' : ''}
        </a>
      </li>`
    }).join('')}</ul>` : '<p class="px-4 py-6 text-muted">No hay nada nuevo en tus clases.</p>'}`
  panel.hidden = false
  document.querySelectorAll('[data-campana]').forEach((b) => b.setAttribute('aria-expanded', 'true'))
  // Abrirla es haberlas visto
  if (datos?.noLeidas) {
    datos.noLeidas = 0
    pintarNumero()
    api('/notificaciones/vistas', { method: 'POST' }).catch(() => {})
  }
}

function cerrar() {
  panel.hidden = true
  document.querySelectorAll('[data-campana]').forEach((b) => b.setAttribute('aria-expanded', 'false'))
}

document.addEventListener('click', (e) => {
  const t = e.target as Element
  if (t.closest('[data-campana]')) return void (panel.hidden ? abrir() : cerrar())
  if (!panel.hidden && (!panel.contains(t) || t.closest('a'))) cerrar() // fuera del panel o al ir a una notificación
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !panel.hidden) cerrar()
})
