import bcrypt from "bcrypt";
import Usuario from "../models/Usuario.js";
import Estabelecimento from "../models/Estabelecimento.js";

const perfisLoja = [
    "ADMIN_LOJA",
    "ATENDENTE",
    "COZINHA",
    "ENTREGADOR",
];

function estabelecimentoPermitido(req) {
    if (req.usuario.perfil === "ADMIN_LOJA") {
        return req.usuario.estabelecimentoId;
    }
    return null;
}

function validarEstabelecimento(req, estabelecimentoId) {
    const permitido = estabelecimentoPermitido(req);

    if (permitido && Number(estabelecimentoId) !== permitido) {
        return false;
    }

    return true;
}

export async function listarUsuarios(req, res) {
    try {
        const permitido = estabelecimentoPermitido(req);
        const estabelecimentoId =
            permitido ||
            (req.query.estabelecimentoId
                ? Number(req.query.estabelecimentoId)
                : null);

        const usuarios = await Usuario.findAll({
            where: estabelecimentoId
                ? { estabelecimentoId }
                : undefined,
            attributes: [
                "id",
                "nome",
                "email",
                "perfil",
                "ativo",
                "estabelecimentoId",
                "ultimoAcesso",
                "createdAt",
            ],
            order: [["nome", "ASC"]],
        });

        return res.json(usuarios);
    } catch (error) {
        console.error("Erro ao listar usuários:", error);

        return res.status(500).json({
            mensagem: "Erro ao listar usuários.",
        });
    }
}

export async function criarUsuario(req, res) {
    try {
        const {
            nome,
            email,
            senha,
            perfil,
            estabelecimentoId,
        } = req.body;

        if (
            !nome ||
            !email ||
            !senha ||
            !perfil ||
            !estabelecimentoId
        ) {
            return res.status(400).json({
                mensagem:
                    "Nome, email, senha, perfil e estabelecimento são obrigatórios.",
            });
        }

        if (
            req.usuario.perfil === "ADMIN_LOJA" &&
            !perfisLoja.includes(perfil)
        ) {
            return res.status(403).json({
                mensagem:
                    "O administrador da loja não pode criar este perfil.",
            });
        }

        if (!validarEstabelecimento(req, estabelecimentoId)) {
            return res.status(403).json({
                mensagem:
                    "Você não pode criar usuários para outro estabelecimento.",
            });
        }

        const estabelecimento =
            await Estabelecimento.findByPk(
                estabelecimentoId
            );

        if (!estabelecimento) {
            return res.status(404).json({
                mensagem: "Estabelecimento não encontrado.",
            });
        }

        const usuarioExistente = await Usuario.findOne({
            where: { email: email.trim().toLowerCase() },
        });

        if (usuarioExistente) {
            return res.status(409).json({
                mensagem: "Já existe um usuário com este email.",
            });
        }

        const senhaHash = await bcrypt.hash(senha, 12);

        const usuario = await Usuario.create({
            nome: nome.trim(),
            email: email.trim().toLowerCase(),
            senhaHash,
            perfil,
            ativo: req.body.ativo !== false,
            estabelecimentoId,
        });

        return res.status(201).json({
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil,
            ativo: usuario.ativo,
            estabelecimentoId: usuario.estabelecimentoId,
        });
    } catch (error) {
        console.error("Erro ao criar usuário:", error);

        return res.status(500).json({
            mensagem: "Erro ao criar usuário.",
        });
    }
}

export async function atualizarUsuario(req, res) {
    try {
        const usuario = await Usuario.findByPk(req.params.id);

        if (!usuario) {
            return res.status(404).json({
                mensagem: "Usuário não encontrado.",
            });
        }

        const permitido = estabelecimentoPermitido(req);

        if (
            permitido &&
            usuario.estabelecimentoId !== permitido
        ) {
            return res.status(403).json({
                mensagem:
                    "Você não pode alterar usuários de outra loja.",
            });
        }

        if (
            req.usuario.perfil === "ADMIN_LOJA" &&
            req.body.perfil &&
            !perfisLoja.includes(req.body.perfil)
        ) {
            return res.status(403).json({
                mensagem:
                    "Este perfil não pode ser atribuído por este usuário.",
            });
        }

        if (
            req.usuario.id === usuario.id &&
            (
                req.body.ativo === false ||
                req.body.perfil &&
                req.body.perfil !== "ADMIN_LOJA"
            )
        ) {
            return res.status(403).json({
                mensagem:
                    "Você não pode desativar sua própria conta nem reduzir seu perfil.",
            });
        }

        if (
            req.body.estabelecimentoId &&
            !validarEstabelecimento(
                req,
                req.body.estabelecimentoId
            )
        ) {
            return res.status(403).json({
                mensagem:
                    "Você não pode alterar o estabelecimento deste usuário.",
            });
        }

        const dados = {};

        if (req.body.nome) {
            dados.nome = req.body.nome.trim();
        }

        if (req.body.email) {
            dados.email =
                req.body.email.trim().toLowerCase();
        }

        if (req.body.perfil) {
            dados.perfil = req.body.perfil;
        }

        if (typeof req.body.ativo === "boolean") {
            dados.ativo = req.body.ativo;
        }

        if (req.body.estabelecimentoId) {
            dados.estabelecimentoId =
                req.body.estabelecimentoId;
        }

        if (req.body.senha) {
            if (req.body.senha.length < 8) {
                return res.status(400).json({
                    mensagem:
                        "A nova senha deve ter pelo menos 8 caracteres.",
                });
            }

            dados.senhaHash =
                await bcrypt.hash(req.body.senha, 12);
        }

        await usuario.update(dados);

        return res.json({
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil,
            ativo: usuario.ativo,
            estabelecimentoId: usuario.estabelecimentoId,
        });
    } catch (error) {
        console.error("Erro ao atualizar usuário:", error);

        return res.status(500).json({
            mensagem: "Erro ao atualizar usuário.",
        });
    }
}
