import { Op } from "sequelize";
import Estabelecimento from "../models/Estabelecimento.js";
import Mensalidade from "../models/Mensalidade.js";
import { Pedido } from "../models/index.js";

function validarPeriodo(inicio, fim) {
    if (!inicio || !fim) {
        return null;
    }

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(inicio) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(fim) ||
        inicio > fim
    ) {
        return null;
    }

    return { inicio, fim };
}

function dataDoPagamento(periodo) {
    if (!periodo) {
        return undefined;
    }

    return {
        [Op.between]: [
            `${periodo.inicio} 00:00:00`,
            `${periodo.fim} 23:59:59`,
        ],
    };
}

export async function relatorioGeral(req, res) {
    try {
        const periodo = validarPeriodo(
            req.query.inicio,
            req.query.fim
        );

        if (
            (req.query.inicio || req.query.fim) &&
            !periodo
        ) {
            return res.status(400).json({
                mensagem:
                    "Período inválido. Use AAAA-MM-DD.",
            });
        }

        const estabelecimentos =
            await Estabelecimento.findAll();

        const mensalidades =
            await Mensalidade.findAll();

        const filtroPedidos = {
            pago: true,
            status: {
                [Op.ne]: "CANCELADO",
            },
        };
        const dataPagamento = dataDoPagamento(periodo);

        if (dataPagamento) {
            filtroPedidos.updatedAt = dataPagamento;
        }

        const pedidos = await Pedido.findAll({
            where: filtroPedidos,
            attributes: [
                "estabelecimentoId",
                "total",
                "status",
            ],
        });

        const vendasPorEstabelecimento =
            new Map();

        pedidos.forEach((pedido) => {
            const id = pedido.estabelecimentoId;
            const atual =
                vendasPorEstabelecimento.get(id) || {
                    estabelecimentoId: id,
                    pedidos: 0,
                    vendas: 0,
                };

            atual.pedidos += 1;
            atual.vendas += Number(pedido.total || 0);
            vendasPorEstabelecimento.set(id, atual);
        });

        const vendas = [...vendasPorEstabelecimento.values()]
            .sort((a, b) => b.vendas - a.vendas);

        const nomeEstabelecimentos =
            new Map(
                estabelecimentos.map((item) => [
                    item.id,
                    item.nomeFantasia || item.nome,
                ])
            );

        return res.json({
            periodo,
            estabelecimentos: {
                total: estabelecimentos.length,
                ativos: estabelecimentos.filter(
                    (item) => item.ativo
                ).length,
                licencasAtivas: estabelecimentos.filter(
                    (item) =>
                        item.licencaStatus === "ATIVA"
                ).length,
                licencasBloqueadas:
                    estabelecimentos.filter(
                        (item) =>
                            item.licencaStatus ===
                            "BLOQUEADA"
                    ).length,
                licencasSuspensas:
                    estabelecimentos.filter(
                        (item) =>
                            item.licencaStatus ===
                            "SUSPENSA"
                    ).length,
            },
            mensalidades: {
                total: mensalidades.length,
                pendentes: mensalidades.filter(
                    (item) =>
                        item.status === "PENDENTE"
                ).length,
                pagas: mensalidades.filter(
                    (item) => item.status === "PAGA"
                ).length,
                valorPendente:
                    mensalidades
                        .filter(
                            (item) =>
                                item.status === "PENDENTE"
                        )
                        .reduce(
                            (total, item) =>
                                total + Number(item.valor),
                            0
                        ),
            },
            vendas: {
                pedidos: pedidos.length,
                total: pedidos.reduce(
                    (total, item) =>
                        total + Number(item.total || 0),
                    0
                ),
                porEstabelecimento: vendas.map((item) => ({
                    ...item,
                    nome:
                        nomeEstabelecimentos.get(
                            item.estabelecimentoId
                        ) || "Estabelecimento",
                })),
            },
        });
    } catch (error) {
        console.error(
            "Erro ao gerar relatório geral:",
            error
        );
        return res.status(500).json({
            mensagem: "Erro ao gerar relatório geral.",
        });
    }
}

export async function relatorioEstabelecimento(req, res) {
    try {
        const estabelecimentoId =
            req.usuario.perfil === "ADMIN_LOJA"
                ? req.usuario.estabelecimentoId
                : Number(req.params.id);

        const estabelecimento =
            await Estabelecimento.findByPk(estabelecimentoId);

        if (!estabelecimento) {
            return res.status(404).json({
                mensagem: "Estabelecimento não encontrado.",
            });
        }

        const periodo = validarPeriodo(
            req.query.inicio,
            req.query.fim
        );

        if (
            (req.query.inicio || req.query.fim) &&
            !periodo
        ) {
            return res.status(400).json({
                mensagem:
                    "Período inválido. Use AAAA-MM-DD.",
            });
        }

        const filtro = {
            estabelecimentoId: estabelecimento.id,
            pago: true,
            status: {
                [Op.ne]: "CANCELADO",
            },
        };
        const dataPagamento = dataDoPagamento(periodo);

        if (dataPagamento) {
            filtro.updatedAt = dataPagamento;
        }

        const pedidos =
            await Pedido.findAll({
                where: filtro,
                attributes: [
                    "status",
                    "total",
                    "tipoAtendimento",
                ],
            });

        const porStatus = pedidos.reduce(
            (resultado, pedido) => {
                resultado[pedido.status] =
                    (resultado[pedido.status] || 0) + 1;
                return resultado;
            },
            {}
        );

        const vendasPorTipo = pedidos.reduce(
            (resultado, pedido) => {
                resultado[pedido.tipoAtendimento] =
                    (resultado[pedido.tipoAtendimento] ||
                        0) +
                    Number(pedido.total || 0);
                return resultado;
            },
            {}
        );

        return res.json({
            estabelecimento: {
                id: estabelecimento.id,
                nome:
                    estabelecimento.nomeFantasia ||
                    estabelecimento.nome,
                ativo: estabelecimento.ativo,
                licencaStatus:
                    estabelecimento.licencaStatus,
            },
            periodo,
            pedidos: {
                quantidade: pedidos.length,
                total: pedidos.reduce(
                    (total, pedido) =>
                        total + Number(pedido.total || 0),
                    0
                ),
                porStatus,
                vendasPorTipo,
            },
        });
    } catch (error) {
        console.error(
            "Erro ao gerar relatório do estabelecimento:",
            error
        );
        return res.status(500).json({
            mensagem:
                "Erro ao gerar relatório do estabelecimento.",
        });
    }
}
