# Bitácora M3 · Catálogo de Feria Andina

## Herramienta usada
Google Antigravity utilizando el comando `/plan` en cada etapa (backend y frontend) y la skill `/nuevo-endpoint` creada en el Módulo 2 para estructurar el endpoint `GET /productos` junto con sus tests y documentación.

## Decisiones sobre el código de la IA

### 1. Endpoint `GET /productos` con consultas parametrizadas y proyección mínima
- Decisión: 🟢 aceptar
- Por qué: La IA respetó la arquitectura en capas (`rutas.ts`, `validaciones.ts`, `controlador.ts`, `servicio.ts`), validó estrictamente `cooperativaId` y `pagina` devolviendo `400` con `{ error }`, usó parámetros SQL (`$1`, `$2`, `$3`) sin concatenar strings, seleccionó únicamente las columnas que usa el front (`id, nombre, precio, stock`) y delegó los fallos internos al middleware global sin exponer errores de PostgreSQL.
- Qué cambié: Ningún cambio estructural; verifiqué la cobertura de Supertest en `productos.test.ts` (39 pruebas pasando) y la documentación generada en `docs/api-productos.md` y JSDoc.

### 2. Instalación de dependencias React/Redux y ubicación en el monorepo
- Decisión: 🟡 ajustar
- Por qué: `web/` solo contaba con TypeScript, Vitest y `calcularTotal.ts`, por lo que faltaban React, Redux Toolkit y Testing Library. Al autorizar únicamente las dependencias mínimas del alcance, el agente ejecutó por error el primer `npm install` en la raíz del repositorio en lugar de hacerlo dentro de `web/`.
- Qué cambié: Eliminé los archivos `package.json` y `package-lock.json` generados accidentalmente en la raíz del repo y redirigí la instalación estrictamente a `web/package.json`, verificando que no se sumaran librerías fuera de alcance.

### 3. Aislamiento del entorno `jsdom` y aserción de moneda en Testing Library
- Decisión: 🟡 ajustar
- Por qué: La IA creó inicialmente un `vitest.config.ts` y un archivo de setup global para correr todo el frontend en `jsdom`, lo cual era innecesario para las pruebas puras existentes (como `calcularTotal.test.ts`). Además, Testing Library normaliza el espacio no separable generado por `Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" })`, haciendo fallar la comparación exacta de texto.
- Qué cambié: Eliminé la configuración global de `jsdom` dejando el entorno Node por defecto y agregando `// @vitest-environment jsdom` solo en `TarjetaProducto.test.tsx`. Ajusté la aserción del precio a la expresión regular `/\$\s*2\.500,00/` para tolerar la normalización de espacios sin debilitar la validación del formato en pesos.

### 4. Estado del catálogo en Redux Toolkit y hooks tipados sin `any`
- Decisión: 🟢 aceptar
- Por qué: El slice `catalogoSlice.ts` usa `createAsyncThunk` (`cargarProductos`) con manejo explícito de los estados `'inicial' | 'cargando' | 'listo' | 'error'` y validación de la respuesta. `Catalogo.tsx` usa exclusivamente `useAppSelector` y `useAppDispatch` (sin `useState` para datos compartidos ni `any`), renderiza con `key={producto.id}` y aplica estilos con CSS Modules.
- Qué cambié: Revisé que `TarjetaProducto.tsx` ocultara el precio y mostrara exactamente `«Sin stock»` cuando `stock === 0`, y confirmé que `npm run typecheck` y `npm test` pasaran sin advertencias.

## Prueba de los tests
- **Frontend (`web/src/catalogo/TarjetaProducto.tsx`):** Modifiqué temporalmente el renderizado condicional para mostrar el precio incluso cuando `producto.stock === 0`. Al correr `npm test` en `web/`, falló el test `'muestra "Sin stock" y oculta el precio cuando no hay existencias'` en `TarjetaProducto.test.tsx` (`expect(screen.queryByText(/\$\s*2\.500,00/)).toBeNull()`). Revertí el cambio y las 10 pruebas volvieron a pasar.
- **Backend (`api/src/productos/validaciones.ts`):** Comenté temporalmente la validación de `pagina` (`pagina < 1` o no entero). Al ejecutar `npm test` en `api/`, falló el caso de Supertest en `productos.test.ts` que comprueba la respuesta `400` con `{ error }` ante paginación inválida. Revertí el cambio y las 39 pruebas volvieron a verde.

## Lo que sumaría al AGENTS.md
- **Ejecución de comandos por carpeta:** Especificar que en este monorepo (`api/` y `web/`), todos los comandos de `npm install`, `npm test` y `npm run typecheck` deben ejecutarse dentro del subproyecto correspondiente y nunca en la raíz del repositorio.
- **Entorno de pruebas del frontend:** Mantener Node como entorno base en Vitest y activar `// @vitest-environment jsdom` únicamente por archivo en los tests de componentes React (`*.test.tsx`).
- **Criterio de terminado (Done):** Ningún endpoint o componente se considera terminado ni entra al repositorio sin código tipado estricto (sin `any`), suite de tests que cubra casos borde (400 / sin stock) y documentación (JSDoc y contrato en `docs/`).