// Un alumno sin clase mete el código que le da su tutor; después espera a que lo acepte.
import { api } from '../api'
import { esc, html } from '../html'
import { navigate } from '../router'
import { cargarSesion, pendiente, setUsuario, usuario, type Usuario } from '../session'

export function unirsePage() {
  const el = html('<div class="grid min-h-screen place-items-center px-6 py-12"></div>')

  const pintar = (otroCodigo = false) => {
    const u = usuario()!
    const esperando = !!u.clase && !otroCodigo
    el.innerHTML = `
      <div class="w-full max-w-md">
        <span class="sticker -rotate-3 bg-lemon px-4 py-2.5 text-3xl">commit</span>
        ${esperando ? `
          <h1 class="mt-10 font-display text-4xl font-extrabold tracking-tight">Ya casi estás</h1>
          <p class="mt-3 text-lg text-muted">Has pedido entrar en <strong class="text-ink">${esc(u.clase!.nombre)}</strong>. Cuando ${esc(u.clase!.tutor.nombre)} te acepte, verás tus asignaturas, tus notas y los retos de la clase.</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <button data-comprobar class="btn btn-primario">Comprobar</button>
            <button data-otro class="btn btn-secundario">Usar otro código</button>
          </div>
          <p data-estado role="status" class="mt-4 min-h-5 text-sm text-muted"></p>` : `
          <h1 class="mt-10 font-display text-4xl font-extrabold tracking-tight">Únete a tu clase</h1>
          <p class="mt-3 text-lg text-muted">Pídele el código a tu tutor (son 6 letras y números) o escanea su QR con la cámara del móvil.</p>
          <form class="mt-8 space-y-4">
            <label class="block font-semibold">Código de clase<input name="codigo" required maxlength="6" autocomplete="off" spellcheck="false" class="campo font-mono uppercase tracking-[0.3em]"></label>
            <p data-error role="alert" class="min-h-5 text-sm font-medium text-danger"></p>
            <button class="btn btn-primario w-full py-3 text-base">Pedir entrar</button>
          </form>`}
        <button data-salir class="mt-10 text-sm font-semibold text-muted underline hover:text-ink">Salir</button>
      </div>`
    el.querySelector('input')?.focus()
  }
  pintar()

  // Viene del QR del tutor: se une sin escribir nada y entra directamente
  const invitacion = sessionStorage.getItem('invitacion')
  if (invitacion) {
    sessionStorage.removeItem('invitacion')
    api<Usuario>('/clases/unirse', { method: 'POST', body: JSON.stringify({ invitacion }) }).then(
      (u) => { setUsuario(u); navigate('/') },
      (err) => { pintar(true); el.querySelector('[data-error]')!.textContent = (err as Error).message },
    )
  }

  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    try {
      setUsuario(await api<Usuario>('/clases/unirse', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))) }))
      pintar()
    } catch (err) {
      form.querySelector('[data-error]')!.textContent = (err as Error).message
    }
  })
  el.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest('button')
    if (b?.matches('[data-otro]')) pintar(true)
    if (b?.matches('[data-comprobar]')) {
      await cargarSesion()
      const u = usuario()
      if (!u || !pendiente(u)) return void navigate(u ? '/' : '/login')
      el.querySelector('[data-estado]')!.textContent = 'Todavía no te ha aceptado. Vuelve a probar en un rato.'
    }
    if (b?.matches('[data-salir]')) {
      await api('/auth/logout', { method: 'POST' })
      setUsuario(null)
      navigate('/login')
    }
  })
  return el
}
