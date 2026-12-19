import { Router } from "express";
import {
    listarMesas,
    criarMesa,
    atualizarMesa,
    abrirMesaPublica,
    fecharComandaMesa,
    pagarPedidoMesa,
} from "../controllers/mesaController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.post("/publico/:id/abrir", abrirMesaPublica);

router.use(authMiddleware);
router.get(
    "/",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    listarMesas
);
router.post(
    "/",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    criarMesa
);
router.patch(
    "/:id",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    atualizarMesa
);
router.post(
    "/:id/pagamentos",
    verificarPerfil("ADMIN_LOJA", "ATENDENTE"),
    pagarPedidoMesa
);
router.post(
    "/:id/fechar-comanda",
    verificarPerfil("ADMIN_LOJA", "ATENDENTE"),
    fecharComandaMesa
);

export default router;
