import type { NextFunction, Request, Response } from 'express';
import { ErrorValidacion } from '../errores.js';

const MAX_ENTERO_PG = 2147483647;
const MAX_PAGINA_SEGURA = Math.floor(Number.MAX_SAFE_INTEGER / 20) + 1;

/** Valores de consulta validados disponibles para el controlador. */
export interface LocalsConsultaProductos {
  cooperativaId?: number;
  pagina?: number;
}

/** Valida un parámetro de consulta como entero positivo, con un máximo opcional. */
function validarEnteroPositivo(
  valor: unknown,
  mensaje: string,
  maximo = Number.MAX_SAFE_INTEGER,
): number {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) {
    throw new ErrorValidacion(mensaje);
  }

  const numero = Number(valor);
  if (!Number.isSafeInteger(numero) || numero < 1 || numero > maximo) {
    throw new ErrorValidacion(mensaje);
  }

  return numero;
}

/** Middleware que valida cooperativaId y pagina para GET /productos. */
export function validarConsultaProductos(
  req: Request,
  res: Response<unknown, LocalsConsultaProductos>,
  next: NextFunction,
): void {
  const cooperativaId = validarEnteroPositivo(
    req.query.cooperativaId,
    'cooperativaId inválido',
    MAX_ENTERO_PG,
  );
  const pagina =
    req.query.pagina === undefined
      ? 1
      : validarEnteroPositivo(
          req.query.pagina,
          'Página inválida',
          MAX_PAGINA_SEGURA,
        );

  res.locals.cooperativaId = cooperativaId;
  res.locals.pagina = pagina;
  next();
}
