// La clase: cada persona del grupo con su GitHub, su bio y "su portátil" con las pegatinas que ha ganado.
// El tutor ve además el código para unirse y las solicitudes de entrada.
import { renderSVG } from 'uqr'
import { api } from '../api'
import { esc, html } from '../html'
import { navigate, type Params } from '../router'
import { setUsuario, usuario, type Usuario } from '../session'
import { avatar, confirmado, cuando, icono, tapa } from '../ui'

type Persona = { id: number; nombre: string; rol: 'profesor' | 'alumno'; githubUsername: string | null; avatarUrl: string | null; bio: string | null; retos: string[]; tecnologias: string[]; asignaturas: { id: number; nombre: string }[] }
type Perfil = Omit<Persona, 'retos' | 'tecnologias'> & {
  equipos: { nombre: string; repoUrl: string | null; demoUrl: string | null; entregadoEn: string | null; reto: { id: number; titulo: string; fin: string } }[]
  propuestas: { id: number; titulo: string; tecnologias: string[]; estado: string }[]
}

const github = (u: string) => `<a href="https://github.com/${esc(u)}" target="_blank" rel="noopener" class="font-semibold underline">@${esc(u)}</a>`

type VistaClase = {
  clases: { id: number; nombre: string }[]
  clase: { id: number; nombre: string; tutor: { id: number; nombre: string }; gestiona: boolean; codigo: string | null; invitacion: string | null } | null
  personas: Persona[]
  solicitudes: { id: number; nombre: string; email: string; creadoEn: string }[]
}

