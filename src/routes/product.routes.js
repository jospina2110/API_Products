const { Router } = require("express");
const controller = require("../controllers/product.controller");

const router = Router();

router.post("/products", controller.crear);
router.get("/products", controller.listar);
router.get("/products/:id", controller.obtener);
router.delete("/products/:id", controller.eliminar);

module.exports = router;
