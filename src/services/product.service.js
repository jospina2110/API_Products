const productRepository = require("../repositories/product.repository");

class AppError extends Error {
  constructor(status, message, errores) {
    super(message);
    this.status = status;
    this.errores = errores;
  }
}

function validar(datos) {
  const errores = [];

  if (!datos.nombre || typeof datos.nombre !== "string" || !datos.nombre.trim()) {
    errores.push("'nombre' es obligatorio y debe ser texto");
  }

  if (typeof datos.precio !== "number" || Number.isNaN(datos.precio) || datos.precio < 0) {
    errores.push("'precio' es obligatorio y debe ser un número mayor o igual a 0");
  }

  if (datos.stock !== undefined && (!Number.isInteger(datos.stock) || datos.stock < 0)) {
    errores.push("'stock' debe ser un número entero mayor o igual a 0");
  }

  if (!datos.categoria || typeof datos.categoria !== "string" || !datos.categoria.trim()) {
    errores.push("'categoria' es obligatoria y debe ser texto");
  }

  return errores;
}

function esObjectIdValido(id) {
  return typeof id === "string" && /^[0-9a-fA-F]{24}$/.test(id);
}

async function listarProductos() {
  return productRepository.findAll();
}

async function obtenerProducto(id) {
  if (!esObjectIdValido(id)) {
    throw new AppError(400, "El 'id' proporcionado no es un ObjectId válido");
  }
  const producto = await productRepository.findById(id);
  if (!producto) {
    throw new AppError(404, `No existe un producto con el id ${id}`);
  }
  return producto;
}

async function crearProducto(datos) {
  const errores = validar(datos);
  if (errores.length > 0) {
    throw new AppError(400, "Datos del producto inválidos", errores);
  }

  return productRepository.create({
    nombre: datos.nombre.trim(),
    precio: datos.precio,
    stock: datos.stock ?? 0,
    categoria: datos.categoria.trim(),
  });
}

async function eliminarProducto(id) {
  const producto = await obtenerProducto(id);
  await productRepository.remove(producto.id);
  return producto;
}

module.exports = {
  listarProductos,
  obtenerProducto,
  crearProducto,
  eliminarProducto,
  AppError,
};