export async function clasePage() {
  const u = usuario()!
  const { clases, clase, personas, solicitudes } = await api<VistaClase>(`/clase${location.search}`)
  // Una lista vertical por grupo: se pulsa el nombre para ver su perfil (y a qué está apuntado)
  const grupo = (titulo: string, lista: Persona[]) => lista.length ? `
    <section aria-labelledby="g-${titulo}">
      <h2 id="g-${titulo}" class="font-display text-2xl font-extrabold">${titulo} <span class="font-sans text-base font-normal text-muted">(${lista.length})</span></h2>
      <ul class="panel mt-4 divide-y divide-line">
        ${lista.map((p) => `
          <li>
            <a href="/clase/${p.id}" class="group flex items-center gap-4 px-5 py-3.5 hover:bg-[#f7f8fa]">
              ${avatar(p.nombre, 'size-10 text-base', p.avatarUrl)}
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold group-hover:underline">${esc(p.nombre)}${clase && p.id === clase.tutor.id ? ' <span class="font-normal text-muted">· tutor</span>' : ''}</span>
                <span class="block truncate text-sm text-muted">${p.githubUsername ? `@${esc(p.githubUsername)}` : p.rol}${p.asignaturas.length ? ` · ${p.asignaturas.map((a) => esc(a.nombre)).join(', ')}` : ''}</span>
              </span>
              <span class="text-muted transition-transform group-hover:translate-x-1">${icono('flecha', 'size-4')}</span>
            </a>
          </li>`).join('')}
      </ul>
    </section>` : ''

  const profe = u.rol !== 'alumno'
  const alumnos = personas.filter((p) => p.rol === 'alumno')
  const el = html(`
    <div class="space-y-10">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-display text-4xl font-extrabold tracking-tight">La clase</h1>
          <p class="mt-2 text-lg text-muted">${clase ? `${esc(clase.nombre)} · tutor: ${esc(clase.tutor.nombre)}. ` : ''}Pulsa en alguien para ver su perfil: su GitHub, sus retos y sus propuestas.</p>
        </div>
      </header>

      ${clases.length > 1 ? `
        <nav aria-label="Clases" class="flex flex-wrap gap-2">
          ${clases.map((c) => `<a href="/clase?id=${c.id}" ${c.id === clase?.id ? 'aria-current="page"' : ''} class="rounded-full border border-line bg-white px-4 py-2 font-semibold hover:border-ink aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-white">${esc(c.nombre)}</a>`).join('')}
        </nav>` : ''}

      ${clase?.invitacion ? `
        <section class="panel flex flex-wrap items-center gap-x-8 gap-y-6 p-6" aria-labelledby="unirse">
          <figure data-qr class="shrink-0 rounded-2xl bg-white p-2 shadow-[0_0_0_1px_#d9dde3]">
            <div class="size-44 [&>svg]:size-full">${renderSVG(`${location.origin}/unirse?invitacion=${clase.invitacion}`, { ecc: 'M' })}</div>
            <figcaption data-qr-pie class="hidden font-display text-3xl font-extrabold">${esc(clase.nombre)}<span class="mt-2 block font-sans text-xl font-normal text-muted">Escanéalo con la cámara del móvil · o usa el código <b class="font-mono text-ink">${esc(clase.codigo!)}</b></span></figcaption>
          </figure>
          <div class="min-w-0 flex-1 basis-72">
            <h2 id="unirse" class="font-display text-xl font-extrabold">Para unirse a la clase</h2>
            <p class="mt-1 text-muted">Con el <b class="text-ink">QR</b>, desde la cámara del móvil, entran directamente: no tienes que aceptarlos. Con el <b class="text-ink">código</b>, lo ponen al registrarse y los aceptas aquí abajo.</p>
            <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <span class="sticker -rotate-2 select-all bg-lemon px-4 py-2 font-mono text-2xl tracking-[0.2em]">${esc(clase.codigo!)}</span>
              <button data-ampliar class="btn btn-secundario">${icono('ampliar', 'size-4')}Proyectar el QR</button>
              <button data-accion="qr" data-confirmar="¿Cambiar? El QR actual dejará de valer" class="btn btn-texto">${icono('cambiar', 'size-4')}Cambiar QR</button>
            </div>
          </div>
        </section>` : clase?.codigo ? `
        <section class="panel flex flex-wrap items-center gap-x-8 gap-y-4 p-6" aria-labelledby="codigo">
          <div class="min-w-0 flex-1 basis-64">
            <h2 id="codigo" class="font-display text-xl font-extrabold">Código para unirse</h2>
            <p class="mt-1 text-muted">Lo reparte ${esc(clase.tutor.nombre)}, el tutor de la clase.</p>
          </div>
          <span class="sticker -rotate-2 select-all bg-lemon px-5 py-3 font-mono text-3xl tracking-[0.2em]">${esc(clase.codigo)}</span>
        </section>` : ''}

      ${solicitudes.length ? `
        <section class="panel p-6" aria-labelledby="solicitudes">
          <h2 id="solicitudes" class="font-display text-xl font-extrabold">Quieren entrar <span class="font-sans text-base font-normal text-muted">(${solicitudes.length})</span></h2>
          <ul class="mt-3">${solicitudes.map((s) => `
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3.5 first:border-0">
              <div class="min-w-0 flex-1 basis-56">
                <p class="font-semibold">${esc(s.nombre)}</p>
                <p class="text-sm text-muted">${esc(s.email)} · lo pidió ${cuando(s.creadoEn)}</p>
              </div>
              <button data-accion="aceptar" data-id="${s.id}" class="btn btn-primario px-3 py-2 text-sm">${icono('check', 'size-4')}Aceptar</button>
              <button data-accion="rechazar" data-id="${s.id}" data-confirmar="¿Rechazar?" class="btn btn-texto text-sm">Rechazar</button>
            </li>`).join('')}</ul>
        </section>` : ''}

      ${grupo('Profesores', personas.filter((p) => p.rol === 'profesor'))}
      ${grupo('Alumnos', alumnos)}
      ${!clase ? `<p class="panel p-6 text-muted">${profe ? 'Aún no das clase en ningún grupo. Pídele al admin que te asigne a una clase.' : 'Todavía no hay nadie en la clase.'}</p>` : !alumnos.length ? '<p class="panel p-6 text-muted">Aún no hay alumnos. Comparte el código para que se unan.</p>' : ''}
    </div>`)

  el.addEventListener('click', async (e) => {
    // A pantalla completa, para proyectarlo en clase
    if ((e.target as Element).closest('[data-ampliar]')) return void el.querySelector('[data-qr]')!.requestFullscreen()
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-accion]')
    if (!b || !clase || (b.dataset.confirmar && !confirmado(b))) return
    if (b.dataset.accion === 'qr') {
      await api(`/clases/${clase.id}/invitacion`, { method: 'POST' })
      return void navigate(location.pathname + location.search)
    }
    const ruta = `/clases/${clase.id}/alumnos/${b.dataset.id}`
    await api(b.dataset.accion === 'aceptar' ? `${ruta}/aceptar` : ruta, { method: b.dataset.accion === 'aceptar' ? 'POST' : 'DELETE' })
    navigate(location.pathname + location.search) // vuelve a pintar la clase
  })
  return el
}

