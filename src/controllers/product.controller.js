const productService = require("../services/product.service");

async function crear(req, res, next) {
  try {
    const producto = await productService.crearProducto(req.body);
    res.status(201).json(producto);
  } catch (error) {
    next(error);
  }
}

async function listar(req, res, next) {
  try {
    const productos = await productService.listarProductos();
    res.status(200).json(productos);
  } catch (error) {
    next(error);
  }
}

async function obtener(req, res, next) {
  try {
    const producto = await productService.obtenerProducto(req.params.id);
    res.status(200).json(producto);
  } catch (error) {
    next(error);
  }
}

async function eliminar(req, res, next) {
  try {
    const producto = await productService.eliminarProducto(req.params.id);
    res.status(200).json({ mensaje: "Producto eliminado correctamente", producto });
  } catch (error) {
    next(error);
  }
}

module.exports = { crear, listar, obtener, eliminar };
