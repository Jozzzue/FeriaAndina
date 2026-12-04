import { Router } from 'express';
import { obtenerProductosControlador } from './controlador.js';
import { validarConsultaProductos } from './validaciones.js';

/** Router de recursos /productos. */
export const rutasProductos = Router();

rutasProductos.get('/', validarConsultaProductos, obtenerProductosControlador);
