import '@fontsource-variable/figtree'
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import './style.css'
import { api } from './api'
import { esc, html } from './html'
import { adminClasesPage } from './pages/admin-clases'
import { adminUsuariosPage } from './pages/admin-usuarios'
import { asignaturaPage } from './pages/asignatura'
import { asignaturasPage } from './pages/asignaturas'
import { clasePage, perfilPage } from './pages/clase'
import { calendarioPage } from './pages/calendario'
import { ofertasPage, propuestasPage, skillsPage } from './pages/comunidad'
import { loginPage, registroPage } from './pages/auth'
import { herramientasPage } from './pages/herramientas'
import { homePage } from './pages/home'
import { horarioPage } from './pages/horario'
import { listaPage } from './pages/lista'
import { notFoundPage } from './pages/not-found'
import { mensajesPage } from './pages/mensajes'
import { notasPage } from './pages/notas'
import { privacidadPage } from './pages/privacidad'
import { retoPage, retosPage } from './pages/retos'
import { tareaPage } from './pages/tareas'
import { unirsePage } from './pages/unirse'
import { actualizarNotificaciones, botonCampana } from './notificaciones'
import { createRouter, navigate, type Routes } from './router'
import { cargarSesion, pendiente, setUsuario, usuario } from './session'
import { avatar, icono, type Icono } from './ui'

// Rutas de la SPA (ver docs/PLAN.md §7). Cada página es una función que devuelve un HTMLElement.
const routes: Routes = {
  '/': homePage,
  '/login': loginPage,
  '/registro': registroPage,
  '/unirse': unirsePage,
  '/privacidad': privacidadPage,
  '/asignaturas': asignaturasPage,
  '/asignaturas/:id': asignaturaPage,
  '/asignaturas/:id/tareas/:tarea': tareaPage,
  '/horario': horarioPage,
  '/horario/lista/:id': listaPage,
  '/calendario': calendarioPage,
  '/notas': notasPage,
  '/retos': retosPage,
  '/retos/:id': retoPage,
  '/propuestas': propuestasPage,
  '/ofertas': ofertasPage,
  '/clase': clasePage,
  '/clase/:id': perfilPage,
  '/mensajes': mensajesPage,
  '/mensajes/:id': mensajesPage,
  '/skills': skillsPage,
  '/herramientas': herramientasPage,
  '/admin/usuarios': adminUsuariosPage,
  '/admin/clases': adminClasesPage,
}

// Sin sesión solo se puede ver esto; con sesión, no tiene sentido volver aquí.
const PUBLICAS = ['/login', '/registro']
// Un alumno sin clase (o sin aceptar) solo ve la página para unirse.
const guard = (path: string) => {
  if (path === '/privacidad') return null // la política se lee con o sin cuenta
  const u = usuario()
  // Quien llega por el QR normalmente aún no tiene cuenta: a crearla
  if (!u) return PUBLICAS.includes(path) ? null : sessionStorage.getItem('invitacion') ? '/registro' : '/login'
  if (pendiente(u)) return path === '/unirse' ? null : '/unirse'
  return PUBLICAS.includes(path) || path === '/unirse' ? '/' : null
}

// Solo lo que ya existe: cada bloque añade aquí su página cuando la termina.
const NAV: [string, string, Icono][] = [
  ['/', 'Hoy', 'hoy'],
  ['/asignaturas', 'Asignaturas', 'asignaturas'],
  ['/horario', 'Horario', 'reloj'],
  ['/calendario', 'Calendario', 'calendario'],
  ['/notas', 'Notas', 'notas'],
  ['/retos', 'Retos', 'retos'],
  ['/propuestas', 'Propuestas', 'propuestas'],
  ['/clase', 'La clase', 'usuarios'],
  ['/mensajes', 'Mensajes', 'mensajes'],
  ['/herramientas', 'Herramientas', 'herramientas'],
  ['/skills', 'Skills', 'skills'],
  ['/ofertas', 'Ofertas', 'ofertas'],
]

