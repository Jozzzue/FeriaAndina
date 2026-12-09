# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-09

### Added
- API de pedidos en Express + TypeScript + PostgreSQL: `POST /pedidos`, `GET /pedidos/:id` y `PATCH /pedidos/:id` (confirmación/cancelación) con validaciones, DTOs y manejo de errores de dominio.
- API de productos: `GET /productos` con filtro por cooperativa, paginación y tests.
- Tests de API con Vitest/Supertest: unitarios de servicio/validaciones y pruebas de integración para pedidos (incluye casos de stock, concurrencia y transiciones de estado).
- Frontend web (React + TypeScript + Redux Toolkit): slice `catalogo` y componente `TarjetaProducto` con tests, y lógica `calcularTotal` para carrito con tests.
- Documentación funcional/técnica del proyecto: especificaciones de API de pedidos y productos, comparativa del módulo 1, y bitácoras de revisión/calidad (módulos 3 y 4).
- `README.md` con guía de instalación, configuración, ejecución, tests y arquitectura del monorepo.
- Especificación OpenAPI 3.0.3 en `docs/openapi.yaml` para endpoints de productos y pedidos.
- `.env.example` (raíz y `api/`) con variables de ejemplo para levantar API y tests (`PORT`, `DATABASE_URL`, `TEST_DATABASE_URL`, `DATABASE_URL_TEST`).
- Pipeline de CI en GitHub Actions (`.github/workflows/ci.yml`) para `pull_request`/`push` a `main` con permisos mínimos, Node 20, servicio PostgreSQL y ejecución de `npm ci`, `npm run lint` y `npm test` en `api` y `web`.
- Scripts de automatización en paquetes: `lint` y `check` en `api` y `web`; `test:unit` y `db:reset` en `api`.
- Comando personalizado de OpenCode `/describir-pr` (`.opencode/commands/describir-pr.md`) para redactar descripciones de PR basadas en diff y commits.

### Changed
- Refactor en servicio de pedidos para unificar la persistencia de cambios de estado y alinear el mapeo de columnas de productos con el tipo de fila esperado.

### Fixed
- Validación de pertenencia de cooperativa en `PATCH /pedidos/:id` para evitar cambios de estado sobre pedidos de otra cooperativa (OWASP A01:2025 - Broken Access Control).

### Security
- Endurecimiento de control de acceso en actualización de estado de pedidos: la cooperativa solicitante debe coincidir con la dueña del pedido (respuesta 404 cuando no corresponde).

## [0.1.0] - 2026-05-12

### Added
- Estructura inicial del monorepo Feria Andina (`api/` y `web/`) con configuración base de TypeScript/Vitest.
- Esquema SQL inicial de base de datos para cooperativas, productos, pedidos y detalle de pedidos.
- Instrucciones para agentes (`AGENTS.md`) y configuración inicial del repositorio (`.gitignore`, archivos base).
