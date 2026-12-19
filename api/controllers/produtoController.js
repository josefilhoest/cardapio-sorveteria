import { unlink } from "node:fs/promises";
import {
    Produto,
    Categoria,
    Estabelecimento,
} from "../models/index.js";

function estabelecimentoDoUsuario(req) {
    if (req.usuario?.perfil === "ADMIN_LOJA") {
        return req.usuario.estabelecimentoId;
    }
    return null;
}

function lerBooleano(valor, padrao) {
    if (valor === undefined) {
        return padrao;
    }

    if (valor === true || valor === "true" || valor === "1") {
        return true;
    }

    if (valor === false || valor === "false" || valor === "0") {
        return false;
    }

    return null;
}

function imagemEnviada(req) {
    return req.file
        ? `/uploads/produtos/${req.file.filename}`
        : req.body.imagem;
}

async function descartarImagemEnviada(req) {
    if (!req.file?.path) {
        return;
    }

    try {
        await unlink(req.file.path);
    } catch (error) {
        console.error("Erro ao remover imagem rejeitada:", error);
    }
}

export async function criarProduto(req, res) {
    let imagemPersistida = false;

    try {
        const {
            nome,
            descricao,
            preco,
            categoriaId,
        } = req.body;
        const disponivel = lerBooleano(req.body.disponivel, true);
        const ativo = lerBooleano(req.body.ativo, true);

        if (
            !nome ||
            !preco ||
            !categoriaId ||
            disponivel === null ||
            ativo === null
        ) {
            return res.status(400).json({
                mensagem: "Informe nome, preço, categoria e opções válidas.",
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

        const categoria = await Categoria.findOne({
            where: {
                id: categoriaId,
                estabelecimentoId,
            },
        });

        if (!categoria) {
            return res.status(404).json({
                mensagem: "Categoria não encontrada.",
            });
        }

        const produto = await Produto.create({
            nome,
            descricao,
            preco,
            imagem: imagemEnviada(req),
            categoriaId,
            disponivel,
            ativo,
            estabelecimentoId,
        });
        imagemPersistida = Boolean(req.file);

        return res.status(201).json(produto);
    } catch (error) {
        console.error("Erro ao criar produto:", error);

        return res.status(500).json({
            mensagem: "Erro ao criar produto.",
        });
    } finally {
        if (!imagemPersistida) {
            await descartarImagemEnviada(req);
        }
    }
}

export async function listarProdutos(req, res) {
    try {
        const estabelecimentoId =
            req.query.estabelecimentoId
                ? Number(req.query.estabelecimentoId)
                : null;

        const produtos = await Produto.findAll({
            where: estabelecimentoId
                ? { estabelecimentoId }
                : undefined,
            include: [
                {
                    model: Categoria,
                    as: "categoria",
                    attributes: ["id", "nome", "slug"],
                },
            ],
            order: [["nome", "ASC"]],
        });

        return res.json(produtos);
    } catch (error) {
        console.error("Erro ao listar produtos:", error);

        return res.status(500).json({
            mensagem: "Erro ao listar produtos.",
        });
    }
}

export async function atualizarProduto(req, res) {
    let imagemPersistida = false;

    try {
        const produto = await Produto.findByPk(req.params.id);

        if (!produto) {
            return res.status(404).json({
                mensagem: "Produto não encontrado.",
            });
        }

        const estabelecimentoPermitido =
            estabelecimentoDoUsuario(req);

        if (
            estabelecimentoPermitido &&
            produto.estabelecimentoId !== estabelecimentoPermitido
        ) {
            return res.status(403).json({
                mensagem: "Você não pode alterar este produto.",
            });
        }

        const categoriaId =
            req.body.categoriaId ?? produto.categoriaId;

        const categoria = await Categoria.findOne({
            where: {
                id: categoriaId,
                estabelecimentoId: produto.estabelecimentoId,
            },
        });

        if (!categoria) {
            return res.status(400).json({
                mensagem: "Categoria inválida para este estabelecimento.",
            });
        }

        const disponivel = lerBooleano(
            req.body.disponivel,
            produto.disponivel
        );
        const ativo = lerBooleano(req.body.ativo, produto.ativo);

        if (disponivel === null || ativo === null) {
            return res.status(400).json({
                mensagem: "As opções de disponibilidade são inválidas.",
            });
        }

        await produto.update({
            nome: req.body.nome ?? produto.nome,
            descricao:
                req.body.descricao ?? produto.descricao,
            preco: req.body.preco ?? produto.preco,
            imagem: req.file
                ? imagemEnviada(req)
                : req.body.imagem ?? produto.imagem,
            categoriaId,
            disponivel,
            ativo,
        });
        imagemPersistida = Boolean(req.file);

        return res.json(produto);
    } catch (error) {
        console.error("Erro ao atualizar produto:", error);

        return res.status(500).json({
            mensagem: "Erro ao atualizar produto.",
        });
    } finally {
        if (!imagemPersistida) {
            await descartarImagemEnviada(req);
        }
    }
}

export async function excluirProduto(req, res) {
    try {
        const produto = await Produto.findByPk(req.params.id);

        if (!produto) {
            return res.status(404).json({
                mensagem: "Produto não encontrado.",
            });
        }

        const estabelecimentoPermitido =
            estabelecimentoDoUsuario(req);

        if (
            estabelecimentoPermitido &&
            produto.estabelecimentoId !== estabelecimentoPermitido
        ) {
            return res.status(403).json({
                mensagem: "Você não pode excluir este produto.",
            });
        }

        await produto.destroy();

        return res.status(204).send();
    } catch (error) {
        console.error("Erro ao excluir produto:", error);

        return res.status(500).json({
            mensagem: "Erro ao excluir produto.",
        });
    }
}