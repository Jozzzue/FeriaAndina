# Bitácora M4 · Calidad antes del deploy

## Tests
- Regla elegida: Stock disponible y transiciones de estado de pedidos (`api/src/pedidos/servicio.ts` y `api/src/pedidos/validaciones.ts`).
- Casos borde de la IA (✅ validados / ❌ descartados):
  - ✅ Límites de stock y montos: `cantidad === 1`, `stock === cantidad` (confirmación exacta `200`), `stock === cantidad - 1` y `stock === 0` con `cantidad === 1` (rechazo `409`), redondeo decimal `10.005 -> 10.01`, aritmética flotante `0.1 + 0.2 = 0.3` y rango `INTEGER` de PostgreSQL (`2147483647` válido vs `0` y `2147483648` inválidos).
  - ✅ Vacíos o nulos: `items: []` en `calcularItemsYTotal`, body vacío/nulo (`400`) y `confirmadoEn: null` en pedidos pendientes/cancelados.
  - ✅ Inválidos: producto inexistente en mapa (`404`), cooperativa o producto inactivo (`409`), producto de otra cooperativa (`400`), cantidades `0`/negativas/decimales (`400`).
  - ✅ Estados y concurrencia: transición permitida solo desde `pendiente`; rechazo (`409`) al reintentar modificar un pedido `confirmado` o `cancelado`; atomicidad multi-ítem con rollback; y concurrencia simultánea sobre el mismo stock (`[200, 409]`).
  - ❌ Descartado: validar stock (`409`) al momento de crear el pedido (`POST /pedidos`). Según el contrato aprobado en `docs/api-pedidos.md`, el pedido se crea en estado `pendiente` y la reserva/descuento de stock ocurre exclusivamente al confirmarlo (`PATCH /pedidos/:id`).
- Qué mostró la cobertura: Con `npm run test:cov` (4 archivos / 67 tests base en verde), la cobertura global fue de `78.02%` en sentencias/líneas, `91.61%` en ramas y `95.23%` en funciones. En `api/src/pedidos/servicio.ts` alcanzó `97.56%` de líneas, `93.05%` de ramas y `100%` de funciones. Quedaron sin cubrir únicamente guardas defensivas inalcanzables en flujo normal (`INSERT/UPDATE ... RETURNING` vacío en `servicio.ts` y guardas de `res.locals` en `controlador.ts`), además de `servidor.ts` (entrypoint) y `types.ts` (definiciones de tipos).

## Refactors
| Smell | Archivo | Commit |
|---|---|---|
| Inconsistencia tipo–consulta (`FilaProducto` declaraba `stock`, pero `obtenerProductosValidados` no lo seleccionaba en SQL) | `api/src/pedidos/servicio.ts` | `6e5c311` |
| Código duplicado en `UPDATE pedidos` y mapeo de respuesta entre las ramas `'confirmado'` y `'cancelado'` de `actualizarEstadoPedido` | `api/src/pedidos/servicio.ts` | `249678c` |

## Code review (PR: https://github.com/Jozzzue/FeriaAndina/pull/1)
| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| Condición de carrera en `Catalogo.tsx` / `catalogoSlice.ts` al cambiar `cooperativaId` sin abortar ni validar `meta.requestId` | 🟢 correcto | Bug real de concurrencia en React + RTK: una respuesta lenta de una cooperativa anterior puede sobrescribir el estado de la actual. |
| Exposición de mensajes técnicos crudos (`accion.error.message` como `"Failed to fetch"`) en `<p role="alert">` | 🟢 correcto | Solo `!respuesta.ok` pasa por `rejectWithValue`; errores de red o parseo JSON exponen errores internos del runtime al usuario. |
| Paginación no determinista en `GET /productos` por usar `ORDER BY nombre` sin desempate único (`id`) | 🟢 correcto | `productos.nombre` no tiene restricción `UNIQUE` en `esquema.sql`; ante empates, `LIMIT/OFFSET` puede duplicar u omitir ítems entre páginas. |
| Falta de controles de paginación en el frontend (`Catalogo.tsx` solo pide página 1 de 20 ítems) | 🟡 discutible | Técnicamente cierto, pero diferible si el alcance MVP del componente era mostrar la primera página antes de sumar navegación paginada. |
| Validación parcial en `validarProducto` y chequeo estricto `stock === 0` en lugar de `stock <= 0` en `TarjetaProducto.tsx` | 🟡 discutible | Buena práctica defensiva en UI, aunque la base de datos ya impone `CHECK (precio > 0)` y `CHECK (stock >= 0)`. |
| Falta de tests unitarios/integración para `Catalogo.tsx` y `catalogoSlice.ts` | 🟢 correcto | Solo `TarjetaProducto.tsx` tiene tests; los estados `cargando`, `error`, lista vacía y `validarProducto` quedaron sin cobertura. |
| `productos.test.ts` mockea `pool.query` al 100% y omite límites (`cooperativaId=0`, `2147483647`, `pagina` máxima) | 🟢 correcto | Sin prueba contra PostgreSQL real no se valida la sintaxis SQL ni los casos límite de rango entero. |
| Duplicación del tamaño de página (`20`) entre `productos/validaciones.ts` y `productos/servicio.ts` | 🟢 correcto | `MAX_PAGINA_SEGURA` depende de `PRODUCTOS_POR_PAGINA`; mantener el literal duplicado puede desincronizar el cálculo de `OFFSET`. |
| Incorporación de dependencias React/Redux en `web/package.json` frente a la regla de `AGENTS.md` | 🟡 discutible | El propio `AGENTS.md` define el stack React + Redux Toolkit que no estaba instalado en la rama base; solo faltó documentar el aviso en el PR. |
- Mi observación:
  1. `GET /productos` (`api/src/productos/servicio.ts`) no verifica si la cooperativa existe o está activa antes de consultar productos, devolviendo `200 OK` con `[]` para una cooperativa inexistente o dada de baja (a diferencia de `pedidos/servicio.ts`, que responde `404` o `409`).
  2. `AGENTS.md` indica ejecutar `npm run lint`, pero ni `api/package.json` ni `web/package.json` tienen definido un script `lint` ni configuración de linter.

## Seguridad
- npm audit: `api/` (npm audit, 2026-12-08): 7 vulnerabilidades (5 moderate, 2 critical; 0 high/low/info) en dependencias de desarrollo/test (`vitest`/`@vitest/mocker`, `tinypool`, `glob`/`minimatch`/`test-exclude`/`@vitest/coverage-v8`); el fix sugerido requiere `npm audit fix --force` con upgrades semver-major breaking, por lo que no se aplicó sin aprobación. `web/`: 0 vulnerabilidades. Secretos en historial: `git log --all --full-history -- "**/.env*"` no muestra archivos `.env` con secretos; solo aparece `api/.env.example` (plantilla) en el historial. No se leyeron ni modificaron archivos `.env`.
- Vulnerabilidad corregida: Control de acceso roto (IDOR) en `PATCH /pedidos/:id`, donde cualquier usuario podía confirmar o cancelar pedidos pertenecientes a otra cooperativa enumerando el `id` (categoría OWASP: `A01:2025 – Broken Access Control`).
- Test que lo demuestra: Test de integración en `api/src/pedidos/pedidos.integracion.test.ts` que intenta actualizar un pedido de la cooperativa 1 enviando el contexto de la cooperativa 2 (`x-cooperativa-id: 2`); antes del fix devolvía `200 OK` y tras el fix devuelve `404 Not Found` (`{ error: 'Pedido no encontrado' }`).
