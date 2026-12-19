import { Router } from "express";
import {
    criarUsuario,
    listarUsuarios,
    atualizarUsuario,
} from "../controllers/usuarioController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.use(authMiddleware);

router.get(
    "/",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    listarUsuarios
);

router.post(
    "/",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    criarUsuario
);

router.patch(
    "/:id",
    verificarPerfil("SUPER_ADMIN", "ADMIN_LOJA"),
    atualizarUsuario
);

export default router;
