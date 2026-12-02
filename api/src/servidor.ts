import type { Server } from 'node:http';
import { app } from './app.js';
import { cerrarPool } from './bd.js';

const PUERTO_POR_DEFECTO = 3000;

/** Obtiene y valida el puerto HTTP desde la variable de entorno PORT. */
function obtenerPuerto(): number {
  const valorPuerto = process.env.PORT;
  if (!valorPuerto) {
    return PUERTO_POR_DEFECTO;
  }

  const puerto = Number(valorPuerto);
  if (!Number.isInteger(puerto) || puerto <= 0 || puerto > 65535) {
    throw new Error(`Puerto inválido en PORT: ${valorPuerto}`);
  }

  return puerto;
}

/** Registra los manejadores de señales para cerrar el servidor y el pool ordenadamente. */
function registrarCierreOrdenado(servidor: Server): void {
  const cerrar = (): void => {
    servidor.close(() => {
      void cerrarPool().finally(() => {
        process.exit(0);
      });
    });
  };

  process.once('SIGINT', cerrar);
  process.once('SIGTERM', cerrar);
}

/** Inicia el servidor HTTP escuchando en el puerto configurado. */
export function iniciarServidor(): Server {
  const puerto = obtenerPuerto();
  const servidor = app.listen(puerto, () => {
    console.log(`API de Feria Andina escuchando en el puerto ${puerto}`);
  });

  registrarCierreOrdenado(servidor);
  return servidor;
}

iniciarServidor();
