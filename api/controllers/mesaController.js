import sequelize from "../config/database.js";
import Mesa from "../models/Mesa.js";
import Comanda from "../models/Comanda.js";
import Pedido from "../models/Pedido.js";
import Estabelecimento from "../models/Estabelecimento.js";

function emCentavos(valor) {
    return Math.round(Number(valor || 0) * 100);
}

export async function abrirMesaPublica(req, res) {
    try {
        const resultado = await sequelize.transaction(
            async (transacao) => {
                const mesa = await Mesa.findByPk(req.params.id, {
                    transaction: transacao,
                    lock: transacao.LOCK.UPDATE,
                });

                if (!mesa || !mesa.ativa) {
                    return { erro: "MESA_INDISPONIVEL" };
                }

                const estabelecimento =
                    await Estabelecimento.findByPk(
                        mesa.estabelecimentoId,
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
                            transaction: transacao,
                        }
                    );

                if (
                    !estabelecimento ||
                    !estabelecimento.ativo ||
                    estabelecimento.licencaStatus !== "ATIVA"
                ) {
                    return { erro: "CARDAPIO_INDISPONIVEL" };
                }

                let comanda = await Comanda.findOne({
                    where: {
                        mesaId: mesa.id,
                        status: "ABERTA",
                    },
                    order: [["id", "DESC"]],
                    transaction: transacao,
                });

                if (!comanda) {
                    comanda = await Comanda.create(
                        {
                            mesaId: mesa.id,
                            estabelecimentoId: mesa.estabelecimentoId,
                            identificacao: `Mesa ${mesa.numero}`,
                            status: "ABERTA",
                            formaPagamento: "NAO_DEFINIDO",
                            subtotal: 0,
                            total: 0,
                            pago: false,
                        },
                        { transaction: transacao }
                    );
                }

                await mesa.update(
                    { status: "OCUPADA" },
                    { transaction: transacao }
                );

                return {
                    mesa,
                    comanda,
                    estabelecimento,
                };
            }
        );

        if (resultado.erro === "MESA_INDISPONIVEL") {
            return res.status(404).json({
                mensagem: "Mesa indisponível.",
            });
        }

        if (resultado.erro === "CARDAPIO_INDISPONIVEL") {
            return res.status(404).json({
                mensagem: "Cardápio indisponível.",
            });
        }

        return res.json(resultado);
    } catch (error) {
        console.error("Erro ao abrir mesa pública:", error);
        return res.status(500).json({
            mensagem: "Erro ao abrir a mesa.",
        });
    }
}

