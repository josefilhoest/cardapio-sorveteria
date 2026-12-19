import { Router } from "express";
import {
    listarMensalidades,
    criarMensalidade,
    atualizarMensalidade,
} from "../controllers/mensalidadeController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.use(
    authMiddleware,
    verificarPerfil("SUPER_ADMIN")
);

router.get("/", listarMensalidades);
router.post("/", criarMensalidade);
router.patch("/:id", atualizarMensalidade);

export default router;
