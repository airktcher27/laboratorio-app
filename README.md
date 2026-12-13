# Laboratorio

Experimentos clásicos de psicología hechos con **jsPsych**, datos listos para **Python** y un simulador de
**Rescorla-Wagner** que puedes ajustar a tus propias respuestas. Parte de las apps de Mateo: HTML puro,
GitHub Pages, los cinco estilos (Sereno, Daylight, Panel, Gatitos, Tinta) en claro, oscuro y negro, y
sincronización cifrada con un repo privado (`laboratorio-datos`) usando el módulo común.

Web: `https://airktcher27.github.io/laboratorio-app/`

## Qué trae

| Pestaña | Qué hace |
| --- | --- |
| **Experimentos** | Tiempo de reacción (simple y de elección), Stroop, Flanker, Go/No-go, n-back (1, 2 o 3), Alergias (aprendizaje causal: bloqueo, inhibición, sobreexpectativa) y DRM (falsos recuerdos). Cada uno con sus ajustes, práctica y métricas. En el celular responde con botones; en el PC, con teclas. |
| **Simulador RW** | Escribe un diseño (`Fase 1: 30 A+` / `Fase 2: 30 AX+, 30 CY+`), mueve λ, β⁺, β⁻ y α de cada estímulo, compara con la corrida anterior, descarga el CSV o el código de Python equivalente. Trae 8 diseños clásicos con su explicación y dónde falla el modelo. Abajo, **ajusta el modelo a tus juicios** de la tarea de alergias. |
| **Resultados** | Todas las sesiones, la tendencia de la medida principal y descargas: ensayos (CSV largo, una fila por ensayo) y una fila por sesión. |
| **Diseñador** | Arma tus propios experimentos: bloques con respuesta por teclas, escala o texto; estímulos `texto | respuesta correcta | condición`. Trae un ejemplo de decisión léxica. |

**Enlace para participantes:** en cualquier experimento, «Enlace para participantes» crea un link que corre
la prueba con tus ajustes, sin cuenta ni sincronización. Al final la persona descarga su CSV y te lo manda.
En los diseños propios compartidos, los estímulos van siempre como texto (nunca HTML), por seguridad.

El escenario donde corren los experimentos es siempre gris oscuro, en cualquier estilo, para que todas las
sesiones se vean igual.

## Python

- `python/analizar.py ensayos.csv [--graficos]`: resúmenes por prueba (efecto Stroop y Flanker, comisión y omisión,
  d′ del n-back, % de «sí» por tipo de palabra en DRM, ajuste RW de cada sesión de alergias) e histogramas.
- `python/rescorla_wagner.py`: el mismo modelo como módulo (`leer_diseno`, `simular`, `graficar`, `ajustar_alergias`).

```bash
pip install numpy pandas matplotlib
python python/analizar.py laboratorio-2026-12-12-ensayos.csv --graficos
```

## Publicarlo (una sola vez)

1. Crea el repo **público** `laboratorio-app` y sube estos archivos (o déjame hacer el push).
2. En el repo: *Settings → Pages → Deploy from a branch → `main` / root*.
3. Crea el repo **privado** `laboratorio-datos` (vacío, con un README basta).
4. Crea un token *fine-grained* con acceso solo a `laboratorio-datos` y permiso **Contents: Read and write**.
5. Abre la app → botón «Sin conectar» → usuario, repo y token → crea tu contraseña de cifrado
   (la misma en el PC y el celular).
6. Etiqueta la versión: `git tag v0.1.0 && git push origin v0.1.0`.

## Estructura

```
index.html            vistas y diálogos
css/temas.css         colores de los seis estilos, con Sobrio y sus 12 tonos (base común diseno-apps)
css/fuentes-sobrio.css, css/movimiento.css, js/apariencia.js, js/movimiento.js, fuentes/
                      base común de diseno-apps (tono, movimiento y efectos): no se editan aquí
js/estilos-app.js     lista de estilos de esta app y cómo se aplican
css/base.css          botones, campos, diálogos (como en Notas)
css/estilos.css       vistas, gráficos y escenario de jsPsych
css/gatitos.css       capa de Gatitos y Tinta (compartida)
js/app.js             arranque, sincronización, ajustes, navegación
js/vistas/            experimentos, sesión, resultados, simulador, diseñador
js/experimentos/      cada prueba (construir + resumir) y piezas comunes
js/rw.js, ajuste.js   modelo de Rescorla-Wagner y ajuste a tus juicios
js/participar.js      modo participante (enlace)
js/comun/             módulo común de sincronización cifrada (igual en todas las apps)
js/vendor/jspsych/    jsPsych 8.5.0 y plugins (MIT)
python/               análisis y modelo en Python
pruebas/              node --test (npm run probar)
```

## Pruebas

```bash
npm run probar
```

Prueban el modelo (adquisición, bloqueo, inhibición, sobreexpectativa, lectura de diseños, ajuste) y los
resúmenes de cada experimento con datos de ejemplo.
