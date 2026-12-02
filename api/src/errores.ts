import type { NextFunction, Request, Response } from 'express';
import type { ErrorRespuestaDTO } from './types.js';

/** Error base de dominio con código de estado HTTP asociado. */
export class ErrorApi extends Error {
  readonly codigoHttp: number;

  constructor(codigoHttp: number, mensaje: string) {
    super(mensaje);
    this.name = new.target.name;
    this.codigoHttp = codigoHttp;
  }
}

/** Error de validación de datos de entrada (400 Bad Request). */
export class ErrorValidacion extends ErrorApi {
  constructor(mensaje: string) {
    super(400, mensaje);
  }
}

/** Error cuando el recurso solicitado no existe (404 Not Found). */
export class ErrorNoEncontrado extends ErrorApi {
  constructor(mensaje: string) {
    super(404, mensaje);
  }
}

/** Error de conflicto de negocio o estado inválido (409 Conflict). */
export class ErrorConflicto extends ErrorApi {
  constructor(mensaje: string) {
    super(409, mensaje);
  }
}

/** Determina si el error proviene de un cuerpo JSON malformado al parsear la petición. */
function esErrorJsonMalformado(error: unknown): boolean {
  if (!(error instanceof SyntaxError)) {
    return false;
  }

  const errorParseo = error as SyntaxError & {
    status?: unknown;
    type?: unknown;
  };

  return (
    errorParseo.status === 400 &&
    ('body' in error || errorParseo.type === 'entity.parse.failed')
  );
}

/** Middleware global que serializa todas las respuestas de error como { error: string }. */
export function manejarErrores(
  error: unknown,
  _req: Request,
  res: Response<ErrorRespuestaDTO>,
  _next: NextFunction,
): void {
  if (esErrorJsonMalformado(error)) {
    res.status(400).json({ error: 'JSON inválido' });
    return;
  }

  if (error instanceof ErrorApi) {
    res.status(error.codigoHttp).json({ error: error.message });
    return;
  }

  console.error('Error inesperado en la API:', error);
  res.status(500).json({ error: 'Error interno del servidor' });
}
