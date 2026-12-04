import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../hooks";
import { cargarProductos } from "./catalogoSlice";
import styles from "./Catalogo.module.css";
import { TarjetaProducto } from "./TarjetaProducto";

interface CatalogoProps {
  cooperativaId: number;
}

/**
 * Carga y presenta los productos de una cooperativa, con feedback para cada estado.
 *
 * @param props Identificador de la cooperativa cuyos productos se muestran.
 * @example <Catalogo cooperativaId={12} />
 */
export function Catalogo({ cooperativaId }: CatalogoProps) {
  const dispatch = useAppDispatch();
  const { productos, estado, error } = useAppSelector(
    (state) => state.catalogo,
  );

  useEffect(() => {
    void dispatch(cargarProductos(cooperativaId));
  }, [dispatch, cooperativaId]);

  return (
    <main className={styles.catalogo}>
      <h1 className={styles.titulo}>Catálogo de productos</h1>
      {estado === "cargando" && (
        <p className={styles.mensaje} role="status">
          Cargando productos…
        </p>
      )}
      {estado === "error" && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {estado === "listo" && productos.length === 0 && (
        <p className={styles.mensaje}>No hay productos disponibles.</p>
      )}
      {estado === "listo" && productos.length > 0 && (
        <ul className={styles.grilla}>
          {productos.map((producto) => (
            <li className={styles.elemento} key={producto.id}>
              <TarjetaProducto producto={producto} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
