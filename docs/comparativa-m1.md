# Comparativa M1 · calcularTotal

## Herramientas usadas
- **Herramienta A:** GitHub Copilot (Modo Plan, modelo Copilot Fusion Standard) en la rama `exp/calcular-total-copilot` (commit `6e0cb8d`).
- **Herramienta B:** Antigravity (extensión en VS Code con Gemini 4 Hydrogen High en Modo Plan) en la rama `exp/calcular-total-antigravity` (commit `4e0a425`).

## Comparación
| Criterio | Herramienta A | Herramienta B |
|---|---|---|
| Tiempo hasta una versión aceptable | ~12 minutos en total (incluyendo la respuesta a una pregunta interactiva de planificación). | ~20 minutos en total (contando el tiempo de lectura y análisis de las decisiones; ~10 minutos o menos aprobando directo). |
| Correcciones necesarias | Ninguna sobre el código generado; solo requirió confirmar la regla de redondeo antes de ejecutar el plan. | Ninguna sobre la lógica final, pero requirió definir el alcance de validaciones en el plan y la herramienta tuvo que reintentar comandos por un bloqueo de red en el sandbox (`npm install`) y errores puntuales de `git`. |
| Tests (¿pasan? ¿cubren casos borde?) | Sí, pasan 3/3 en Vitest. Cubren exactamente los 3 casos pedidos (carrito vacío, producto con descuento y redondeo, cantidad negativa), sin validaciones extra. | Sí, pasan 6/6 en Vitest (más `tsc --noEmit` sin errores). Cubren los 3 casos base, múltiples productos con y sin descuento, `precio` negativo y `descuento` fuera de `[0, 1]`. |
| Fidelidad a AGENTS.md | Alta en dependencias y Git: leyó `AGENTS.md`, evitó instalar paquetes o tocar manifiestos al detectar `vitest` preexistente en `web/node_modules` y usó Conventional Commits, aunque omitió crear `package.json` y `tsconfig.json` en `web/`. | Muy alta: leyó `AGENTS.md`, pidió confirmación expresa antes de crear `web/package.json` y `web/tsconfig.json` e instalar `typescript` y `vitest`, aplicó modo estricto (`strict: true`, `noImplicitAny: true`) y usó Conventional Commits. |

## Qué acepté, qué corregí y por qué
- **En Herramienta A (GitHub Copilot):** Acepté redondear una sola vez el total final (en lugar de redondear cada subtotal) usando `Number.EPSILON` para evitar errores de punto flotante, así como reutilizar el binario local de Vitest sin modificar manifiestos para mantener el cambio mínimo y limpio.
- **En Herramienta B (Antigravity):** Acepté inicializar `web/package.json` y `web/tsconfig.json` con TypeScript estricto e instalar `typescript` y `vitest` como `devDependencies`, además de incorporar validaciones defensivas con `Number.isFinite` para `precio` y `descuento` junto con sus tests.
- **Ajustes y observaciones del entorno:** No fue necesario editar manualmente `calcularTotal.ts` ni `calcularTotal.test.ts` en ninguna de las dos ramas porque las pruebas pasaron en la primera ejecución. Sin embargo, sí fue clave intervenir en la fase de planificación para acotar criterios (redondeo en Copilot; validaciones extra y dependencias en Antigravity), y se detectó que ambas ramas quedaron con carpetas `node_modules` duplicadas (una en la raíz junto a `api/` y `web/`, y otra dentro de `web/`), un punto a limpiar al integrar la solución final.

## Un caso borde que el prompt no contemplaba
El prompt especificaba lanzar error únicamente cuando la `cantidad` fuera negativa, pero no definía qué hacer ante **descuentos fuera del rango `[0, 1]`** (por ejemplo, `descuento: 1.2` que genera totales negativos o `descuento: -0.1` que aplica un recargo), **precios negativos** ni **valores numéricos no finitos (`NaN` o `Infinity`)**. En la Herramienta A, al ceñirse literalmente al enunciado, esos valores pasan sin validación y producen montos negativos o inválidos. En cambio, la Herramienta B detectó esa ambigüedad antes de codificar, consultó si debía validarlos e incorporó controles con `Number.isFinite` y rangos válidos (`precio >= 0` y `0 <= descuento <= 1`), respaldados por tests unitarios. De forma complementaria, tampoco se especificaba si el redondeo a 2 decimales debía aplicarse por ítem o solo al total acumulado, decisión que la Herramienta A explicitó antes de implementar.

## Para qué tarea usaría cada herramienta
- **Herramienta A (GitHub Copilot):** La usaría para implementar funciones puntuales, refactorizaciones acotadas o correcciones rápidas dentro de un entorno ya configurado, donde se priorice velocidad (~12 min), bajo ruido en archivos de configuración y una solución directa al requerimiento.
- **Herramienta B (Antigravity):** La usaría para levantar módulos o paquetes desde cero (`package.json`, `tsconfig.json` estricto, scripts de verificación de tipos y tests) y para desarrollar lógica de negocio con reglas de validación sensibles, donde conviene que el agente detecte casos borde no contemplados y genere una cobertura de pruebas más amplia.