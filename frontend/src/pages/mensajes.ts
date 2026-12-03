// Mensajes privados con gente de tu clase: texto y archivos. Sin tiempo real: la conversación abierta se refresca sola.
import { api } from '../api'
import { esc, html } from '../html'
import { navigate, type Params } from '../router'
import { avatar, cuando, icono, tamano } from '../ui'
import { actualizarNotificaciones } from '../notificaciones'

type Persona = { id: number; nombre: string; rol: string; avatarUrl: string | null }
type Mensaje = { id: number; deId: number; texto: string | null; archivoNombre: string | null; archivoBytes: number | null; creadoEn: string; leidoEn: string | null }
type Lista = { conversaciones: { con: Persona; noLeidos: number; ultimo: { texto: string | null; archivoNombre: string | null; creadoEn: string; mio: boolean } }[]; contactos: Persona[] }
type Conversacion = { con: Persona; puedeEscribir: boolean; mensajes: Mensaje[] }

const MAX_BYTES = 20 * 1024 * 1024
const CADA = 8000 // ms entre refrescos de la conversación abierta

export async function mensajesPage({ id }: Params) {
  const otroId = Number(id) || null
  const [lista, conv] = await Promise.all([
    api<Lista>('/mensajes'),
    otroId ? api<Conversacion>(`/mensajes/${otroId}`).catch(() => null) : Promise.resolve(null),
  ])
  if (conv) actualizarNotificaciones() // al abrirla, sus mensajes pasan a leídos

  const el = html(`
    <div class="space-y-6">
      <h1 class="font-display text-4xl font-extrabold tracking-tight ${otroId ? 'hidden lg:block' : ''}">Mensajes</h1>
      <div class="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside class="space-y-4 ${otroId ? 'hidden lg:block' : ''}">
          <label class="block font-semibold">Nuevo mensaje
            <select data-nuevo class="campo"><option value="">Elige a alguien de tu clase…</option>
              ${lista.contactos.map((c) => `<option value="${c.id}">${esc(c.nombre)}${c.rol === 'profesor' ? ' (profesor)' : ''}</option>`).join('')}
            </select>
          </label>
          ${lista.conversaciones.length ? `
            <ul class="panel divide-y divide-line overflow-hidden">
              ${lista.conversaciones.map(({ con, noLeidos, ultimo }) => `
                <li>
                  <a href="/mensajes/${con.id}" ${con.id === otroId ? 'aria-current="page"' : ''} class="flex items-center gap-3 px-4 py-3 hover:bg-[#f7f8fa] aria-[current=page]:bg-[#f1f2f5]">
                    ${avatar(con.nombre, 'size-10 text-base', con.avatarUrl)}
                    <span class="min-w-0 flex-1">
                      <span class="flex items-baseline justify-between gap-2"><span class="truncate font-semibold">${esc(con.nombre)}</span><span class="shrink-0 text-xs text-muted">${cuando(ultimo.creadoEn)}</span></span>
                      <span class="block truncate text-sm ${noLeidos ? 'font-semibold text-ink' : 'text-muted'}">${ultimo.mio ? 'Tú: ' : ''}${ultimo.texto ? esc(ultimo.texto) : `Archivo: ${esc(ultimo.archivoNombre ?? '')}`}</span>
                    </span>
                    ${noLeidos ? `<span class="tabular grid h-5 min-w-5 place-items-center rounded-full bg-lemon px-1 text-xs font-bold"><span class="sr-only">Sin leer: </span>${noLeidos}</span>` : ''}
                  </a>
                </li>`).join('')}
            </ul>` : '<p class="panel p-5 text-muted">Aún no tienes conversaciones. Elige a alguien arriba para empezar.</p>'}
        </aside>

        <section class="${otroId ? '' : 'hidden lg:block'}" aria-label="Conversación">
          ${conv ? vistaConversacion(conv) : otroId
            ? '<p class="panel p-6 text-muted">No puedes escribir a esa persona: solo a gente de tus clases. <a href="/mensajes" class="font-semibold text-ink underline">Volver a mensajes</a></p>'
            : '<div class="panel grid min-h-80 place-items-center p-6 text-center text-muted"><p>Elige una conversación o empieza una nueva.<br>Puedes enviar texto y archivos.</p></div>'}
        </section>
      </div>
    </div>`)

  const hilo = () => el.querySelector<HTMLElement>('[data-hilo]')
  const alFinal = () => hilo()?.scrollTo({ top: hilo()!.scrollHeight })
  setTimeout(alFinal)

  // La conversación abierta se refresca sola mientras la página esté a la vista
  if (conv) {
    const t = setInterval(async () => {
      if (!el.isConnected) return clearInterval(t)
      if (document.visibilityState !== 'visible') return
      const nueva = await api<Conversacion>(`/mensajes/${otroId}`).catch(() => null)
      if (!nueva || nueva.mensajes.at(-1)?.id === conv.mensajes.at(-1)?.id) return
      conv.mensajes = nueva.mensajes
      const abajo = hilo()!.scrollHeight - hilo()!.scrollTop - hilo()!.clientHeight < 80
      hilo()!.innerHTML = burbujas(conv)
      if (abajo) alFinal()
    }, CADA)
  }

  el.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement
    if (t.matches('[data-nuevo]') && t.value) navigate(`/mensajes/${t.value}`)
    if (t.matches('[name=archivo]')) el.querySelector('[data-adjunto]')!.textContent = t.files?.[0] ? `${t.files[0].name} (${tamano(t.files[0].size)})` : ''
  })
  // Enter envía; Mayúsculas + Enter, salto de línea
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && (e.target as Element).matches('[name=texto]')) {
      e.preventDefault()
      ;(e.target as HTMLTextAreaElement).form!.requestSubmit()
    }
  })
  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const error = form.querySelector('[data-error]')!
    const boton = form.querySelector<HTMLButtonElement>('button')!
    const texto = String(new FormData(form).get('texto') ?? '').trim()
    const archivo = form.querySelector<HTMLInputElement>('[name=archivo]')!.files?.[0]
    if (!texto && !archivo) return
    if (archivo && archivo.size > MAX_BYTES) return void (error.textContent = 'El archivo pesa más de 20 MB')
    boton.disabled = true
    error.textContent = ''
    try {
      const { uploadUrl } = await api<{ uploadUrl: string | null }>(`/mensajes/${otroId}`, {
        method: 'POST',
        body: JSON.stringify({ texto, archivo: archivo ? { nombre: archivo.name, bytes: archivo.size } : undefined }),
      })
      // El archivo va directo a Supabase con la URL firmada (no pasa por nuestro backend)
      if (uploadUrl && archivo) {
        const subida = await fetch(uploadUrl, { method: 'PUT', body: archivo, headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'x-upsert': 'true' } })
        if (!subida.ok) throw new Error('No se pudo subir el archivo')
      }
      navigate(`/mensajes/${otroId}`)
    } catch (err) {
      error.textContent = (err as Error).message
      boton.disabled = false
    }
  })
  return el
}

