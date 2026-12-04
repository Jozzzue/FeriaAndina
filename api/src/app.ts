import express, { type Express } from 'express';
import { manejarErrores } from './errores.js';
import { rutasPedidos } from './pedidos/rutas.js';
import { rutasProductos } from './productos/rutas.js';

/** Crea y configura la instancia de Express de la API. */
export function crearApp(): Express {
  const app = express();

  app.use(express.json());

  app.use('/pedidos', rutasPedidos);
  app.use('/productos', rutasProductos);

  app.use(manejarErrores);

  return app;
}

/** Instancia principal de Express para el servidor y las pruebas de integración. */
export const app = crearApp();
