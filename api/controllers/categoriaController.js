import { Categoria, Estabelecimento } from "../models/index.js";

function estabelecimentoDoUsuario(req) {
    if (req.usuario?.perfil === "ADMIN_LOJA") {
        return req.usuario.estabelecimentoId;
    }
    return null;
}

export async function criarCategoria(req, res) {
    try {
        const { nome, slug } = req.body;

        if (!nome || !slug) {
            return res.status(400).json({
                mensagem: "Nome e slug são obrigatórios.",
            });
        }

        const estabelecimentoId =
            estabelecimentoDoUsuario(req) ?? req.body.estabelecimentoId;

        if (!estabelecimentoId) {
            return res.status(400).json({
                mensagem: "Estabelecimento é obrigatório.",
            });
        }

        const estabelecimento = await Estabelecimento.findByPk(
            estabelecimentoId
        );

        if (!estabelecimento) {
            return res.status(404).json({
                mensagem: "Estabelecimento não encontrado.",
            });
        }

        const categoria = await Categoria.create({
            nome,
            slug,
            ativa: req.body.ativa !== false,
            estabelecimentoId,
        });

        return res.status(201).json(categoria);
    } catch (error) {
        console.error("Erro ao criar categoria:", error);

        return res.status(500).json({
            mensagem: "Erro ao criar categoria.",
        });
    }
}

export async function listarCategorias(req, res) {
    try {
        const estabelecimentoId =
            req.query.estabelecimentoId
                ? Number(req.query.estabelecimentoId)
                : null;

        const categorias = await Categoria.findAll({
            where: estabelecimentoId
                ? { estabelecimentoId }
                : undefined,
            order: [["nome", "ASC"]],
        });

        return res.json(categorias);
    } catch (error) {
        console.error("Erro ao listar categorias:", error);

        return res.status(500).json({
            mensagem: "Erro ao listar categorias.",
        });
    }
}

export async function atualizarCategoria(req, res) {
    try {
        const categoria = await Categoria.findByPk(req.params.id);

        if (!categoria) {
            return res.status(404).json({
                mensagem: "Categoria não encontrada.",
            });
        }

        const estabelecimentoPermitido =
            estabelecimentoDoUsuario(req);

        if (
            estabelecimentoPermitido &&
            categoria.estabelecimentoId !== estabelecimentoPermitido
        ) {
            return res.status(403).json({
                mensagem: "Você não pode alterar esta categoria.",
            });
        }

        await categoria.update({
            nome: req.body.nome ?? categoria.nome,
            slug: req.body.slug ?? categoria.slug,
            ativa: req.body.ativa ?? categoria.ativa,
        });

        return res.json(categoria);
    } catch (error) {
        console.error("Erro ao atualizar categoria:", error);

        return res.status(500).json({
            mensagem: "Erro ao atualizar categoria.",
        });
    }
}

export async function excluirCategoria(req, res) {
    try {
        const categoria = await Categoria.findByPk(req.params.id);

        if (!categoria) {
            return res.status(404).json({
                mensagem: "Categoria não encontrada.",
            });
        }

        const estabelecimentoPermitido =
            estabelecimentoDoUsuario(req);

        if (
            estabelecimentoPermitido &&
            categoria.estabelecimentoId !== estabelecimentoPermitido
        ) {
            return res.status(403).json({
                mensagem: "Você não pode excluir esta categoria.",
            });
        }

        await categoria.destroy();

        return res.status(204).send();
    } catch (error) {
        console.error("Erro ao excluir categoria:", error);

        return res.status(500).json({
            mensagem: "Erro ao excluir categoria.",
        });
    }
}