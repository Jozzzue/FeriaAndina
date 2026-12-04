import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { Producto } from "../types";

type EstadoCarga = "inicial" | "cargando" | "listo" | "error";

interface EstadoCatalogo {
  productos: Producto[];
  estado: EstadoCarga;
  error: string | null;
}

const estadoInicial: EstadoCatalogo = {
  productos: [],
  estado: "inicial",
  error: null,
};

function validarProducto(valor: unknown): Producto {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor) ||
    !("id" in valor) ||
    !("nombre" in valor) ||
    !("precio" in valor) ||
    !("stock" in valor) ||
    typeof valor.id !== "number" ||
    !Number.isFinite(valor.id) ||
    typeof valor.nombre !== "string" ||
    typeof valor.precio !== "number" ||
    !Number.isFinite(valor.precio) ||
    typeof valor.stock !== "number" ||
    !Number.isFinite(valor.stock)
  ) {
    throw new Error("La respuesta contiene un producto inválido.");
  }

  return {
    id: valor.id,
    nombre: valor.nombre,
    precio: valor.precio,
    stock: valor.stock,
  };
}

/**
 * Solicita los productos activos de una cooperativa al endpoint de catálogo.
 *
 * @param cooperativaId Identificador de la cooperativa cuyos productos se consultan.
 * @example dispatch(cargarProductos(12));
 */
export const cargarProductos = createAsyncThunk<
  Producto[],
  number,
  { rejectValue: string }
>(
  "catalogo/cargarProductos",
  async (cooperativaId, { rejectWithValue }) => {
    const respuesta = await fetch(
      `/productos?cooperativaId=${encodeURIComponent(cooperativaId)}`,
    );

    if (!respuesta.ok) {
      return rejectWithValue(
        `No se pudieron cargar los productos (HTTP ${respuesta.status}).`,
      );
    }

    const datos: unknown = await respuesta.json();
    if (!Array.isArray(datos)) {
      throw new Error("La respuesta de productos no es una lista válida.");
    }

    return datos.map(validarProducto);
  },
);

const catalogoSlice = createSlice({
  name: "catalogo",
  initialState: estadoInicial,
  reducers: {},
  extraReducers: (constructor) => {
    constructor
      .addCase(cargarProductos.pending, (estado) => {
        estado.estado = "cargando";
        estado.error = null;
      })
      .addCase(cargarProductos.fulfilled, (estado, accion) => {
        estado.estado = "listo";
        estado.productos = accion.payload;
        estado.error = null;
      })
      .addCase(cargarProductos.rejected, (estado, accion) => {
        estado.estado = "error";
        estado.productos = [];
        estado.error =
          accion.payload ??
          accion.error.message ??
          "No se pudieron cargar los productos.";
      });
  },
});

export default catalogoSlice.reducer;