export async function perfilPage({ id }: Params) {
  const el = html(`<div></div>`)
  const pintar = async () => {
    const p = await api<Perfil>(`/clase/${id}`)
    el.innerHTML = vista(p, usuario()!.id === p.id)
  }
  try {
    await pintar()
  } catch {
    return html(`<div class="space-y-4"><h1 class="font-display text-3xl font-extrabold">Esa persona no está en la clase</h1><a href="/clase" class="font-semibold underline">Volver a la clase</a></div>`)
  }

  el.addEventListener('click', async (e) => {
    // Borrar la cuenta: dos pasos en el propio botón
    const borrar = (e.target as Element).closest<HTMLButtonElement>('[data-borrar-cuenta]')
    if (borrar) {
      if (!confirmado(borrar)) return
      try {
        await api('/me', { method: 'DELETE' })
        setUsuario(null)
        navigate('/login?cuenta=borrada')
      } catch (err) {
        el.querySelector('[data-error-cuenta]')!.textContent = (err as Error).message
      }
      return
    }
    if (!(e.target as Element).closest('[data-editar]')) return
    const form = el.querySelector<HTMLFormElement>('#editar-perfil')!
    form.hidden = !form.hidden
    if (!form.hidden) form.querySelector('input')!.focus()
  })
  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    try {
      setUsuario(await api<Usuario>('/me', { method: 'PATCH', body: JSON.stringify(Object.fromEntries(new FormData(form))) }))
      await pintar()
    } catch (err) {
      form.querySelector('[data-error]')!.textContent = (err as Error).message
    }
  })
  return el
}

