
import jwt from "jsonwebtoken";
import Usuario from "../models/Usuario.js";
import Estabelecimento from "../models/Estabelecimento.js";

export async function authMiddleware(req, res, next) {
    try {
        // Buscar o token no cabeçalho Authorization
        const authorization = req.headers.authorization;

        if (!authorization?.startsWith("Bearer ")) {
            return res.status(401).json({
                mensagem: "Token não informado.",
            });
        }

        const token = authorization.slice(7).trim();

        // Verificar assinatura e validade do JWT
        const dados = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Consultar usuário no banco de dados
        const usuario = await Usuario.findByPk(dados.id);

        if (!usuario) {
            return res.status(401).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        if (!usuario.ativo) {
            return res.status(403).json({
                mensagem: "Usuário desativado.",
            });
        }

        if (
            usuario.perfil !== "SUPER_ADMIN" &&
            usuario.estabelecimentoId
        ) {
            const estabelecimento =
                await Estabelecimento.findByPk(
                    usuario.estabelecimentoId
                );

            if (!estabelecimento) {
                return res.status(403).json({
                    mensagem:
                        "Estabelecimento não encontrado.",
                });
            }

            if (!estabelecimento.ativo) {
                return res.status(403).json({
                    mensagem:
                        "Estabelecimento desativado.",
                });
            }

            if (
                estabelecimento.licencaStatus !== "ATIVA"
            ) {
                return res.status(403).json({
                    mensagem:
                        "Licença do estabelecimento bloqueada ou suspensa.",
                });
            }
        }

        // Dados atualizados do usuário autenticado
        req.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil,
            estabelecimentoId: usuario.estabelecimentoId,
        };

        next();
    } catch (error) {
        if (
            error.name === "TokenExpiredError" ||
            error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                mensagem: "Token inválido ou expirado.",
            });
        }

        console.error("Erro na autenticação:", error);

        return res.status(500).json({
            mensagem: "Erro interno na autenticação.",
        });
    }
}