const ROL = { admin: 'admin', profesor: 'profesor', alumno: 'alumno' }
// En el móvil, la barra de abajo lleva lo que se usa a diario; el resto va en «Más»
const BARRA = ['/', '/asignaturas', '/horario', '/mensajes']

const contadorMensajes = (clase: string) => `<span data-sin-leer hidden aria-hidden="true" class="tabular grid h-5 min-w-5 place-items-center rounded-full bg-lemon px-1 text-xs font-bold text-ink ${clase}"></span>`
const inicial = (u: { nombre: string; avatarUrl: string | null }) => u.avatarUrl
  ? avatar(u.nombre, 'size-9 text-base', u.avatarUrl)
  : `<span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-full bg-rail-2 font-display font-extrabold text-white">${esc(u.nombre[0]?.toUpperCase())}</span>`

const layout = html(`
  <div class="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
    <nav data-rail aria-label="Principal" class="sticky top-0 z-30 bg-rail text-rail-text lg:flex lg:h-screen lg:flex-col"></nav>
    <main></main>
  </div>`)
document.querySelector('#app')!.append(layout)
const rail = layout.querySelector<HTMLElement>('[data-rail]')!
const main = layout.querySelector('main')!

// El rail depende de la sesión: se vuelve a pintar cada vez que cambia
function pintarRail() {
  const u = usuario()
  const dentro = !!u && !pendiente(u)
  rail.hidden = !dentro
  // Sin sesión (login y registro) o esperando a entrar en una clase, la página ocupa toda la pantalla
  layout.classList.toggle('lg:grid', dentro)
  main.className = dentro ? 'mx-auto w-full max-w-6xl px-5 pt-8 pb-28 lg:px-10 lg:py-10' : '' // pb-28: que la barra de abajo no tape el final
  if (!u || !dentro) return
  const links = [...NAV, ...(u.rol === 'admin' ? [['/admin/clases', 'Clases', 'clases'], ['/admin/usuarios', 'Usuarios', 'usuarios']] as [string, string, Icono][] : [])]
  const enlace = (href: string, label: string, ico: Icono) => `
    <a href="${href}" data-nav class="flex flex-col items-center gap-1 rounded-xl p-2 text-center text-xs font-medium text-rail-text hover:bg-rail-2 hover:text-white aria-[current=page]:bg-rail-2 aria-[current=page]:text-white">${icono(ico, 'size-6')}${label}</a>`
  rail.innerHTML = `
    <div class="flex items-center gap-3 px-4 py-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:items-stretch lg:px-4 lg:pt-6">
      <div class="flex shrink-0 items-center justify-between">
        <a href="/" aria-label="Commit, ir a Hoy" class="sticker -rotate-3 shrink-0 bg-lemon px-3 py-1.5 text-lg lg:ml-1 lg:px-3.5 lg:py-2 lg:text-xl">commit</a>
        ${botonCampana('hidden lg:block')}
      </div>
      <!-- Si el menú no cabe (pantallas bajas, admin con más secciones), la lista hace scroll y el pie se queda abajo -->
      <ul class="hidden min-w-0 gap-1 lg:mt-6 lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:overflow-x-visible">
        ${links.map(([href, label, ico]) => `
          <li><a href="${href}" data-nav class="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 font-medium lg:py-2 transition-colors hover:bg-rail-2 hover:text-white aria-[current=page]:bg-rail-2 aria-[current=page]:text-white">${icono(ico, 'hidden size-[18px] lg:block')}${label}${href === '/mensajes' ? contadorMensajes('ml-auto') : ''}</a></li>`).join('')}
      </ul>
      ${botonCampana('ml-auto lg:hidden')}
    </div>
    <!-- Móvil: barra fija abajo, al alcance del pulgar -->
    <div class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 gap-1 border-t border-rail-2 bg-rail px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] lg:hidden">
      ${links.filter(([href]) => BARRA.includes(href)).map(([href, label, ico]) => `
        <a href="${href}" data-nav class="relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-rail-text aria-[current=page]:bg-rail-2 aria-[current=page]:text-white">${icono(ico, 'size-6')}${label}${href === '/mensajes' ? contadorMensajes('absolute top-0.5 left-1/2 ml-1.5') : ''}</a>`).join('')}
      <button type="button" data-mas aria-haspopup="dialog" class="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-rail-text data-[activo]:bg-rail-2 data-[activo]:text-white">${icono('menu', 'size-6')}Más</button>
    </div>
    <dialog data-hoja aria-label="Más secciones" class="mt-auto mb-0 w-full max-w-full rounded-t-3xl bg-rail px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-rail-text backdrop:bg-ink/50 lg:hidden">
      <span aria-hidden="true" class="mx-auto mb-3 block h-1 w-10 rounded-full bg-rail-2"></span>
      <div class="grid grid-cols-3 gap-1">
        ${links.filter(([href]) => !BARRA.includes(href)).map(([href, label, ico]) => enlace(href, label, ico)).join('')}
      </div>
      <div class="mt-4 flex items-center gap-3 border-t border-rail-2 pt-4">
        ${inicial(u)}
        <div class="min-w-0 flex-1">
          <a href="/clase/${u.id}" class="block truncate font-semibold text-white">${esc(u.nombre)}</a>
          <a href="/privacidad" class="text-sm text-rail-muted underline">Privacidad y cookies</a>
        </div>
        <button data-logout class="btn bg-rail-2 px-4 py-2 text-white">${icono('salir', 'size-4')}Salir</button>
      </div>
    </dialog>
    <div class="hidden border-t border-rail-2 p-4 lg:mt-auto lg:block">
      <div class="flex items-center gap-3">
        ${inicial(u)}
        <div class="min-w-0 flex-1">
          <a href="/clase/${u.id}" class="block truncate font-semibold text-white hover:underline">${esc(u.nombre)}</a>
          <p class="text-sm text-rail-muted">${ROL[u.rol]}</p>
        </div>
        <button data-logout class="rounded-lg p-2 text-rail-muted hover:bg-rail-2 hover:text-white" aria-label="Salir">${icono('salir')}</button>
      </div>
      <a href="/privacidad" class="mt-3 block text-xs text-rail-muted hover:text-white hover:underline">Privacidad y cookies</a>
    </div>
`
  marcarActivo()
  actualizarNotificaciones()
}

