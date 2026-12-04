import type { NextFunction, Request, Response } from 'express';
import { ErrorValidacion } from '../errores.js';
import type { ProductoListadoDTO } from '../types.js';
import { obtenerProductos } from './servicio.js';
import type { LocalsConsultaProductos } from './validaciones.js';

/** Atiende GET /productos y devuelve los productos activos de una cooperativa. */
export async function obtenerProductosControlador(
  _req: Request,
  res: Response<ProductoListadoDTO[], LocalsConsultaProductos>,
  next: NextFunction,
): Promise<void> {
  try {
    const cooperativaId = res.locals.cooperativaId;
    const pagina = res.locals.pagina;
    if (cooperativaId === undefined || pagina === undefined) {
      throw new ErrorValidacion('Consulta de productos inválida');
    }

    const productos = await obtenerProductos(cooperativaId, pagina);
    res.status(200).json(productos);
  } catch (error) {
    next(error);
  }
}
