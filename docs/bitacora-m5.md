# Bitácora M5 · Feria Andina se verifica sola

## README
- Qué falló al seguirlo en limpio: Al probar el README en una carpeta limpia (`../feria-andina-clean-test`, clon sin `node_modules` ni `.env`) se detectó que el paso de `.env` era ambiguo: indicaba copiar `.env.example` en raíz como opción general, pero el backend se ejecuta desde `api/` y `npm run start` carga `api/.env` (`--env-file=.env`). También faltaba una ruta clara para correr solo tests unitarios de API sin PostgreSQL: `npm test` en `api/` ejecuta integración y falló por credenciales locales incompatibles con `TEST_DATABASE_URL` por defecto (`autentificación password falló para el usuario «postgres»`), mientras que los tests unitarios sí pasaron (`npm test -- --exclude "src/pedidos/pedidos.integracion.test.ts"`). Además, no se pudieron ejecutar `createdb/psql` porque no estaban en PATH en la máquina de prueba (sí se verificó el flujo de integración y la existencia/carga esperada de `api/test/esquema.sql`).
- Qué corregí: En `README.md` se aclaró que el `.env` efectivo debe estar en `api/.env` (dejando la copia en raíz como opcional), se documentaron mejor las variables (`TEST_DATABASE_URL` principal, `DATABASE_URL` fallback de integración, `DATABASE_URL_TEST` como alias) y la necesidad de ajustar credenciales/host locales. Se agregó alternativa para crear/cargar esquema sin `createdb/psql` en PATH y se separó el flujo de tests de API (check completo con integración vs. comando solo unitarios sin DB, explicando el caso de fallo por credenciales/servicio). En `.env.example` (raíz y `api/.env.example`) se agregó `DATABASE_URL_TEST` con valor de ejemplo seguro.

## OpenAPI
- Diferencias que encontró la comparación: No existía `docs/openapi.yaml`; se creó desde cero (OpenAPI 3.0.3) alineado al código real de `api/src/productos/*` y `api/src/pedidos/*`. Durante la comparación línea por línea se confirmaron coincidencias de rutas, validaciones y respuestas (query params de productos, paginación por defecto/offset, formato de errores, creación/consulta de pedidos y transiciones de estado con códigos `200/201/400/404/409`) y se detectaron discrepancias de documentación frente a `docs/api-pedidos.md`: `PATCH /pedidos/{id}` exige header `x-cooperativa-id` en la implementación real (no estaba documentado) y responde `400` si falta/es inválido; además, si el pedido pertenece a otra cooperativa la API responde `404` (oculta existencia entre cooperativas), comportamiento tampoco documentado en el contrato previo. También se explicitaron en OpenAPI el default de `pagina=1`, el máximo `450359962737050` y el tamaño fijo de página (20) para reflejar la implementación.

## PR y versión
- PR: https://github.com/Jozzzue/FeriaAndina/pull/3
- Versión nueva y por qué (SemVer): `0.2.0` (nueva versión en `CHANGELOG.md`; `api/package.json` y `web/package.json` siguen en `0.1.0`). Se eligió incremento MINOR en etapa pre-1.0 (`0.y.z`) porque desde `0.1.0` se incorporaron funcionalidades retrocompatibles y mejoras de proceso (endpoints de productos/pedidos, web catálogo/carrito, tests, README/OpenAPI, CI, scripts de automatización y comando `/describir-pr`), además de refactors y un fix de seguridad; no se justificaba saltar a `0.5.0` sin releases intermedias etiquetadas.

## Pipeline
- Corrida en rojo: https://github.com/Jozzzue/FeriaAndina/actions/runs/48405878198 · qué test rompí: `web/src/carrito/calcularTotal.test.ts` (caso "calcula el total de un producto con descuento y redondea a 2 decimales"; se cambió temporalmente `toBe(170)` por `toBe(999)`).
- Corrida en verde: https://github.com/Jozzzue/FeriaAndina/actions/runs/48409858247

## Automatizaciones
| Tarea | Script o IA | Por qué |
|---|---|---|
| Verificación estática de API (`tsc --noEmit`) | Script (`npm --prefix api run lint`) | Es determinista, rápido y repetible; usa herramientas ya instaladas (TypeScript) y falla de forma consistente en local/CI. |
| Verificación estática de Web (`tsc --noEmit`) | Script (`npm --prefix web run lint`) | Mismo criterio: chequeo objetivo y automático sin depender de interpretación de IA. |
| Tests unitarios de API (sin DB) | Script (`npm --prefix api run test:unit`) | Permite validar lógica de pedidos/productos de forma confiable y rápida cuando no hay PostgreSQL disponible. |
| Chequeo completo local de API (`typecheck + lint + test:unit`) | Script (`npm --prefix api run check`) | Estandariza una secuencia fija de validación previa a commit/PR y reduce olvidos manuales. |
| Chequeo completo local de Web (`typecheck + lint + test`) | Script (`npm --prefix web run check`) | Misma secuencia fija y reproducible para el frontend; útil en local y como base del CI. |
| Reinicio/carga de esquema de DB de desarrollo/test | Script (`npm --prefix api run db:reset`) | Es una operación mecánica y repetible (`psql` + `api/test/esquema.sql`), ideal para script determinista. |
| CI en GitHub Actions (lint/test en `api` y `web`, con Postgres para API) | Script/automatización declarativa (`.github/workflows/ci.yml`) | Garantiza ejecución automática en cada push/PR con entorno controlado y evidencia de bloqueo en rojo/verde. |
| Redacción de descripción de PR desde diff/commits | IA (comando `/describir-pr` en `.opencode/commands/describir-pr.md`) | Requiere sintetizar cambios y redactar contexto/riesgos con criterio semántico; la IA acelera, pero el resultado se revisa. |

- Lo que decidí no automatizar: El merge final a `main/master` y la aprobación del PR (requiere revisión humana y responsabilidad sobre el riesgo). Tampoco se automatizó la decisión final de versionado SemVer/release tag ni la aceptación de tradeoffs de configuración (por ejemplo exponer o no `PATCH` con header `x-cooperativa-id` en contrato público) porque implican criterio de producto, compatibilidad y comunicación.