async function processarPagamentoMesa(req, res, pagarComandaInteira) {
    const { formaPagamento } = req.body;
    const pedidoId = Number(req.body.pedidoId);
    const comandaId = Number(req.body.comandaId);
    const valorRecebido =
        req.body.valorRecebido === undefined
            ? null
            : Number(req.body.valorRecebido);

    if (!["DINHEIRO", "PIX", "CARTAO"].includes(formaPagamento)) {
        return res.status(400).json({
            mensagem: "Informe uma forma de pagamento válida.",
        });
    }

    if (
        !pagarComandaInteira &&
        (!Number.isInteger(pedidoId) || pedidoId < 1)
    ) {
        return res.status(400).json({
            mensagem: "Informe o pedido que será pago.",
        });
    }

    if (
        pagarComandaInteira &&
        (!Number.isInteger(comandaId) || comandaId < 1)
    ) {
        return res.status(400).json({
            mensagem: "Informe a comanda que será fechada.",
        });
    }

    if (
        req.body.valorRecebido !== undefined &&
        (!Number.isFinite(valorRecebido) || valorRecebido < 0)
    ) {
        return res.status(400).json({
            mensagem: "O valor recebido é inválido.",
        });
    }

    try {
        const resultado = await sequelize.transaction(async (transacao) => {
            const mesa = await Mesa.findByPk(req.params.id, {
                transaction: transacao,
                lock: transacao.LOCK.UPDATE,
            });

            if (!mesa) {
                throw new Error("MESA_NAO_ENCONTRADA");
            }

            if (
                mesa.estabelecimentoId !==
                req.usuario.estabelecimentoId
            ) {
                throw new Error("MESA_DE_OUTRO_ESTABELECIMENTO");
            }

            let comanda;

            if (pagarComandaInteira) {
                comanda = await Comanda.findOne({
                    where: {
                        id: comandaId,
                        mesaId: mesa.id,
                        estabelecimentoId: mesa.estabelecimentoId,
                        status: "ABERTA",
                    },
                    transaction: transacao,
                    lock: transacao.LOCK.UPDATE,
                });
            } else {
                const pedidoSelecionado = await Pedido.findByPk(
                    pedidoId,
                    {
                        transaction: transacao,
                        lock: transacao.LOCK.UPDATE,
                    }
                );

                if (pedidoSelecionado?.comandaId) {
                    comanda = await Comanda.findOne({
                        where: {
                            id: pedidoSelecionado.comandaId,
                            mesaId: mesa.id,
                            estabelecimentoId: mesa.estabelecimentoId,
                            status: "ABERTA",
                        },
                        transaction: transacao,
                        lock: transacao.LOCK.UPDATE,
                    });
                }
            }

            if (!comanda) {
                throw new Error("COMANDA_ABERTA_NAO_ENCONTRADA");
            }

            const pedidos = await Pedido.findAll({
                where: { comandaId: comanda.id },
                transaction: transacao,
                lock: transacao.LOCK.UPDATE,
            });
            const pedidosValidos = pedidos.filter(
                (pedido) => pedido.status !== "CANCELADO"
            );

            if (pedidosValidos.length === 0) {
                throw new Error("COMANDA_SEM_PEDIDOS_VALIDOS");
            }

            const pedidosPendentes = pedidosValidos.filter(
                (pedido) => !pedido.pago
            );

            if (pedidosPendentes.length === 0) {
                throw new Error("NENHUM_PEDIDO_PENDENTE");
            }

            const pedidosSelecionados = pagarComandaInteira
                ? pedidosPendentes
                : pedidosPendentes.filter(
                    (pedido) => pedido.id === pedidoId
                );

            if (
                pedidosSelecionados.length === 0 ||
                (!pagarComandaInteira &&
                    pedidosSelecionados.length !== 1)
            ) {
                throw new Error("PEDIDO_NAO_PENDENTE");
            }

            const pedidosNaoProntos = pedidosSelecionados.filter(
                (pedido) =>
                    !["PRONTO", "ENTREGUE", "FINALIZADO"].includes(
                        pedido.status
                    )
            );

            if (pedidosNaoProntos.length > 0) {
                throw new Error("PEDIDOS_AINDA_NAO_PRONTOS");
            }

            const totalPagamentoCentavos = pedidosSelecionados.reduce(
                (valor, pedido) =>
                    valor + emCentavos(pedido.total),
                0
            );
            const totalPagamento = totalPagamentoCentavos / 100;

            if (totalPagamentoCentavos <= 0) {
                throw new Error("COMANDA_SEM_VALOR");
            }

            const valorRecebidoCentavos =
                valorRecebido === null
                    ? null
                    : emCentavos(valorRecebido);

            if (
                formaPagamento === "DINHEIRO" &&
                (valorRecebidoCentavos === null ||
                    valorRecebidoCentavos < totalPagamentoCentavos)
            ) {
                throw new Error("VALOR_RECEBIDO_INSUFICIENTE");
            }

            const totalRecebido =
                formaPagamento === "DINHEIRO"
                    ? valorRecebidoCentavos / 100
                    : totalPagamento;
            const trocoCentavos =
                formaPagamento === "DINHEIRO"
                    ? Math.max(
                        0,
                        valorRecebidoCentavos - totalPagamentoCentavos
                    )
                    : 0;
            const troco = trocoCentavos / 100;
            const pagoEm = new Date();
            const idsPagos = pedidosSelecionados.map(
                (pedido) => pedido.id
            );

            for (const pedido of pedidosSelecionados) {
                await pedido.update(
                    {
                        status: "FINALIZADO",
                        formaPagamento,
                        pago: true,
                    },
                    { transaction: transacao }
                );
            }

            const pedidosRestantes = pedidosPendentes.filter(
                (pedido) => !idsPagos.includes(pedido.id)
            );
            const comandaFechada = pedidosRestantes.length === 0;
            const subtotalComandaCentavos = pedidosValidos.reduce(
                (total, pedido) =>
                    total + emCentavos(pedido.subtotal),
                0
            );
            const totalComandaCentavos = pedidosValidos.reduce(
                (valor, pedido) =>
                    valor + emCentavos(pedido.total),
                0
            );
            const subtotalComanda = subtotalComandaCentavos / 100;
            const totalComanda = totalComandaCentavos / 100;

            const formasPagamentoComanda = [
                ...new Set(
                    pedidosValidos
                        .map((pedido) => pedido.formaPagamento)
                        .filter((forma) =>
                            ["DINHEIRO", "PIX", "CARTAO"].includes(forma)
                        )
                ),
            ];
            const formaPagamentoComanda =
                comandaFechada &&
                formasPagamentoComanda.length === 1
                    ? formasPagamentoComanda[0]
                    : "NAO_DEFINIDO";

            await comanda.update(
                {
                    subtotal: subtotalComanda,
                    total: totalComanda,
                    status: comandaFechada ? "FECHADA" : "ABERTA",
                    formaPagamento: formaPagamentoComanda,
                    pago: comandaFechada,
                    fechadaEm: comandaFechada ? pagoEm : null,
                },
                { transaction: transacao }
            );

            let mesaLiberada = false;

            if (comandaFechada) {
                const comandasAbertasRestantes =
                    await Comanda.count({
                        where: {
                            mesaId: mesa.id,
                            status: "ABERTA",
                        },
                        transaction: transacao,
                    });
                mesaLiberada = comandasAbertasRestantes === 0;
                await mesa.update(
                    {
                        status: mesaLiberada
                            ? "LIVRE"
                            : "OCUPADA",
                    },
                    { transaction: transacao }
                );
            }

            return {
                comandaId: comanda.id,
                mesaId: mesa.id,
                pedidoIdsPagos: idsPagos,
                totalPago: totalPagamento,
                totalRecebido,
                troco,
                formaPagamento,
                pagoEm,
                comandaFechada,
                saldoPendente: pedidosRestantes.reduce(
                    (valor, pedido) =>
                        valor + emCentavos(pedido.total),
                    0
                ) / 100,
                mesaLiberada,
            };
        });

        return res.json({
            mensagem: !resultado.comandaFechada
                ? "Pagamento confirmado. A comanda continua aberta."
                : resultado.mesaLiberada
                    ? "Comanda quitada e mesa liberada."
                    : "Comanda quitada. Ainda há outra comanda aberta nesta mesa.",
            ...resultado,
        });
    } catch (error) {
        const errosValidacao = {
            MESA_NAO_ENCONTRADA: [404, "Mesa não encontrada."],
            MESA_DE_OUTRO_ESTABELECIMENTO: [
                403,
                "Você não pode fechar a comanda desta mesa.",
            ],
            COMANDA_ABERTA_NAO_ENCONTRADA: [
                409,
                "Não há uma comanda aberta para esta mesa.",
            ],
            COMANDA_SEM_PEDIDOS_VALIDOS: [
                409,
                "A comanda não possui pedidos válidos para pagamento.",
            ],
            NENHUM_PEDIDO_PENDENTE: [
                409,
                "Não há pedidos pendentes para receber nesta comanda.",
            ],
            PEDIDO_NAO_PENDENTE: [
                409,
                "Este pedido não está pendente nesta comanda.",
            ],
            PEDIDOS_AINDA_NAO_PRONTOS: [
                409,
                "O pedido precisa estar pronto antes do recebimento.",
            ],
            COMANDA_SEM_VALOR: [
                400,
                "O total do pagamento precisa ser maior que zero.",
            ],
            VALOR_RECEBIDO_INSUFICIENTE: [
                400,
                "O valor recebido precisa cobrir o total do pagamento.",
            ],
        };
        const erroValidacao = errosValidacao[error.message];

        if (erroValidacao) {
            return res.status(erroValidacao[0]).json({
                mensagem: erroValidacao[1],
            });
        }

        console.error("Erro ao registrar pagamento da mesa:", error);
        return res.status(500).json({
            mensagem: "Não foi possível registrar o pagamento.",
        });
    }
}

