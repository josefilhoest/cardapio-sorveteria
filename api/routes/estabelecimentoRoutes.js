import { Router } from "express";
import {
    listarEstabelecimentos,
    criarEstabelecimento,
    atualizarEstabelecimento,
    obterEstabelecimentoPublico,
} from "../controllers/estabelecimentoController.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { verificarPerfil } from "../middlewares/verificarPerfil.js";

const router = Router();

router.get("/publico/:id", obterEstabelecimentoPublico);

router.use(
    authMiddleware,
    verificarPerfil("SUPER_ADMIN")
);

router.get("/", listarEstabelecimentos);
router.post("/", criarEstabelecimento);
router.patch("/:id", atualizarEstabelecimento);

export default router;
