// Diagrama de secuencia a partir de una lista. Dibuja una columna por pieza y una flecha por paso,
// y permite recorrerlo paso a paso. La lista sigue visible debajo: es el contenido de verdad (y lo que lee un lector de pantalla).
// Uso:
//   <figure class="secuencia" data-actores="navegador:Navegador|api:API|bd:Supabase">
//     <ol class="detalle">
//       <li data-de="0" data-a="1" data-corto="GET /api/notas">Explicación larga del paso…</li>
//       <li data-de="1" data-a="1" data-corto="Comprueba el rol">Un paso dentro de la misma pieza (de = a)…</li>
//     </ol>
//   </figure>
// Las flechas hacia la izquierda (respuestas) salen discontinuas. Los colores de las piezas vienen de curso.css.
const NS = 'http://www.w3.org/2000/svg'
let uid = 0

function el(tag, attrs, texto) {
  const e = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  if (texto != null) e.textContent = texto
  return e
}

for (const fig of document.querySelectorAll('figure.secuencia')) {
  const actores = fig.dataset.actores.split('|').map((a) => { const [clase, nombre] = a.split(':'); return { clase, nombre } })
  const pasos = [...fig.querySelectorAll('ol.detalle > li')]
  const W = 760, M = 78, Y0 = 82, FILA = 50
  const x = (i) => (actores.length === 1 ? W / 2 : M + (i * (W - 2 * M)) / (actores.length - 1))
  const H = Y0 + pasos.length * FILA
  const id = `punta-${uid++}`

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'presentation', 'aria-hidden': 'true' })
  const defs = el('defs', {})
  const marker = el('marker', { id, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' })
  marker.append(el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#1b1b1f' }))
  defs.append(marker)
  svg.append(defs)

  actores.forEach((a, i) => {
    svg.append(el('line', { x1: x(i), y1: 46, x2: x(i), y2: H - 8, stroke: '#b9b4a6', 'stroke-dasharray': '3 4' }))
    svg.append(el('rect', { x: x(i) - 68, y: 8, width: 136, height: 36, rx: 7, style: `fill: var(--${a.clase}); stroke: #1b1b1f33` }))
    svg.append(el('text', { x: x(i), y: 31, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600 }, a.nombre))
  })

  const grupos = pasos.map((li, k) => {
    const de = Number(li.dataset.de), a = Number(li.dataset.a)
    const y = Y0 + k * FILA + 14
    const etiqueta = `${k + 1}. ${li.dataset.corto}`
    const g = el('g', { class: 'paso' })
    if (de === a) {
      const ancho = Math.min(etiqueta.length * 7 + 22, W - 8)
      const rx = Math.max(4, Math.min(x(de) - ancho / 2, W - 4 - ancho))
      g.append(el('rect', { x: rx, y: y - 16, width: ancho, height: 26, rx: 5, style: `fill: #fff; stroke: var(--${actores[de].clase}); stroke-width: 2` }))
      g.append(el('text', { class: 'etiqueta', x: rx + ancho / 2, y: y + 2, 'text-anchor': 'middle', 'font-size': 13 }, etiqueta))
    } else {
      const atras = a < de
      const x1 = x(de) + (atras ? -4 : 4), x2 = x(a) + (atras ? 4 : -4)
      g.append(el('line', { x1, y1: y + 6, x2, y2: y + 6, stroke: '#1b1b1f', 'stroke-width': 1.6, 'marker-end': `url(#${id})`, ...(atras ? { 'stroke-dasharray': '6 4' } : {}) }))
      g.append(el('text', { class: 'etiqueta', x: (x(de) + x(a)) / 2, y: y - 2, 'text-anchor': 'middle', 'font-size': 13 }, etiqueta))
    }
    svg.append(g)
    return g
  })

  fig.prepend(svg)

  // Paso a paso: 0 = todo a la vista; k = hasta el paso k, con el k resaltado
  let actual = 0
  const controles = document.createElement('div')
  controles.className = 'controles-secuencia'
  controles.innerHTML = '<button type="button" data-ir="-1">← Anterior</button><button type="button" data-ir="1">Siguiente →</button><button type="button" data-ir="0">Ver todo</button><span aria-live="polite"></span>'
  svg.after(controles)
  const estado = controles.querySelector('span')

  function pintar() {
    grupos.forEach((g, i) => {
      g.classList.toggle('apagado', actual > 0 && i >= actual)
      g.classList.toggle('activo', actual > 0 && i === actual - 1)
      pasos[i].classList.toggle('activo', actual > 0 && i === actual - 1)
    })
    estado.textContent = actual ? `Paso ${actual} de ${pasos.length}: ${pasos[actual - 1].dataset.corto}` : `Los ${pasos.length} pasos`
  }
  controles.addEventListener('click', (e) => {
    const ir = e.target.closest('button')?.dataset.ir
    if (ir == null) return
    actual = ir === '0' ? 0 : Math.min(pasos.length, Math.max(1, actual + Number(ir)))
    pintar()
  })
  // Con todo a la vista, pasar el ratón por un paso de la lista resalta su flecha
  pasos.forEach((li, i) => {
    li.addEventListener('mouseenter', () => { if (!actual) { grupos[i].classList.add('activo'); li.classList.add('activo') } })
    li.addEventListener('mouseleave', () => { if (!actual) { grupos[i].classList.remove('activo'); li.classList.remove('activo') } })
  })
  pintar()
}
