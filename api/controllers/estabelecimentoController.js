import { Op } from "sequelize";
import Estabelecimento from "../models/Estabelecimento.js";

const licencasPermitidas = [
    "ATIVA",
    "BLOQUEADA",
    "SUSPENSA",
];

export async function obterEstabelecimentoPublico(req, res) {
    try {
        const estabelecimento = await Estabelecimento.findByPk(
            req.params.id,
            {
                attributes: [
                    "id",
                    "nome",
                    "nomeFantasia",
                    "telefone",
                    "whatsapp",
                    "ativo",
                    "licencaStatus",
                ],
            }
        );

        if (
            !estabelecimento ||
            !estabelecimento.ativo ||
            estabelecimento.licencaStatus !== "ATIVA"
        ) {
            return res.status(404).json({
                mensagem: "Cardápio indisponível.",
            });
        }

        return res.json(estabelecimento);
    } catch (error) {
        console.error("Erro ao buscar estabelecimento público:", error);
        return res.status(500).json({
            mensagem: "Erro ao carregar o estabelecimento.",
        });
    }
}

export async function listarEstabelecimentos(req, res) {
    try {
        const estabelecimentos =
            await Estabelecimento.findAll({
                order: [["nome", "ASC"]],
            });

        const resumo = {
            total: estabelecimentos.length,
            ativos: estabelecimentos.filter(
                (item) => item.ativo
            ).length,
            licencasAtivas: estabelecimentos.filter(
                (item) =>
                    item.licencaStatus === "ATIVA"
            ).length,
            licencasBloqueadas: estabelecimentos.filter(
                (item) =>
                    item.licencaStatus === "BLOQUEADA"
            ).length,
            licencasSuspensas: estabelecimentos.filter(
                (item) =>
                    item.licencaStatus === "SUSPENSA"
            ).length,
        };

        return res.json({
            resumo,
            estabelecimentos,
        });
    } catch (error) {
        console.error(
            "Erro ao listar estabelecimentos:",
            error
        );

        return res.status(500).json({
            mensagem: "Erro ao listar estabelecimentos.",
        });
    }
}

export async function criarEstabelecimento(req, res) {
    try {
        const {
            nome,
            nomeFantasia,
            telefone,
            whatsapp,
            endereco,
            cidade,
            estado,
            licencaStatus,
            inicioLicenca,
            observacao,
        } = req.body;

        if (!nome?.trim()) {
            return res.status(400).json({
                mensagem: "O nome do estabelecimento é obrigatório.",
            });
        }

        if (
            licencaStatus &&
            !licencasPermitidas.includes(licencaStatus)
        ) {
            return res.status(400).json({
                mensagem: "Status de licença inválido.",
            });
        }

        const existente = await Estabelecimento.findOne({
            where: {
                [Op.or]: [
                    { nome: nome.trim() },
                    nomeFantasia?.trim()
                        ? { nomeFantasia: nomeFantasia.trim() }
                        : { nome: "__NENHUM__" },
                ],
            },
        });

        if (existente) {
            return res.status(409).json({
                mensagem:
                    "Já existe um estabelecimento com este nome.",
            });
        }

        const estabelecimento =
            await Estabelecimento.create({
                nome: nome.trim(),
                nomeFantasia: nomeFantasia?.trim() || null,
                telefone: telefone?.trim() || null,
                whatsapp: whatsapp?.trim() || null,
                endereco: endereco?.trim() || null,
                cidade: cidade?.trim() || null,
                estado: estado?.trim().toUpperCase() || null,
                ativo: req.body.ativo !== false,
                licencaStatus:
                    licencaStatus || "ATIVA",
                inicioLicenca:
                    inicioLicenca || null,
                observacao:
                    observacao?.trim() || null,
            });

        return res.status(201).json(estabelecimento);
    } catch (error) {
        console.error(
            "Erro ao criar estabelecimento:",
            error
        );

        return res.status(500).json({
            mensagem: "Erro ao criar estabelecimento.",
        });
    }
}

export async function atualizarEstabelecimento(req, res) {
    try {
        const estabelecimento =
            await Estabelecimento.findByPk(req.params.id);

        if (!estabelecimento) {
            return res.status(404).json({
                mensagem: "Estabelecimento não encontrado.",
            });
        }

        if (
            req.body.licencaStatus &&
            !licencasPermitidas.includes(
                req.body.licencaStatus
            )
        ) {
            return res.status(400).json({
                mensagem: "Status de licença inválido.",
            });
        }

        const dados = {};

        [
            "nome",
            "nomeFantasia",
            "telefone",
            "whatsapp",
            "endereco",
            "cidade",
            "estado",
            "licencaStatus",
            "inicioLicenca",
            "observacao",
        ].forEach((campo) => {
            if (req.body[campo] !== undefined) {
                dados[campo] =
                    typeof req.body[campo] === "string"
                        ? req.body[campo].trim()
                        : req.body[campo];
            }
        });

        if (dados.estado) {
            dados.estado = dados.estado
                .toUpperCase()
                .slice(0, 2);
        }

        if (typeof req.body.ativo === "boolean") {
            dados.ativo = req.body.ativo;
        }

        await estabelecimento.update(dados);

        return res.json(estabelecimento);
    } catch (error) {
        console.error(
            "Erro ao atualizar estabelecimento:",
            error
        );

        return res.status(500).json({
            mensagem: "Erro ao atualizar estabelecimento.",
        });
    }
}
