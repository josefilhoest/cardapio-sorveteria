import { Router } from "express";
import {
    criarPedido,
    listarPedidos,
    atualizarStatusPedido,
} from "../controllers/pedidoController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.post("/", criarPedido);
router.get(
    "/",
    authMiddleware,
    verificarPerfil(
        "SUPER_ADMIN",
        "ADMIN_LOJA",
        "ATENDENTE",
        "COZINHA",
        "ENTREGADOR"
    ),
    listarPedidos
);
router.patch(
    "/:id/status",
    authMiddleware,
    verificarPerfil(
        "SUPER_ADMIN",
        "ADMIN_LOJA",
        "ATENDENTE",
        "COZINHA",
        "ENTREGADOR"
    ),
    atualizarStatusPedido
);

export default router;
