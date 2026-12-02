import { Pool, type PoolClient, type PoolConfig } from 'pg';

/** Construye la configuración del pool usando DATABASE_URL o variables PG* del entorno. */
function crearConfiguracionPool(): PoolConfig {
  const urlConexion = process.env.DATABASE_URL;
  return urlConexion ? { connectionString: urlConexion } : {};
}

/** Pool compartido de conexiones a PostgreSQL. */
export const pool = new Pool(crearConfiguracionPool());

/** Ejecuta una operación dentro de una transacción atómica (BEGIN / COMMIT / ROLLBACK). */
export async function ejecutarTransaccion<T>(
  operacion: (cliente: PoolClient) => Promise<T>,
): Promise<T> {
  const cliente = await pool.connect();

  try {
    await cliente.query('BEGIN');
    const resultado = await operacion(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
}

/** Cierra todas las conexiones activas del pool. */
export async function cerrarPool(): Promise<void> {
  await pool.end();
}
