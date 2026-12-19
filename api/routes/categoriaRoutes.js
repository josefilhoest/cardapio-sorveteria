import { Router } from "express";

import {
    criarCategoria,
    listarCategorias,
    atualizarCategoria,
    excluirCategoria,
} from "../controllers/categoriaController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.get("/", listarCategorias);
router.post("/", authMiddleware, verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"), criarCategoria);
router.put("/:id", authMiddleware, verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"), atualizarCategoria);
router.delete("/:id", authMiddleware, verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"), excluirCategoria);

export default router;