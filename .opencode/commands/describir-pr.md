---
description: Redacta la descripción de un Pull Request usando el diff y los commits contra main
---

Analizá los cambios del branch actual respecto de `main` para preparar la descripción de un Pull Request.

## Contexto a recopilar

Ejecutá y usá como evidencia:
- `git log main..HEAD --oneline`
- `git diff --stat main...HEAD`
- `git diff main...HEAD`

Si `main` no existe localmente, indicá el problema y usá la referencia remota equivalente si está disponible.

## Instrucciones

1. Basate solo en el diff y los commits reales (no inventes cambios).
2. Identificá el objetivo del PR, los archivos/módulos impactados y riesgos técnicos.
3. Redactá la descripción en español, clara y concreta, usando exactamente estas 4 secciones:

## Qué cambia
- Lista breve de cambios concretos (qué se agregó/modificó/eliminó).

## Por qué
- Motivación/problema que resuelve y contexto de negocio o técnico.

## Cómo probarlo
- Pasos concretos para validar (comandos, endpoints, datos de prueba o checks de CI).

## Riesgos
- Riesgos, impactos laterales, migraciones/configuración necesaria o "Sin riesgos conocidos" con justificación breve.

4. Si detectás huecos (tests faltantes, config manual, supuestos), incluilos en **Riesgos** o **Cómo probarlo** según corresponda.
