import { Router } from "express";
import {
    relatorioGeral,
    relatorioEstabelecimento,
} from "../controllers/relatorioController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.use(
    authMiddleware,
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA")
);

router.get("/geral", relatorioGeral);
router.get(
    "/estabelecimento/:id",
    relatorioEstabelecimento
);

export default router;