function burbujas(c: Conversacion) {
  if (!c.mensajes.length) return `<p class="m-auto text-center text-muted">Todavía no os habéis escrito. Di hola.</p>`
  const ultimoMio = [...c.mensajes].reverse().find((m) => m.deId !== c.con.id)
  return c.mensajes.map((m) => {
    const mio = m.deId !== c.con.id
    return `
      <div class="flex flex-col ${mio ? 'items-end' : 'items-start'}">
        <div class="max-w-[80%] rounded-2xl px-3.5 py-2.5 ${mio ? 'rounded-br-md bg-ink text-white' : 'rounded-bl-md bg-white shadow-[0_0_0_1px_#e3e6ea]'}">
          ${m.texto ? `<p class="whitespace-pre-wrap break-words">${esc(m.texto)}</p>` : ''}
          ${m.archivoNombre ? `<a href="/api/mensajes/archivo/${m.id}" class="${m.texto ? 'mt-2 ' : ''}flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold ${mio ? 'bg-rail-2 text-white' : 'bg-[#f1f2f5]'} hover:underline">${icono('archivo', 'size-4 shrink-0')}<span class="truncate">${esc(m.archivoNombre)}</span>${m.archivoBytes ? `<span class="shrink-0 font-normal opacity-70">${tamano(m.archivoBytes)}</span>` : ''}</a>` : ''}
        </div>
        <span class="mt-1 px-1 text-xs text-muted">${cuando(m.creadoEn)}${m === ultimoMio && m.leidoEn ? ' · Leído' : ''}</span>
      </div>`
  }).join('')
}

function vistaConversacion(c: Conversacion) {
  return `
    <div class="panel flex flex-col overflow-hidden">
      <header class="flex items-center gap-3 border-b border-line px-4 py-3">
        <a href="/mensajes" class="rounded-lg p-1.5 text-muted hover:bg-ground hover:text-ink lg:hidden" aria-label="Volver a mensajes"><span class="block rotate-180">${icono('flecha', 'size-4')}</span></a>
        ${avatar(c.con.nombre, 'size-9 text-base', c.con.avatarUrl)}
        <div class="min-w-0 flex-1">
          <h2 class="truncate font-semibold">${esc(c.con.nombre)}</h2>
          <p class="text-sm text-muted">${c.con.rol}</p>
        </div>
        <a href="/clase/${c.con.id}" class="text-sm font-semibold text-muted hover:text-ink">Ver perfil</a>
      </header>
      <div data-hilo class="flex h-[55vh] flex-col gap-3 overflow-y-auto bg-[#f7f8fa] p-4" aria-live="polite">${burbujas(c)}</div>
      ${c.puedeEscribir ? `
        <form class="border-t border-line p-3">
          <div class="flex items-end gap-2">
            <label class="btn btn-texto shrink-0 cursor-pointer px-2.5 py-2.5" title="Adjuntar archivo">${icono('archivo', 'size-5')}<span class="sr-only">Adjuntar archivo</span><input type="file" name="archivo" class="sr-only" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.zip,.txt,.md,.json,.ts,.js,.css,.html,.java,.py,.sql,.php,.c,.cpp,.cs,.kt,.xml,.yml,.yaml"></label>
            <label class="sr-only" for="texto-mensaje">Mensaje para ${esc(c.con.nombre)}</label>
            <textarea id="texto-mensaje" name="texto" rows="1" maxlength="2000" placeholder="Escribe un mensaje…" class="campo mt-0 max-h-40 min-h-11 resize-y"></textarea>
            <button class="btn btn-primario shrink-0 px-3.5 py-2.5" aria-label="Enviar">${icono('enviar', 'size-5')}</button>
          </div>
          <p class="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted"><span data-adjunto class="font-semibold text-ink empty:hidden"></span><span>Enter para enviar · Mayús + Enter para otra línea</span></p>
          <p data-error role="alert" class="mt-1 text-sm font-medium text-danger empty:hidden"></p>
        </form>` : '<p class="border-t border-line p-4 text-sm text-muted">Ya no compartís clase: puedes leer la conversación, pero no escribir.</p>'}
    </div>`
}
