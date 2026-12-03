// Política de privacidad y de cookies. Es pública: se puede leer sin cuenta (desde el login y el registro).
import { html } from '../html'
import { usuario } from '../session'

const fila = (...celdas: string[]) => `<tr class="border-t border-line align-top">${celdas.map((c, i) => `<td class="py-2.5 ${i ? 'pl-4' : ''}">${c}</td>`).join('')}</tr>`

export function privacidadPage() {
  const dentro = !!usuario()
  return html(`
    <article class="prosa ${dentro ? '' : 'mx-auto max-w-3xl px-6 py-12'} max-w-3xl">
      ${dentro ? '' : '<a href="/login" class="sticker -rotate-3 bg-lemon px-3 py-1.5 text-lg no-underline">commit</a>'}
      <h1 class="mt-8 font-display text-4xl font-extrabold tracking-tight">Privacidad y cookies</h1>
      <p class="text-muted">Última actualización: 5 de diciembre de 2026.</p>

      <p><b>Commit es un proyecto académico</b> de 2º de DAW, hecho por Javier, Miguel y Alejandro. Aquí explicamos qué datos guarda, para qué y qué puedes hacer con ellos. Si un centro educativo usara Commit con sus alumnos, el responsable de los datos sería ese centro, y tendría que adaptar este texto.</p>

      <h2>Qué datos guardamos</h2>
      <ul>
        <li><b>Tu cuenta:</b> nombre, email, rol (alumno, profesor o admin) y tu contraseña <b>cifrada</b> (nunca la guardamos tal cual). Si entras con GitHub, tu usuario, tu foto y tu identificador de GitHub.</li>
        <li><b>Tu clase y tu perfil:</b> la clase a la que perteneces, tu bio y tu usuario de GitHub, si lo pones.</li>
        <li><b>Lo académico:</b> tus notas y sus comentarios, tus equipos, entregas y votos en los retos.</li>
        <li><b>Lo que publicas:</b> propuestas, ofertas, skills y, si eres profesor, apuntes, avisos y herramientas.</li>
        <li><b>Tus mensajes privados</b> y los archivos que envías.</li>
      </ul>

      <h2>Para qué</h2>
      <p>Solo para que Commit funcione como plataforma de clase: que veas tus asignaturas, tus notas, tu horario y a tus compañeros. <b>No hay publicidad, no hacemos perfiles de ti y no vendemos ni cedemos tus datos.</b> Los tratamos porque son necesarios para el servicio que pides al registrarte.</p>

      <h2>Quién ve qué</h2>
      <ul>
        <li><b>Tus notas:</b> solo tú y los profesores de esa asignatura.</li>
        <li><b>Tus mensajes y sus archivos:</b> solo tú y la persona con la que hablas.</li>
        <li><b>Tu perfil</b> (sin el email): la gente de tu clase.</li>
        <li>Los permisos se comprueban <b>siempre en el servidor</b>, no solo en la pantalla.</li>
      </ul>

      <h2>Quién nos ayuda a guardarlos</h2>
      <ul>
        <li><b>Supabase:</b> base de datos y archivos, en servidores de la Unión Europea (Fráncfort).</li>
        <li><b>Vercel:</b> aloja la web y la API. Puede procesar datos fuera de la UE con las garantías del RGPD (cláusulas contractuales tipo).</li>
        <li><b>GitHub:</b> solo si eliges entrar con GitHub.</li>
        <li><b>Anthropic (Claude):</b> solo si usas la IA en modo servidor. Con «Pregúntale a los apuntes» recibe tu pregunta y los apuntes de esa asignatura. Con el asistente de Hoy recibe además tu agenda: horario, exámenes, avisos y, si eres alumno, tus notas y tu asistencia. Nunca recibe tu email. No guardamos tus preguntas: solo contamos cuántas haces al día, por el límite. En el modo «En tu ordenador» la IA es tu propio Ollama y nada sale de tu equipo.</li>
      </ul>

      <h2>Cuánto tiempo</h2>
      <p>Mientras tengas cuenta. Si la borras, se borran también tus notas, mensajes, equipos, votos, propuestas, ofertas y skills. Puede quedar una copia durante un tiempo limitado en las copias de seguridad del proveedor.</p>

      <h2>Tus derechos</h2>
      <ul>
        <li><b>Ver y llevarte tus datos</b> (acceso y portabilidad): en tu perfil, <b>«Descargar mis datos»</b>.</li>
        <li><b>Corregirlos:</b> en tu perfil, <b>«Editar perfil»</b>. Una nota la corrige tu profesor.</li>
        <li><b>Borrarlos:</b> en tu perfil, <b>«Borrar mi cuenta»</b>.</li>
        <li>Para cualquier otra cosa, habla con el admin de Commit o con tu tutor. Y si no te atendemos bien, puedes reclamar ante la <a href="https://www.aepd.es" target="_blank" rel="noopener">Agencia Española de Protección de Datos</a>.</li>
      </ul>

      <h2>Cómo los protegemos</h2>
      <p>Todo va cifrado por HTTPS. Las contraseñas se guardan con bcrypt. Si alguien falla la contraseña de una cuenta 5 veces seguidas, se bloquean los intentos 15 minutos: para eso guardamos durante un día el email y la hora de cada intento fallido. La sesión va en una cookie a la que no puede acceder JavaScript, y los archivos están en un almacén privado al que solo se llega con enlaces temporales de 5 minutos. El enlace para suscribirte a tu calendario es secreto y lo puedes cambiar cuando quieras: el anterior deja de funcionar.</p>

      <h2>Cookies</h2>
      <p><b>Solo usamos cookies técnicas, imprescindibles para que puedas entrar.</b> No hay cookies de analítica, publicidad ni de terceros. Por eso no te pedimos consentimiento ni ves un aviso de cookies: la ley (art. 22.2 de la LSSI) no lo exige para las cookies técnicas.</p>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-muted"><tr><th class="py-2 font-semibold">Nombre</th><th class="py-2 pl-4 font-semibold">Para qué</th><th class="py-2 pl-4 font-semibold">Dura</th></tr></thead>
          <tbody>
            ${fila('<code>token</code> (cookie)', 'Mantener tu sesión iniciada. JavaScript no puede leerla.', '7 días')}
            ${fila('<code>oauth_state</code> (cookie)', 'Proteger el «Entrar con GitHub» contra suplantaciones. Solo existe mientras entras.', '10 minutos')}
            ${fila('<code>calendario</code> (almacenamiento local)', 'Recordar si prefieres ver el calendario en lista o por meses.', 'Hasta que lo borres')}
            ${fila('<code>invitacion</code> (almacenamiento de sesión)', 'Recordar el QR de tu tutor mientras creas tu cuenta.', 'Hasta cerrar la pestaña')}
            ${fila('<code>ia-modo</code> e <code>ia-modelo</code> (almacenamiento local)', 'Recordar si usas la IA en el servidor o en tu ordenador, y qué modelo.', 'Hasta que lo borres')}
          </tbody>
        </table>
      </div>
    </article>`)
}
