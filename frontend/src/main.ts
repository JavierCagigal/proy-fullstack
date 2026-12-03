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

const layout = html(`
  <div class="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
    <nav data-rail aria-label="Principal" class="bg-rail text-rail-text lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col"></nav>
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
  main.className = dentro ? 'mx-auto w-full max-w-6xl px-5 py-8 lg:px-10 lg:py-10' : ''
  if (!u || !dentro) return
  const links = [...NAV, ...(u.rol === 'admin' ? [['/admin/clases', 'Clases', 'clases'], ['/admin/usuarios', 'Usuarios', 'usuarios']] as [string, string, Icono][] : [])]
  rail.innerHTML = `
    <div class="flex items-center gap-3 px-4 py-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:items-stretch lg:px-4 lg:pt-6">
      <div class="flex shrink-0 items-center justify-between">
        <a href="/" aria-label="Commit, ir a Hoy" class="sticker -rotate-3 shrink-0 bg-lemon px-3 py-1.5 text-lg lg:ml-1 lg:px-3.5 lg:py-2 lg:text-xl">commit</a>
        ${botonCampana('hidden lg:block')}
      </div>
      <!-- Si el menú no cabe (pantallas bajas, admin con más secciones), la lista hace scroll y el pie se queda abajo -->
      <ul class="flex min-w-0 gap-1 overflow-x-auto lg:mt-6 lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:overflow-x-visible">
        ${links.map(([href, label, ico]) => `
          <li><a href="${href}" data-nav class="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 font-medium lg:py-2 transition-colors hover:bg-rail-2 hover:text-white aria-[current=page]:bg-rail-2 aria-[current=page]:text-white">${icono(ico, 'hidden size-[18px] lg:block')}${label}${href === '/mensajes' ? '<span data-sin-leer hidden aria-hidden="true" class="tabular ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-lemon px-1 text-xs font-bold text-ink"></span>' : ''}</a></li>`).join('')}
      </ul>
      ${botonCampana('ml-auto lg:hidden')}
      <button data-logout class="shrink-0 rounded-lg p-2 text-rail-text hover:bg-rail-2 hover:text-white lg:hidden" aria-label="Salir">${icono('salir')}</button>
    </div>
    <div class="hidden border-t border-rail-2 p-4 lg:mt-auto lg:block">
      <div class="flex items-center gap-3">
        ${u.avatarUrl ? avatar(u.nombre, 'size-9 text-base', u.avatarUrl) : `<span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-full bg-rail-2 font-display font-extrabold text-white">${esc(u.nombre[0]?.toUpperCase())}</span>`}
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
}

document.addEventListener('sesion', pintarRail)
window.addEventListener('ruta', () => {
  marcarActivo()
  // Lo nuevo se comprueba al cambiar de página (sin tiempo real)
  const u = usuario()
  if (u && !pendiente(u)) actualizarNotificaciones()
})

rail.addEventListener('click', async (e) => {
  if (!(e.target as Element).closest('[data-logout]')) return
  await api('/auth/logout', { method: 'POST' })
  setUsuario(null)
  navigate('/login')
})

// El QR del tutor abre /unirse?invitacion=…: se guarda para usarla al entrar o al crear la cuenta
const invitacion = new URLSearchParams(location.search).get('invitacion')
if (invitacion) sessionStorage.setItem('invitacion', invitacion)

const router = createRouter(routes, notFoundPage, main, guard)
cargarSesion().then(router.render)
