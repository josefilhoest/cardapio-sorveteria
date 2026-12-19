import { Op } from "sequelize";
import sequelize from "../config/database.js";
import {
    Estabelecimento,
    Pedido,
    PedidoItem,
    Produto,
    Mesa,
    Comanda,
} from "../models/index.js";

const taxasEntrega = {
    palmeira: 2,
    "pedro-novo": 3,
    "corrego-cajueiro": 5,
    "corrego-apos-igreja": 10,
    "alto-alegre": 12,
    "varzea-redonda": 7,
    pirangi: 7,
    "pirangi-pedro-poe": 8,
};

const statusPermitidos = [
    "NOVO",
    "EM_PRODUCAO",
    "PRONTO",
    "SAIU_PARA_ENTREGA",
    "ENTREGUE",
    "FINALIZADO",
    "CANCELADO",
];

const transicoesMesaPorPerfil = {
    ADMIN_LOJA: {
        NOVO: ["CANCELADO"],
    },
    COZINHA: {
        NOVO: ["EM_PRODUCAO"],
        EM_PRODUCAO: ["PRONTO"],
    },
};

function estabelecimentoDaConsulta(req) {
    if (
        req.usuario?.perfil === "ADMIN_LOJA" ||
        req.usuario?.perfil === "ATENDENTE" ||
        req.usuario?.perfil === "COZINHA" ||
        req.usuario?.perfil === "ENTREGADOR"
    ) {
        return req.usuario.estabelecimentoId;
    }
    return req.query.estabelecimentoId
        ? Number(req.query.estabelecimentoId)
        : null;
}

function encontrarProduto(produtos, item) {
    const referencia = String(item.produtoId);

    return produtos.find(
        (produto) =>
            String(produto.id) === referencia ||
            produto.nome === item.nomeProduto
    );
}

