const prisma = require("../config/prisma");

async function create(data) {
  return prisma.product.create({ data });
}

async function findAll() {
  return prisma.product.findMany({ orderBy: { createdAt: "desc" } });
}

async function findById(id) {
  return prisma.product.findUnique({ where: { id } });
}

async function remove(id) {
  return prisma.product.delete({ where: { id } });
}

module.exports = { create, findAll, findById, remove };