export async function pagarPedidoMesa(req, res) {
    return processarPagamentoMesa(req, res, false);
}

export async function fecharComandaMesa(req, res) {
    return processarPagamentoMesa(req, res, true);
}

function estabelecimentoDaRequisicao(req) {
    if (req.usuario.perfil === "ADMIN_LOJA") {
        return req.usuario.estabelecimentoId;
    }

    return req.query.estabelecimentoId
        ? Number(req.query.estabelecimentoId)
        : null;
}

export async function listarMesas(req, res) {
    try {
        const estabelecimentoId = estabelecimentoDaRequisicao(req);

        if (!estabelecimentoId) {
            return res.status(400).json({
                mensagem: "Estabelecimento não informado.",
            });
        }

        const mesas = await Mesa.findAll({
            where: { estabelecimentoId },
            order: [["numero", "ASC"]],
        });

        return res.json(mesas);
    } catch (error) {
        console.error("Erro ao listar mesas:", error);
        return res.status(500).json({
            mensagem: "Erro ao listar mesas.",
        });
    }
}

export async function criarMesa(req, res) {
    try {
        const estabelecimentoId =
            req.usuario.perfil === "ADMIN_LOJA"
                ? req.usuario.estabelecimentoId
                : Number(req.body.estabelecimentoId);
        const numero = Number(req.body.numero);
        const nome = req.body.nome?.trim() || null;

        if (!estabelecimentoId || !Number.isInteger(numero) || numero < 1) {
            return res.status(400).json({
                mensagem: "Estabelecimento e número válido são obrigatórios.",
            });
        }

        const existente = await Mesa.findOne({
            where: { estabelecimentoId, numero },
        });

        if (existente) {
            return res.status(409).json({
                mensagem: "Já existe uma mesa com este número.",
            });
        }

        const mesa = await Mesa.create({
            estabelecimentoId,
            numero,
            nome,
            status: "LIVRE",
            ativa: req.body.ativa !== false,
        });

        return res.status(201).json(mesa);
    } catch (error) {
        console.error("Erro ao criar mesa:", error);
        return res.status(500).json({
            mensagem: "Erro ao criar mesa.",
        });
    }
}

export async function atualizarMesa(req, res) {
    try {
        const mesa = await Mesa.findByPk(req.params.id);

        if (!mesa) {
            return res.status(404).json({
                mensagem: "Mesa não encontrada.",
            });
        }

        if (
            req.usuario.perfil === "ADMIN_LOJA" &&
            mesa.estabelecimentoId !== req.usuario.estabelecimentoId
        ) {
            return res.status(403).json({
                mensagem: "Você não pode alterar mesas de outra loja.",
            });
        }

        const dados = {};

        if (req.body.nome !== undefined) {
            dados.nome = req.body.nome?.trim() || null;
        }

        if (req.body.status) {
            if (
                !["LIVRE", "OCUPADA", "AGUARDANDO_PAGAMENTO"].includes(
                    req.body.status
                )
            ) {
                return res.status(400).json({
                    mensagem: "Status de mesa inválido.",
                });
            }
            dados.status = req.body.status;
        }

        if (typeof req.body.ativa === "boolean") {
            dados.ativa = req.body.ativa;
        }

        await mesa.update(dados);
        return res.json(mesa);
    } catch (error) {
        console.error("Erro ao atualizar mesa:", error);
        return res.status(500).json({
            mensagem: "Erro ao atualizar mesa.",
        });
    }
}