export async function criarPedido(req, res) {
    const {
        estabelecimentoId,
        nomeCliente,
        enderecoEntrega,
        bairroId,
        bairro,
        formaPagamento,
        trocoPara,
        observacao,
        itens,
        mesaId,
        comandaId,
    } = req.body;

    const pedidoMesa = Boolean(mesaId);

    if (!estabelecimentoId || !itens?.length) {
        return res.status(400).json({
            mensagem: "Dados obrigatórios do pedido não informados.",
        });
    }

    if (
        typeof nomeCliente !== "string" ||
        !nomeCliente.trim() ||
        nomeCliente.trim().length > 120
    ) {
        return res.status(400).json({
            mensagem: "Informe o nome do cliente (até 120 caracteres).",
        });
    }

    if (
        !pedidoMesa &&
        (!enderecoEntrega || !bairroId)
    ) {
        return res.status(400).json({
            mensagem: "Dados obrigatórios do pedido não informados.",
        });
    }

    if (!pedidoMesa && !(bairroId in taxasEntrega)) {
        return res.status(400).json({
            mensagem: "Localidade de entrega inválida.",
        });
    }

    try {
        const estabelecimento = await Estabelecimento.findByPk(
            estabelecimentoId
        );

        if (!estabelecimento || !estabelecimento.ativo) {
            return res.status(404).json({
                mensagem: "Estabelecimento não encontrado ou inativo.",
            });
        }

        if (
            estabelecimento.licencaStatus === "BLOQUEADA" ||
            estabelecimento.licencaStatus === "SUSPENSA"
        ) {
            return res.status(403).json({
                mensagem: "Este estabelecimento está indisponível.",
            });
        }

        const pedidoCriado = await sequelize.transaction(
            async (transacao) => {
                const produtos = await Produto.findAll({
                    where: {
                        estabelecimentoId,
                        ativo: true,
                        disponivel: true,
                    },
                    transaction: transacao,
                });

                const todosProdutosValidos = itens.every((item) =>
                    Boolean(encontrarProduto(produtos, item))
                );

                if (!todosProdutosValidos) {
                    throw new Error("PRODUTO_INVALIDO");
                }

                const ultimoPedido = await Pedido.findOne({
                    where: { estabelecimentoId },
                    order: [["numeroPedido", "DESC"]],
                    transaction: transacao,
                });

                const numeroPedido =
                    (ultimoPedido?.numeroPedido || 0) + 1;

                let mesa = null;
                let comanda = null;

                if (pedidoMesa) {
                    mesa = await Mesa.findOne({
                        where: {
                            id: Number(mesaId),
                            estabelecimentoId,
                            ativa: true,
                        },
                        transaction: transacao,
                        lock: transacao.LOCK.UPDATE,
                    });

                    if (!mesa) {
                        throw new Error("MESA_INVALIDA");
                    }

                    comanda = await Comanda.findOne({
                        where: {
                            id: Number(comandaId),
                            mesaId: mesa.id,
                            estabelecimentoId,
                            status: "ABERTA",
                        },
                        transaction: transacao,
                        lock: transacao.LOCK.UPDATE,
                    });

                    if (!comanda) {
                        throw new Error("COMANDA_INVALIDA");
                    }
                }

                const subtotal = itens.reduce((total, item) => {
                    const produto = encontrarProduto(produtos, item);

                    if (item.tipoPreco === "PESO") {
                        return total;
                    }

                    const quantidade =
                        Number.isInteger(item.quantidade) &&
                        item.quantidade > 0
                            ? item.quantidade
                            : 1;

                    return total +
                        Number(produto.preco) * quantidade;
                }, 0);

                const taxaEntrega =
                    pedidoMesa ? 0 : taxasEntrega[bairroId];

                const pedido = await Pedido.create(
                    {
                        estabelecimentoId,
                        numeroPedido,
                        tipoAtendimento:
                            pedidoMesa ? "MESA" : "DELIVERY",
                        status: "NOVO",
                        nomeCliente: nomeCliente.trim(),
                        enderecoEntrega:
                            pedidoMesa
                                ? null
                                : enderecoEntrega.trim(),
                        bairro:
                            pedidoMesa
                                ? `Mesa ${mesa.numero}`
                                : bairro || bairroId,
                        comandaId:
                            pedidoMesa ? comanda.id : null,
                        taxaEntrega,
                        formaPagamento:
                            formaPagamento === "DINHEIRO"
                                ? "DINHEIRO"
                                : formaPagamento === "PIX"
                                  ? "PIX"
                                  : formaPagamento === "CARTAO"
                                    ? "CARTAO"
                                    : "NAO_DEFINIDO",
                        trocoPara:
                            trocoPara !== undefined && trocoPara !== null
                                ? Number(trocoPara)
                                : null,
                        subtotal,
                        total: subtotal + taxaEntrega,
                        observacao: observacao?.trim() || null,
                    },
                    { transaction: transacao }
                );

                await PedidoItem.bulkCreate(
                    itens.map((item) => {
                        const produto = encontrarProduto(produtos, item);

                        const porPeso =
                            item.tipoPreco === "PESO";

                        return {
                            pedidoId: pedido.id,
                            produtoId: produto.id,
                            quantidade:
                                porPeso
                                    ? 1
                                    : item.quantidade || 1,
                            tipoPreco: porPeso ? "PESO" : "FIXO",
                            valorUnitario:
                                porPeso
                                    ? null
                                    : produto.preco,
                            pesoGramas:
                                porPeso
                                    ? item.pesoGramas || null
                                    : null,
                            valorFinal:
                                porPeso
                                    ? null
                                    : Number(produto.preco) *
                                      (item.quantidade || 1),
                            observacao:
                                item.complementos?.length
                                    ? `Complementos: ${item.complementos
                                        .map(
                                            (complemento) =>
                                                complemento.nome
                                        )
                                        .join(", ")}`
                                    : null,
                        };
                    }),
                    { transaction: transacao }
                );

                if (pedidoMesa) {
                    await comanda.update(
                        {
                            subtotal:
                                Number(comanda.subtotal || 0) +
                                subtotal,
                            total:
                                Number(comanda.total || 0) +
                                subtotal,
                        },
                        { transaction: transacao }
                    );
                    await mesa.update(
                        { status: "OCUPADA" },
                        { transaction: transacao }
                    );
                }

                return pedido;
            }
        );

        return res.status(201).json({
            mensagem: "Pedido registrado com sucesso.",
            pedido: pedidoCriado,
        });
    } catch (error) {
        if (error.message === "MESA_INVALIDA") {
            return res.status(404).json({
                mensagem: "Mesa não encontrada ou indisponível.",
            });
        }

        if (error.message === "COMANDA_INVALIDA") {
            return res.status(409).json({
                mensagem: "A comanda desta mesa não está aberta.",
            });
        }

        if (error.message === "PRODUTO_INVALIDO") {
            return res.status(400).json({
                mensagem:
                    "Um ou mais produtos estão indisponíveis.",
            });
        }

        console.error("Erro ao criar pedido:", error);

        return res.status(500).json({
            mensagem: "Erro ao registrar pedido.",
        });
    }
}

