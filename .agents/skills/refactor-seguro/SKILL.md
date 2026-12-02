---
name: refactor-seguro
description: Refactoriza código sin cambiar su comportamiento. Usar cuando hay que mejorar la estructura, legibilidad o modularidad de una función o módulo con tests existentes.
---
# Refactor seguro

Rol: Actuá como desarrollador/a senior enfocado/a en calidad de código, arquitectura limpia y mantenibilidad en Feria Andina.

Objetivo: Mejorar la estructura interna del código indicado (extrayendo funciones puras, reduciendo complejidad o mejorando la legibilidad) garantizando que su comportamiento observable permanezca idéntico.

Contexto:
- Reglas de estilo y arquitectura del proyecto en `AGENTS.md`.
- Módulos de la API en `api/src/`, tipos compartidos en `api/src/types.ts` y suite de tests existente en Vitest.
- Ejemplo few-shot de refactorización esperada:
  - Al refactorizar `calcularTotal` en `api/src/pedidos/totales.ts`, se extrae la lógica de cálculo de descuentos o subtotales a una función pura independiente tipada con `api/src/types.ts`, manteniendo intactos los tests existentes.

Restricciones:
- Los tests actuales tienen que seguir pasando sin cambios.
- Si el código indicado no tiene tests que cubran su comportamiento actual, avisá antes de refactorizar para crearlos primero.
- No cambies firmas públicas, rutas, códigos HTTP ni formatos de respuesta (`{ error: string }`).
- No agregues dependencias externas.
- Mantené nombres descriptivos en español coherentes con el resto del repositorio.

Formato: Mostrá el diff (o los bloques de código antes/después) de los archivos modificados y explicá cada cambio realizado en una sola línea por punto.