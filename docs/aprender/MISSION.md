# Mission: la arquitectura de Commit

## Why
Exponer hoy (11/12/2026) las diapositivas de tecnologías, arquitectura, Supabase y Vercel y variables (11-14) entendiendo de verdad cómo está conectado Commit, no leyéndolo, y responder con seguridad a las preguntas del tribunal sobre cómo funciona cada pieza.

## Success looks like
- Dibujar de memoria el mapa: navegador, proyecto web, proyecto API, Postgres, Storage y los servicios de fuera, con quién habla con quién.
- Contar el viaje de una petición de principio a fin, nombrando el fichero de cada paso.
- Explicar la sesión (JWT con solo el id, cookie httpOnly, rol leído de la BD) y por qué los permisos van en la API.
- Explicar por qué los archivos van directos a Storage y los dos modos de la IA.
- Contar el camino de un cambio hasta producción (CI, CD, migraciones antes del merge, pooler 6543 y 5432).

## Constraints
- Poco tiempo: la exposición es hoy. Lecciones cortas, centradas en lo que se va a contar.
- El proyecto lo construyó el equipo con ayuda de IA: conoce los nombres del stack, pero quiere entender cómo encaja.
- Prefiere explicaciones visuales.

## Out of scope
- Detalle de cada router o de cada tabla (lo cuentan los deep-dives de cada uno).
- Teoría general de redes, HTTP o bases de datos más allá de lo que usa Commit.