function marcarActivo() {
  for (const a of rail.querySelectorAll<HTMLAnchorElement>('[data-nav]')) {
    const activo = a.pathname === '/' ? location.pathname === '/' : location.pathname.startsWith(a.pathname)
    if (activo) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  // «Más» se marca cuando la página actual está dentro de la hoja
  const enBarra = BARRA.some((p) => (p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)))
  rail.querySelector('[data-mas]')?.toggleAttribute('data-activo', !enBarra)
}

document.addEventListener('sesion', pintarRail)
window.addEventListener('ruta', () => {
  marcarActivo()
  // Lo nuevo se comprueba al cambiar de página (sin tiempo real)
  const u = usuario()
  if (u && !pendiente(u)) actualizarNotificaciones()
})

rail.addEventListener('click', async (e) => {
  const t = e.target as Element
  const hoja = rail.querySelector<HTMLDialogElement>('[data-hoja]')!
  if (t.closest('[data-mas]')) return hoja.showModal()
  if (t.closest('[data-hoja] a')) return hoja.close() // el router se encarga del enlace
  if (t === hoja && (e as MouseEvent).clientY < hoja.getBoundingClientRect().top) return hoja.close() // toque en el fondo, encima de la hoja
  if (!t.closest('[data-logout]')) return
  hoja.close()
  await api('/auth/logout', { method: 'POST' })
  setUsuario(null)
  navigate('/login')
})

// El QR del tutor abre /unirse?invitacion=…: se guarda para usarla al entrar o al crear la cuenta
const invitacion = new URLSearchParams(location.search).get('invitacion')
if (invitacion) sessionStorage.setItem('invitacion', invitacion)

const router = createRouter(routes, notFoundPage, main, guard)
cargarSesion().then(router.render)
