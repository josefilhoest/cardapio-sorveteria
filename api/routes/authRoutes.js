
import { Router } from "express";
import { login } from "../controllers/authController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import Estabelecimento from "../models/Estabelecimento.js";

const router = Router();

// ========================================
// LOGIN
// ========================================
router.post("/login", login);

// ========================================
// VERIFICAR SESSÃO AUTENTICADA
// ========================================
router.get("/me", authMiddleware, async (req, res) => {
    const estabelecimento =
        req.usuario.perfil === "SUPER_ADMIN"
            ? null
            : await Estabelecimento.findByPk(
                req.usuario.estabelecimentoId,
                {
                    attributes: [
                        "id",
                        "nome",
                        "nomeFantasia",
                        "telefone",
                        "whatsapp",
                        "cidade",
                        "estado",
                        "ativo",
                        "licencaStatus",
                    ],
                }
            );

    return res.json({
        mensagem: "Sessão válida.",
        usuario: req.usuario,
        estabelecimento,
    });
});

export default router;