export async function listarPedidos(req, res) {
    try {
        const estabelecimentoId =
            estabelecimentoDaConsulta(req);
        const where = estabelecimentoId
            ? { estabelecimentoId }
            : {};

        if (req.query.fila === "ativa") {
            where.pago = false;
            where.status = { [Op.ne]: "CANCELADO" };
        }

        const pedidos = await Pedido.findAll({
            where,
            include: [
                {
                    model: Comanda,
                    as: "comanda",
                    include: [
                        {
                            model: Mesa,
                            as: "mesa",
                            attributes: ["id", "numero", "nome", "status"],
                        },
                    ],
                },
                {
                    model: PedidoItem,
                    as: "itens",
                    include: [
                        {
                            model: Produto,
                            as: "produto",
                            attributes: ["id", "nome", "imagem"],
                        },
                    ],
                },
            ],
            order: [["createdAt", "DESC"]],
        });

        return res.json(pedidos);
    } catch (error) {
        console.error("Erro ao listar pedidos:", error);

        return res.status(500).json({
            mensagem: "Erro ao listar pedidos.",
        });
    }
}

export async function atualizarStatusPedido(req, res) {
    try {
        if (!statusPermitidos.includes(req.body.status)) {
            return res.status(400).json({
                mensagem: "Status inválido.",
            });
        }

        const pedido = await Pedido.findByPk(req.params.id);

        if (!pedido) {
            return res.status(404).json({
                mensagem: "Pedido não encontrado.",
            });
        }

        if (
            req.usuario?.perfil !== "SUPER_ADMIN" &&
            pedido.estabelecimentoId !==
                req.usuario.estabelecimentoId
        ) {
            return res.status(403).json({
                mensagem: "Você não pode alterar este pedido.",
            });
        }

        const statusPermitidosPorPerfil = {
            ATENDENTE: ["NOVO", "EM_PRODUCAO", "PRONTO", "CANCELADO"],
            COZINHA: ["EM_PRODUCAO", "PRONTO"],
            ENTREGADOR: ["SAIU_PARA_ENTREGA", "ENTREGUE", "FINALIZADO"],
        };
        const statusPermitidosPerfil =
            statusPermitidosPorPerfil[req.usuario.perfil];

        if (
            statusPermitidosPerfil &&
            !statusPermitidosPerfil.includes(req.body.status)
        ) {
            return res.status(403).json({
                mensagem:
                    "Seu perfil não pode alterar este status.",
            });
        }

        if (
            pedido.tipoAtendimento === "MESA" &&
            req.usuario.perfil !== "SUPER_ADMIN"
        ) {
            const transicoesPermitidas =
                transicoesMesaPorPerfil[req.usuario.perfil]?.[
                    pedido.status
                ] || [];

            if (!transicoesPermitidas.includes(req.body.status)) {
                return res.status(409).json({
                    mensagem:
                        "O pedido de mesa precisa seguir o fluxo do atendimento e da cozinha.",
                });
            }
        }

        await pedido.update({ status: req.body.status });

        return res.json(pedido);
    } catch (error) {
        console.error("Erro ao atualizar pedido:", error);

        return res.status(500).json({
            mensagem: "Erro ao atualizar pedido.",
        });
    }
}
