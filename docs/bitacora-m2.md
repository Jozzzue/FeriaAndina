# Bitácora M2 · Diseño de la API de pedidos

## Herramienta usada
Google Antigravity con el modelo **Gemini 4 Hydrogen (High)**, utilizando el comando `/plan` en cada iteración para aprobar las decisiones de arquitectura antes de escribir en `docs/api-pedidos.md`.

## Cadena de prompts

### Paso 1 · Modelo de datos
- **Prompt:** Prompt estructurado (Rol dev backend PostgreSQL, Objetivo tablas `cooperativas`, `productos` y `pedidos`, Contexto Feria Andina / cooperativa «Manos de la Quebrada», Restricciones MVP en `snake_case`, Formato tablas Markdown) ejecutado con `/plan`.
- **Qué revisé:** La cardinalidad de las relaciones (`1:N` y `N:M`), la clave primaria de la tabla intermedia y que no hubiera tablas fuera del MVP.
- **Qué corregí y por qué:** Confirmé vincular `productos` con `cooperativas` (`cooperativa_id` `1:N`) para asegurar que cada pedido pertenezca a una sola cooperativa, y definí `detalle_pedidos` con `id` autoincremental en lugar de clave compuesta para simplificar futuras consultas.

### Paso 2 · Contrato de endpoints
- **Prompt:** Prompt encadenado tomando `#docs/api-pedidos.md` y `#AGENTS.md` para especificar los 3 endpoints del MVP (`POST`, `GET`, `PATCH`), payloads en `camelCase` y errores uniformes `{ "error": string }`.
- **Qué revisé:** La consistencia de las rutas REST, las transiciones de estado válidas y el momento en que se controla y descuenta el stock.
- **Qué corregí y por qué:** Estandaricé la ruta de actualización en `PATCH /pedidos/:id` (en lugar de `/pedidos/:id/estado`), fijé `confirmado` y `cancelado` como estados finales irreversibles en el MVP, y establecí que el stock se valide y descuente únicamente al confirmar (`PATCH`).

### Paso 3 · Estructura en Express
- **Prompt:** Prompt encadenado basado en el modelo y contrato aprobados en `#docs/api-pedidos.md` para definir el árbol de carpetas y archivos dentro de `api/src/` sin código de implementación.
- **Qué revisé:** La coherencia de nombres con el resto del repositorio y `.agents/skills/`, y que el árbol se limitara a las capas esenciales.
- **Qué corregí y por qué:** Mantuve `api/src/types.ts` (en lugar de `tipos.ts`) para respetar las referencias de las skills existentes, y excluí `totales.ts` y `pedidos.test.ts` del árbol base para acotarlo a la estructura core (rutas, validaciones, controlador y servicio).

### Paso 4 · Validaciones y errores
- **Prompt:** Prompt encadenado (ejecutado con `/plan`) usando todo el diseño aprobado en `#docs/api-pedidos.md` para detallar validaciones de entrada (`400`) y reglas de negocio (`404`, `409`) por capa en tablas Markdown.
- **Qué revisé:** La cobertura de casos borde sobre tipos numéricos de PostgreSQL y el estado de vigencia de las entidades al confirmar un pedido.
- **Qué corregí y por qué:** Incorporé la validación de rango entero de 32 bits (`1..2147483647`) en `validaciones.ts` para evitar desbordamientos en PostgreSQL, y agregué el control de cooperativa/productos activos (`activa = true` / `activo = true`) al confirmar en `PATCH /pedidos/:id` (`409 Conflict`).

## Una decisión que tomó el equipo (y no la IA)
El equipo decidió que la validación y el descuento de stock se ejecuten **únicamente al confirmar el pedido (`PATCH /pedidos/:id`)** y no al crearlo (`POST /pedidos`), además de establecer `confirmado` y `cancelado` como estados finales sin reposición automática de stock dentro del alcance del MVP.

## Qué skill usaría más y por qué
Usaría **`nuevo-endpoint`**, porque con el contrato, la arquitectura en capas y la matriz de errores ya definidos en `docs/api-pedidos.md`, permite implementar cada ruta (`POST`, `GET`, `PATCH`) junto con sus tests de integración respetando las convenciones de Feria Andina sin tener que repetir el contexto en cada prompt.