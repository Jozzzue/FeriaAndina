// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Producto } from "../types";
import { TarjetaProducto } from "./TarjetaProducto";

const producto: Producto = {
  id: 1,
  nombre: "Chalina tejida a telar",
  precio: 2500,
  stock: 5,
};

afterEach(cleanup);

describe("TarjetaProducto", () => {
  it("muestra el nombre del producto como encabezado", () => {
    render(<TarjetaProducto producto={producto} />);

    expect(
      screen.getByRole("heading", { level: 2, name: producto.nombre }),
    ).toBeTruthy();
  });

  it("muestra el precio formateado en pesos argentinos", () => {
    render(<TarjetaProducto producto={producto} />);

    expect(
      screen.getByText(/\$\s*2\.500,00/),
    ).toBeTruthy();
  });

  it("muestra el stock disponible", () => {
    render(<TarjetaProducto producto={producto} />);

    expect(screen.getByText("Stock disponible: 5")).toBeTruthy();
  });

  it('muestra "Sin stock" y oculta el precio cuando no hay existencias', () => {
    const productoAgotado = { ...producto, stock: 0 };
    render(<TarjetaProducto producto={productoAgotado} />);

    expect(screen.getByText("Sin stock", { exact: true })).toBeTruthy();
    expect(screen.queryByText(/\$\s*2\.500,00/)).toBeNull();
  });
});
