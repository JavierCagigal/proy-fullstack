// La IA de Commit: "Pregúntale a los apuntes" (en cada asignatura) y el asistente general (en Hoy, con tu agenda y tus notas).
// Modo servidor (Claude, con la clave de la plataforma) o modo local (el Ollama del propio alumno: nada sale de su ordenador).
import { api } from '../api'
import { esc, html } from '../html'
import { markdown } from '../markdown'
import { icono } from '../ui'

type Modo = 'servidor' | 'local'
const OLLAMA = 'http://localhost:11434'

/**
 * El panel de la IA. Con asignatura, contesta con sus apuntes; sin ella, es el asistente general.
 * Es un elemento propio: no se pierde la respuesta cuando la página se repinta.
 */
export function panelIA(asignaturaId?: string) {
  const general = !asignaturaId
  const base = general ? '/ia' : `/asignaturas/${asignaturaId}/ia`
  const el = html(`
    <section class="panel p-6" aria-labelledby="titulo-ia">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-ia" class="flex items-center gap-2 font-display text-xl font-extrabold">${icono('skills', 'size-5')}${general ? 'Pregúntale a tu asistente' : 'Pregúntale a los apuntes'}</h2>
        <div data-modos role="radiogroup" aria-label="Dónde se ejecuta la IA" class="flex rounded-full border border-line bg-white p-1 text-sm"></div>
      </div>
      <p data-explica class="mt-1 text-sm text-muted"></p>
      <form class="mt-4 space-y-3">
        <label class="sr-only" for="pregunta-ia">${general ? 'Tu pregunta para el asistente' : 'Tu pregunta sobre esta asignatura'}</label>
        <textarea id="pregunta-ia" name="pregunta" required maxlength="1000" rows="2" class="campo mt-0" placeholder="${general ? '¿Qué exámenes tengo esta semana? ¿Qué nota necesito en el T2 para aprobar?' : '¿Qué diferencia hay entre let y const?'}"></textarea>
        <div class="flex flex-wrap items-center gap-3">
          <button class="btn btn-primario">${icono('enviar', 'size-4')}Preguntar</button>
          <label data-con-modelo hidden class="text-sm font-semibold">Modelo <select name="modelo" class="campo mt-0 inline-block w-auto py-1.5"></select></label>
          <span data-estado role="status" class="text-sm text-muted"></span>
        </div>
      </form>
      <div data-respuesta aria-live="polite"></div>
    </section>`)

  let modo: Modo = (localStorage.getItem('ia-modo') as Modo) ?? 'servidor'
  let hayServidor = false
  const $ = <T extends Element>(s: string) => el.querySelector<T>(s)!
  const estado = (t: string) => ($('[data-estado]').textContent = t)

  const pintarModos = () => {
    $('[data-modos]').innerHTML = ([['servidor', 'En el servidor'], ['local', 'En tu ordenador']] as const).map(([m, l]) => `
      <button type="button" data-modo="${m}" role="radio" aria-checked="${m === modo}" ${m === 'servidor' && !hayServidor ? 'disabled title="No está activada en el servidor"' : ''} class="rounded-full px-3 py-1 font-semibold text-muted hover:text-ink disabled:opacity-40 aria-checked:bg-ink aria-checked:text-white">${l}</button>`).join('')
    const sabe = general ? 'tu horario, tus exámenes, tus notas, los avisos y los apuntes de todas tus asignaturas' : 'los apuntes publicados de esta asignatura'
    $('[data-explica]').innerHTML = modo === 'servidor'
      ? `La responde Claude usando solo ${sabe}.`
      : `La responde <b class="text-ink">tu propio Ollama</b>, en tu ordenador, con ${sabe}: nada sale de él.`
    $<HTMLElement>('[data-con-modelo]').hidden = true // se enseña cuando haya modelos
    if (modo === 'local') cargarModelos()
  }

  /** Los modelos que tiene instalados el Ollama del alumno. Si no responde, cómo prepararlo. */
  async function cargarModelos() {
    const select = $<HTMLSelectElement>('[name=modelo]')
    try {
      const { models } = await (await fetch(`${OLLAMA}/api/tags`)).json() as { models: { name: string }[] }
      if (!models.length) return instrucciones('Ollama funciona, pero no tiene ningún modelo descargado.')
      const elegido = localStorage.getItem('ia-modelo')
      select.innerHTML = models.map((m) => `<option ${m.name === elegido ? 'selected' : ''}>${esc(m.name)}</option>`).join('')
      $<HTMLElement>('[data-con-modelo]').hidden = false
      $('[data-respuesta]').innerHTML = ''
    } catch {
      instrucciones('No encuentro tu Ollama.')
    }
  }

  function instrucciones(problema: string) {
    $<HTMLElement>('[data-con-modelo]').hidden = true // sin Ollama no hay modelos que elegir
    $('[data-respuesta]').innerHTML = `
      <div class="mt-4 rounded-xl bg-[#f7f8fa] p-4 text-sm">
        <p class="font-semibold">${problema} Para usar la IA en tu ordenador:</p>
        <ol class="mt-2 list-decimal space-y-1.5 pl-5">
          <li>Instala <a href="https://ollama.com/download" target="_blank" rel="noopener" class="font-semibold underline">Ollama</a>.</li>
          <li>Descarga un modelo: <code class="rounded bg-white px-1.5 py-0.5">ollama pull llama3.2</code></li>
          <li>Deja que Commit le hable. En la terminal: <code class="select-all [overflow-wrap:anywhere] rounded bg-white px-1.5 py-0.5">OLLAMA_ORIGINS=${esc(location.origin)} ollama serve</code><br><span class="text-muted">Con la app de Mac: <code class="select-all [overflow-wrap:anywhere] rounded bg-white px-1.5 py-0.5">launchctl setenv OLLAMA_ORIGINS "${esc(location.origin)}"</code> y reinicia Ollama.</span></li>
          <li>Si el navegador te pregunta si Commit puede acceder a tu red local, dile que sí. Funciona en Chrome y Firefox, no en Safari.</li>
        </ol>
        <button type="button" data-reintentar class="btn btn-secundario mt-3 px-3 py-1.5 text-sm">Volver a probar</button>
      </div>`
  }

  function mostrar(respuesta: string, fuentes: string[], incompleto: boolean, extra = '') {
    $('[data-respuesta]').innerHTML = `
      <div class="mt-4 rounded-xl bg-[#f7f8fa] p-4">
        <div class="prosa">${markdown(respuesta)}</div>
        <p class="mt-3 text-xs text-muted">Basado en ${general ? 'tu agenda y tus apuntes' : fuentes.length ? fuentes.map(esc).join(', ') : 'los apuntes de la asignatura'}${incompleto ? ' (los apuntes son muy largos: no se han usado todos)' : ''}. La IA puede equivocarse: compruébalo.${extra}</p>
      </div>`
  }

  el.addEventListener('click', (e) => {
    const t = e.target as Element
    const b = t.closest<HTMLButtonElement>('[data-modo]')
    if (b) {
      modo = b.dataset.modo as Modo
      localStorage.setItem('ia-modo', modo)
      $('[data-respuesta]').innerHTML = ''
      pintarModos()
    }
    if (t.closest('[data-reintentar]')) cargarModelos()
  })
  el.addEventListener('change', (e) => {
    const t = e.target as HTMLSelectElement
    if (t.name === 'modelo') localStorage.setItem('ia-modelo', t.value)
  })
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && (e.target as Element).matches('textarea')) {
      e.preventDefault()
      ;(e.target as HTMLTextAreaElement).form!.requestSubmit()
    }
  })
  el.addEventListener('submit', async (e) => {
    e.preventDefault()
    const form = e.target as HTMLFormElement
    const pregunta = String(new FormData(form).get('pregunta') ?? '').trim()
    if (!pregunta) return
    const boton = form.querySelector('button')!
    boton.disabled = true
    estado('Pensando…')
    try {
      if (modo === 'servidor') {
        const r = await api<{ respuesta: string; fuentes: string[]; incompleto: boolean; quedan: number }>(base, { method: 'POST', body: JSON.stringify({ pregunta }) })
        mostrar(r.respuesta, r.fuentes, r.incompleto, ` Te quedan ${r.quedan} preguntas hoy.`)
      } else {
        // El navegador pide los apuntes a Commit y se los pasa a tu Ollama: la conversación no pasa por nuestro servidor
        const modelo = $<HTMLSelectElement>('[name=modelo]').value
        if (!modelo) return instrucciones('No hay ningún modelo elegido.')
        const c = await api<{ sistema: string; fuentes: string[]; incompleto: boolean }>(`${base}/contexto`)
        const r = await fetch(`${OLLAMA}/api/chat`, {
          method: 'POST',
          body: JSON.stringify({ model: modelo, stream: false, messages: [{ role: 'system', content: c.sistema }, { role: 'user', content: pregunta }] }),
        }).catch(() => null)
        if (!r?.ok) return instrucciones('Tu Ollama no ha respondido.')
        const j = await r.json() as { message?: { content?: string } }
        mostrar(j.message?.content ?? '', c.fuentes, c.incompleto, ` Respondido por ${esc(modelo)} en tu ordenador.`)
      }
    } catch (err) {
      $('[data-respuesta]').innerHTML = `<p role="alert" class="mt-4 text-sm font-medium text-danger">${esc((err as Error).message)}</p>`
    } finally {
      boton.disabled = false
      estado('')
    }
  })

  api<{ servidor: boolean }>('/ia/config').then(({ servidor }) => {
    hayServidor = servidor
    if (!servidor) modo = 'local' // sin clave en el servidor, solo queda el modo local
    pintarModos()
  }, () => pintarModos())
  return el
}