function vista(p: Perfil, esMio: boolean) {
  const pegatinas = [...new Set([...p.equipos.map((e) => e.reto.titulo), ...p.propuestas.flatMap((x) => x.tecnologias)])]
  return `
    <div class="space-y-8">
      <a href="/clase" class="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><span class="rotate-180">${icono('flecha', 'size-4')}</span>La clase</a>
      <header class="flex flex-wrap items-center gap-x-6 gap-y-4">
        ${avatar(p.nombre, 'size-20 text-4xl', p.avatarUrl)}
        <div class="min-w-[min(100%,18rem)] flex-1">
          <h1 class="font-display text-4xl font-extrabold tracking-tight">${esc(p.nombre)}</h1>
          <p class="mt-1.5 text-lg text-muted">${p.rol === 'profesor' ? 'Profesor' : 'Alumno'}${p.githubUsername ? ` · ${github(p.githubUsername)}` : ''}</p>
          ${p.bio ? `<p class="mt-3 max-w-prose text-lg">${esc(p.bio)}</p>` : esMio ? '<p class="mt-3 text-muted">Aún no has escrito tu bio.</p>' : ''}
        </div>
        ${!esMio ? `<a href="/mensajes/${p.id}" class="btn btn-secundario">${icono('mensajes', 'size-4')}Enviar mensaje</a>` : ''}
        ${esMio ? `
          <div class="flex flex-wrap gap-2">
            ${usuario()!.githubId ? '' : `<a href="/api/auth/github" class="btn btn-secundario">${icono('github', 'size-4')}Conectar con GitHub</a>`}
            <button data-editar class="btn btn-secundario" aria-controls="editar-perfil">${icono('editar', 'size-4')}Editar perfil</button>
          </div>` : ''}
      </header>

      ${esMio ? `
        <form id="editar-perfil" hidden class="panel grid gap-4 p-6 sm:grid-cols-2">
          <label class="block font-semibold">Nombre<input name="nombre" required value="${esc(p.nombre)}" class="campo"></label>
          <label class="block font-semibold">Usuario de GitHub<input name="githubUsername" value="${esc(p.githubUsername ?? '')}" placeholder="tu-usuario" autocomplete="username" class="campo"></label>
          <label class="block font-semibold sm:col-span-2">Bio <span class="font-normal text-muted">(máx. 280)</span><textarea name="bio" maxlength="280" rows="3" class="campo">${esc(p.bio ?? '')}</textarea></label>
          <p data-error role="alert" class="text-sm font-medium text-danger empty:hidden sm:col-span-2"></p>
          <div><button class="btn btn-primario">Guardar</button></div>
        </form>` : ''}

      <section aria-labelledby="portatil">
        <h2 id="portatil" class="font-display text-2xl font-extrabold">${esMio ? 'Tu portátil' : 'Su portátil'}</h2>
        <div class="mt-4">${tapa(pegatinas, { grande: true, asignaturas: p.asignaturas })}</div>
      </section>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <section class="panel p-6" aria-labelledby="proyectos">
          <h2 id="proyectos" class="font-display text-xl font-extrabold">Proyectos en retos</h2>
          ${p.equipos.length ? `<ul class="mt-3">${p.equipos.map((e) => `
            <li class="border-t border-line py-3.5 first:border-0">
              <a href="/retos/${e.reto.id}" class="font-semibold hover:underline">${esc(e.reto.titulo)}</a>
              <p class="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                <span>Equipo ${esc(e.nombre)}</span><span aria-hidden="true">·</span>
                ${e.entregadoEn ? `<span>entregado ${cuando(e.entregadoEn)}</span>
                  ${e.repoUrl ? `<a href="${esc(e.repoUrl)}" target="_blank" rel="noopener" class="font-semibold text-ink underline">Repo</a>` : ''}
                  ${e.demoUrl ? `<a href="${esc(e.demoUrl)}" target="_blank" rel="noopener" class="font-semibold text-ink underline">Demo</a>` : ''}` : '<span>sin entregar</span>'}
              </p>
            </li>`).join('')}</ul>` : `<p class="mt-3 text-muted">${esMio ? 'Aún no has participado en ningún reto.' : 'Aún no ha participado en ningún reto.'} <a href="/retos" class="font-semibold text-ink underline">Ver retos</a></p>`}
        </section>
        <section class="panel p-6" aria-labelledby="sus-propuestas">
          <h2 id="sus-propuestas" class="font-display text-xl font-extrabold">Propuestas</h2>
          ${p.propuestas.length ? `<ul class="mt-3">${p.propuestas.map((x) => `
            <li class="border-t border-line py-3.5 first:border-0">
              <a href="/propuestas" class="font-semibold hover:underline">${esc(x.titulo)}</a>
              <p class="mt-1 text-sm text-muted">${x.estado === 'aprobada' ? 'Aprobada' : x.estado === 'descartada' ? 'Descartada' : 'Abierta'}${x.tecnologias.length ? ` · ${x.tecnologias.map(esc).join(', ')}` : ''}</p>
            </li>`).join('')}</ul>` : '<p class="mt-3 text-muted">Ninguna todavía.</p>'}
        </section>
      </div>

      ${esMio ? `
        <section class="panel p-6" aria-labelledby="tus-datos">
          <h2 id="tus-datos" class="font-display text-xl font-extrabold">Tus datos</h2>
          <p class="mt-1 text-muted">Puedes llevártelos o borrarlos cuando quieras. Lo explicamos en <a href="/privacidad" class="font-semibold text-ink underline">Privacidad y cookies</a>.</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <a href="/api/me/datos" download class="btn btn-secundario">${icono('descargar', 'size-4')}Descargar mis datos</a>
            <button data-borrar-cuenta data-confirmar="¿Seguro? Se borra todo y no se puede deshacer" class="btn btn-texto text-danger">${icono('borrar', 'size-4')}Borrar mi cuenta</button>
          </div>
          <p data-error-cuenta role="alert" class="mt-3 text-sm font-medium text-danger empty:hidden"></p>
        </section>` : ''}
    </div>`
}
