import { Router } from "express";

import {
    criarProduto,
    listarProdutos,
    atualizarProduto,
    excluirProduto,
} from "../controllers/produtoController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";
import { receberImagemProduto } from "../middlewares/productImageUpload.js";

const router = Router();

router.get("/", listarProdutos);
router.post(
    "/",
    authMiddleware,
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    receberImagemProduto,
    criarProduto
);
router.put(
    "/:id",
    authMiddleware,
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    receberImagemProduto,
    atualizarProduto
);
router.delete("/:id", authMiddleware, verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"), excluirProduto);

export default router;