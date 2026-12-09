---
version: 1
slug: "docs-presentacion-index-html"
primary_target: "docs/presentacion/index.html"
related_targets: []
---

# Superficie: presentación de Commit (docs/presentacion/index.html)

Modo: Persuade. Público: el tribunal y la clase en la exposición del 11/12/2026, proyectado desde un portátil; también el propio equipo para repasar. Tarea: que entiendan qué hace cada rol y crean que el equipo sabe cómo y por qué se montó cada pieza (no "solo vibe coding"). Diapositivas a pantalla completa con teclado; un solo archivo que funciona sin internet, en el repo.

## Direction contract

THESIS: La presentación es el historial del repositorio: un grafo de ramas real y navegable a la izquierda, donde cada diapositiva es un commit o un merge de la historia de Commit, de la idea a producción. Rechaza la plantilla de título con viñetas y el diagrama de cajas genérico.

OWN-WORLD: El mundo de Commit sin cambios. Rail grafito (#2B2F36) con el grafo: tronco gris y una rama por cada parte de la guía (demo en limón, local en menta, por dentro en cielo, deep-dives en rosa); suelo aluminio, paneles blancos, tinta. La marca «commit» es una pegatina limón girada. Bricolage 800 en títulos, Figtree en el texto. Las pegatinas, solo en la portada, los hitos y el plano de la arquitectura.

STORY: Sigue el apartado 4 de la guía del trabajo: (1) qué hace cada rol y la demo en vivo, (2) arrancarla en local y pasar los tests en directo, (3) stack, arquitectura y cómo se montó cada pieza, con su porqué y lo que salió mal, y (4) un deep-dive por persona. Termina con las cifras y las preguntas. Lenguaje llano: nada de jerga que el equipo tenga que explicar sin necesidad.

FIRST VIEWPORT: Rail de 360px con el grafo y la lista de diapositivas: la actual resaltada, las pasadas selladas (rellenas) y las futuras huecas. A la derecha, un h1 de 56 a 64px, un lead de 20px y paneles. Abajo, en el pie: «N / total · rama», las teclas y Anterior/Siguiente.

FORM: estructura 3 de 7 de la lista propia, seed:f483b5b40b92a0dd. Raises: sellar lo ya contado sin que desaparezca (Cartera de billetes); el número de cada diapositiva en la URL (#7) (Teletexto). Interacción firma: al avanzar, el nodo se sella y el siguiente «se pega» (escala y giro, 220ms), respetando prefers-reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
