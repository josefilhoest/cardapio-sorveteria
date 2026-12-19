
import { Router } from "express";

import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

// ========================================
// PROTEGER TODAS AS ROTAS ADMINISTRATIVAS
// ========================================

router.use(
    authMiddleware,
    verificarPerfil("SUPER_ADMIN")
);

// ========================================
// TESTAR ACESSO SUPER_ADMIN
// ========================================

router.get("/teste", (req, res) => {
    return res.json({
        mensagem: "Acesso SUPER_ADMIN autorizado!",
        usuario: {
            id: req.usuario.id,
            perfil: req.usuario.perfil,
        },
    });
});

export default router;
