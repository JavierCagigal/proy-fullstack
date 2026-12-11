// Quiz de recuperación: una oportunidad por pregunta, respuesta y explicación al momento.
// Uso:
//   <div class="quiz" data-correcta="2">            ← posición de la buena, empezando en 1
//     <p>Pregunta</p>
//     <ol><li>Opción</li><li>Opción</li><li>Opción</li></ol>
//     <p class="porque">Explicación (se muestra al responder)</p>
//   </div>
//   <p class="marcador"></p>                         ← opcional: «2 de 5 bien»
const quizzes = [...document.querySelectorAll('.quiz')]
const aciertos = new Set()

function marcador() {
  for (const m of document.querySelectorAll('.marcador')) m.textContent = `${aciertos.size} de ${quizzes.length} bien`
}

quizzes.forEach((q, n) => {
  const correcta = Number(q.dataset.correcta) - 1
  const porque = q.querySelector('.porque')
  const ol = q.querySelector('ol')
  ol.className = 'opciones'
  porque.hidden = true
  const veredicto = document.createElement('b')
  porque.prepend(veredicto, ' ')

  const botones = [...ol.children].map((li, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'opcion'
    b.innerHTML = `${String.fromCharCode(65 + i)}. ${li.innerHTML}`
    li.replaceChildren(b)
    b.addEventListener('click', () => responder(i))
    return b
  })

  const otra = document.createElement('button')
  otra.type = 'button'
  otra.className = 'otra'
  otra.textContent = 'Volver a intentarlo'
  otra.hidden = true
  otra.addEventListener('click', reiniciar)
  q.append(otra)

  function responder(i) {
    const bien = i === correcta
    botones.forEach((b) => (b.disabled = true))
    botones[correcta].classList.add('bien')
    if (!bien) botones[i].classList.add('mal')
    veredicto.className = bien ? 'bien' : 'mal'
    veredicto.textContent = bien ? 'Bien.' : `No: era la ${String.fromCharCode(65 + correcta)}.`
    porque.hidden = false
    otra.hidden = bien
    if (bien) aciertos.add(n)
    marcador()
  }

  function reiniciar() {
    botones.forEach((b) => { b.disabled = false; b.classList.remove('bien', 'mal') })
    porque.hidden = true
    otra.hidden = true
    botones[0].focus()
  }
})
marcador()
