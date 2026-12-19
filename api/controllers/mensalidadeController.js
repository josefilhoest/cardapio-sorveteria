import Mensalidade from "../models/Mensalidade.js";
import Estabelecimento from "../models/Estabelecimento.js";

const hoje = () =>
    new Date().toISOString().slice(0, 10);

export async function listarMensalidades(req, res) {
    try {
        const mensalidades =
            await Mensalidade.findAll({
                include: [
                    {
                        model: Estabelecimento,
                        as: "estabelecimento",
                        attributes: ["id", "nome", "nomeFantasia"],
                    },
                ],
                order: [["vencimento", "DESC"]],
            });

        const pendentes = mensalidades.filter(
            (item) =>
                item.status === "PENDENTE" ||
                (
                    item.status !== "PAGA" &&
                    item.status !== "CANCELADA" &&
                    item.vencimento < hoje()
                )
        );

        const pagas = mensalidades.filter(
            (item) => item.status === "PAGA"
        );

        const resumo = {
            total: mensalidades.length,
            pendentes: pendentes.length,
            pagas: pagas.length,
            totalPendente: pendentes.reduce(
                (total, item) => total + Number(item.valor),
                0
            ),
            totalPago: pagas.reduce(
                (total, item) => total + Number(item.valor),
                0
            ),
        };

        const resultado = mensalidades.map((item) => {
            const dados = item.toJSON();
            if (
                dados.status === "PENDENTE" &&
                dados.vencimento < hoje()
            ) {
                dados.statusEfetivo = "VENCIDA";
            } else {
                dados.statusEfetivo = dados.status;
            }
            return dados;
        });

        return res.json({
            resumo,
            mensalidades: resultado,
        });
    } catch (error) {
        console.error(
            "Erro ao listar mensalidades:",
            error
        );
        return res.status(500).json({
            mensagem: "Erro ao listar mensalidades.",
        });
    }
}

export async function criarMensalidade(req, res) {
    try {
        const {
            estabelecimentoId,
            referencia,
            valor,
            vencimento,
            observacao,
        } = req.body;

        if (
            !estabelecimentoId ||
            !referencia ||
            !valor ||
            !vencimento
        ) {
            return res.status(400).json({
                mensagem:
                    "Estabelecimento, referência, valor e vencimento são obrigatórios.",
            });
        }

        if (
            !/^\d{4}-\d{2}$/.test(referencia)
        ) {
            return res.status(400).json({
                mensagem:
                    "A referência deve usar o formato AAAA-MM.",
            });
        }

        if (Number(valor) <= 0) {
            return res.status(400).json({
                mensagem: "O valor deve ser maior que zero.",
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

        const existente =
            await Mensalidade.findOne({
                where: {
                    estabelecimentoId,
                    referencia,
                },
            });

        if (existente) {
            return res.status(409).json({
                mensagem:
                    "Já existe uma mensalidade para esta referência.",
            });
        }

        const mensalidade =
            await Mensalidade.create({
                estabelecimentoId,
                referencia,
                valor: Number(valor).toFixed(2),
                vencimento,
                status: "PENDENTE",
                pagoEm: null,
                observacao:
                    observacao?.trim() || null,
            });

        return res.status(201).json(mensalidade);
    } catch (error) {
        console.error(
            "Erro ao criar mensalidade:",
            error
        );
        return res.status(500).json({
            mensagem: "Erro ao criar mensalidade.",
        });
    }
}

export async function atualizarMensalidade(req, res) {
    try {
        const mensalidade =
            await Mensalidade.findByPk(req.params.id);

        if (!mensalidade) {
            return res.status(404).json({
                mensagem: "Mensalidade não encontrada.",
            });
        }

        const dados = {};

        if (req.body.valor !== undefined) {
            if (Number(req.body.valor) <= 0) {
                return res.status(400).json({
                    mensagem:
                        "O valor deve ser maior que zero.",
                });
            }
            dados.valor =
                Number(req.body.valor).toFixed(2);
        }

        if (req.body.vencimento) {
            dados.vencimento = req.body.vencimento;
        }

        if (req.body.observacao !== undefined) {
            dados.observacao =
                req.body.observacao?.trim() || null;
        }

        if (
            ["PENDENTE", "PAGA", "VENCIDA", "CANCELADA"]
                .includes(req.body.status)
        ) {
            dados.status = req.body.status;

            if (req.body.status === "PAGA") {
                dados.pagoEm =
                    req.body.pagoEm || hoje();
            } else if (req.body.status !== "PAGA") {
                dados.pagoEm = null;
            }
        } else if (req.body.status !== undefined) {
            return res.status(400).json({
                mensagem: "Status inválido.",
            });
        }

        await mensalidade.update(dados);

        return res.json(mensalidade);
    } catch (error) {
        console.error(
            "Erro ao atualizar mensalidade:",
            error
        );
        return res.status(500).json({
            mensagem: "Erro ao atualizar mensalidade.",
        });
    }
}
