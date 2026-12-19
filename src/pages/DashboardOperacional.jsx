import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../utils/api";
import { formatarMoeda } from "../utils/moeda";
import {
    imprimirComprovanteCliente,
    imprimirTicketCozinha,
} from "../utils/impressao";
import "./DashboardOperacional.css";

const nomesPerfis = {
    ATENDENTE: "Atendimento",
    COZINHA: "Cozinha",
    ENTREGADOR: "Entregas",
};

const statusPorPerfil = {
    ATENDENTE: ["NOVO", "EM_PRODUCAO", "PRONTO", "CANCELADO"],
    COZINHA: ["EM_PRODUCAO", "PRONTO"],
    ENTREGADOR: ["SAIU_PARA_ENTREGA", "ENTREGUE", "FINALIZADO"],
};

const transicoesMesaPorPerfil = {
    COZINHA: {
        NOVO: ["EM_PRODUCAO"],
        EM_PRODUCAO: ["PRONTO"],
    },
};

function emCentavos(valor) {
    return Math.round(Number(valor || 0) * 100);
}

function statusPermitidosParaPedido(perfil, pedido) {
    if (pedido.tipoAtendimento === "MESA") {
        return transicoesMesaPorPerfil[perfil]?.[pedido.status] || [];
    }

    return statusPorPerfil[perfil] || [];
}

export default function DashboardOperacional() {
    const navigate = useNavigate();
    const [usuario, setUsuario] = useState(null);
    const [estabelecimento, setEstabelecimento] = useState(null);
    const [pedidos, setPedidos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [pagamentoPendente, setPagamentoPendente] = useState(null);
    const [formaPagamento, setFormaPagamento] = useState("");
    const [valorRecebido, setValorRecebido] = useState("");
    const [comprovantes, setComprovantes] = useState([]);
    const [comandasFechando, setComandasFechando] = useState({});
    const token = localStorage.getItem("painel_token");

    useEffect(() => {
        let ativo = true;
        const controlador = new AbortController();

        async function carregarDados() {
            try {
                const usuarioResposta = await fetch(apiUrl("/api/auth/me"), {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controlador.signal,
                });
                const usuarioDados = await usuarioResposta.json();

                if (!usuarioResposta.ok) {
                    throw new Error(
                        usuarioDados.mensagem ||
                        "Não foi possível verificar sua sessão."
                    );
                }

                const pedidosResposta = await fetch(
                    apiUrl("/api/pedidos?fila=ativa"),
                    {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controlador.signal,
                    }
                );
                const pedidosDados = await pedidosResposta.json();

                if (!pedidosResposta.ok) {
                    throw new Error(
                        pedidosDados.mensagem ||
                        "Não foi possível carregar os pedidos."
                    );
                }

                if (ativo) {
                    setUsuario(usuarioDados.usuario);
                    setEstabelecimento(usuarioDados.estabelecimento);
                    setPedidos(pedidosDados);
                }
            } catch (error) {
                if (ativo && error.name !== "AbortError") {
                    setErro(error.message);
                }
            } finally {
                if (ativo) {
                    setCarregando(false);
                }
            }
        }

        carregarDados();
        return () => {
            ativo = false;
            controlador.abort();
        };
    }, [token]);

    useEffect(() => {
        if (!token) {
            return undefined;
        }

        const intervalo = window.setInterval(async () => {
            try {
                const resposta = await fetch(
                    apiUrl("/api/pedidos?fila=ativa"),
                    {
                    headers: { Authorization: `Bearer ${token}` },
                    }
                );
                const dados = await resposta.json();

                if (resposta.ok) {
                    setPedidos(dados);
                }
            } catch {
                // Mantém a última fila exibida enquanto ocorre uma falha temporária.
            }
        }, 5000);

        return () => window.clearInterval(intervalo);
    }, [token]);

    useEffect(() => {
        const nome =
            estabelecimento?.nomeFantasia ||
            estabelecimento?.nome ||
            "Painel operacional";
        document.title = `${nome} - ${nomesPerfis[usuario?.perfil] || "Operação"}`;

        return () => {
            document.title = "cardapio-sorveteria";
        };
    }, [estabelecimento, usuario]);

    async function alterarStatus(pedido, status) {
        setErro("");
        setSucesso("");

        try {
            const resposta = await fetch(
                apiUrl(`/api/pedidos/${pedido.id}/status`),
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ status }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível alterar o status."
                );
            }

            setPedidos((atuais) =>
                atuais.map((item) =>
                    item.id === pedido.id
                        ? { ...item, ...dados }
                        : item
                )
            );
            setSucesso(
                pedido.tipoAtendimento === "MESA" &&
                    status === "PRONTO"
                    ? `Pedido #${pedido.numeroPedido} pronto. O atendimento foi avisado.`
                    : pedido.tipoAtendimento === "MESA" &&
                        status === "EM_PRODUCAO"
                        ? `Pedido #${pedido.numeroPedido} enviado para preparo.`
                        : `Status do pedido #${pedido.numeroPedido} atualizado.`
            );
        } catch (error) {
            setErro(error.message);
        }
    }

    function solicitarPagamento(comanda, pedidosSelecionados, pagarTudo) {
        setErro("");
        setSucesso("");
        setPagamentoPendente({
            comanda,
            pedidos: pedidosSelecionados,
            pagarTudo,
        });
        setFormaPagamento("");
        setValorRecebido("");
    }

    async function confirmarPagamento(evento) {
        evento.preventDefault();

        if (!pagamentoPendente || !formaPagamento) {
            setErro("Selecione a forma de pagamento.");
            return;
        }

        const { comanda, pedidos: pedidosSelecionados, pagarTudo } =
            pagamentoPendente;
        const totalCentavos = pedidosSelecionados.reduce(
            (soma, pedido) => soma + emCentavos(pedido.total),
            0
        );
        const total = totalCentavos / 100;
        const recebido =
            formaPagamento === "DINHEIRO"
                ? Number(valorRecebido)
                : total;

        if (
            formaPagamento === "DINHEIRO" &&
            (!Number.isFinite(recebido) ||
                emCentavos(recebido) < totalCentavos)
        ) {
            setErro("O valor recebido precisa cobrir o total.");
            return;
        }

        setErro("");
        setSucesso("");
        setComandasFechando((atuais) => ({
            ...atuais,
            [comanda.id]: true,
        }));

        try {
            const resposta = await fetch(
                apiUrl(
                    pagarTudo
                        ? `/api/mesas/${comanda.mesa.id}/fechar-comanda`
                        : `/api/mesas/${comanda.mesa.id}/pagamentos`
                ),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        comandaId: comanda.id,
                        formaPagamento,
                        valorRecebido: recebido,
                        ...(!pagarTudo && {
                            pedidoId: pedidosSelecionados[0].id,
                        }),
                    }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível registrar o pagamento."
                );
            }

            const idsPagos = new Set(dados.pedidoIdsPagos);
            setPedidos((atuais) =>
                atuais.filter(
                    (pedido) =>
                        !idsPagos.has(pedido.id) &&
                        (!dados.comandaFechada ||
                            pedido.comandaId !== comanda.id)
                )
            );
            setComprovantes((atuais) => [
                {
                    id: `${dados.comandaId}-${dados.pagoEm}`,
                    estabelecimento:
                        estabelecimento?.nomeFantasia ||
                        estabelecimento?.nome ||
                        "Estabelecimento",
                    mesaNumero: comanda.mesa.numero,
                    pedidos: pedidosSelecionados,
                    total: Number(dados.totalPago),
                    formaPagamento: dados.formaPagamento,
                    valorRecebido: Number(dados.totalRecebido),
                    troco: Number(dados.troco),
                    pagoEm: dados.pagoEm,
                },
                ...atuais,
            ]);
            setSucesso(
                dados.mensagem
            );
            setPagamentoPendente(null);
        } catch (error) {
            setErro(error.message);
        } finally {
            setComandasFechando((atuais) => ({
                ...atuais,
                [comanda.id]: false,
            }));
        }
    }

    function imprimirTicket(pedido) {
        try {
            imprimirTicketCozinha(
                pedido,
                estabelecimento?.nomeFantasia ||
                    estabelecimento?.nome ||
                    "Estabelecimento"
            );
        } catch (error) {
            setErro(error.message);
        }
    }

    function imprimirComprovante(comprovante) {
        try {
            imprimirComprovanteCliente(comprovante);
        } catch (error) {
            setErro(error.message);
        }
    }

    function sair() {
        localStorage.removeItem("painel_token");
        localStorage.removeItem("painel_usuario");
        localStorage.removeItem("painel_estabelecimento");
        navigate("/painel", { replace: true });
    }

    const nomeEstabelecimento =
        estabelecimento?.nomeFantasia ||
        estabelecimento?.nome ||
        "Estabelecimento";
    const pedidosVisiveis =
        usuario?.perfil === "COZINHA"
            ? pedidos.filter(
                (pedido) =>
                    pedido.tipoAtendimento !== "MESA" ||
                    ["NOVO", "EM_PRODUCAO"].includes(pedido.status)
            )
            : usuario?.perfil === "ATENDENTE"
                ? pedidos.filter(
                    (pedido) =>
                        pedido.tipoAtendimento !== "MESA" ||
                        pedido.status === "PRONTO"
                )
                : pedidos;
    const pedidosProntosMesa =
        usuario?.perfil === "ATENDENTE"
            ? pedidos.filter(
                (pedido) =>
                    pedido.tipoAtendimento === "MESA" &&
                    pedido.status === "PRONTO"
            )
            : [];
    const comandasAbertas =
        usuario?.perfil === "ATENDENTE"
            ? Object.values(
                pedidos.reduce((resultado, pedido) => {
                    const comanda = pedido.comanda;

                    if (
                        pedido.tipoAtendimento !== "MESA" ||
                        comanda?.status !== "ABERTA" ||
                        !comanda.mesa
                    ) {
                        return resultado;
                    }

                    if (!resultado[comanda.id]) {
                        resultado[comanda.id] = {
                            ...comanda,
                            pedidos: [],
                        };
                    }
                    resultado[comanda.id].pedidos.push(pedido);
                    return resultado;
                }, {})
            )
            : [];
    const totalPagamentoPendente =
        pagamentoPendente?.pedidos.reduce(
            (soma, pedido) => soma + emCentavos(pedido.total),
            0
        ) / 100 || 0;
    const trocoCalculado =
        formaPagamento === "DINHEIRO"
            ? Math.max(
                0,
                emCentavos(valorRecebido) -
                    emCentavos(totalPagamentoPendente)
            ) / 100
            : 0;

    return (
        <main className="operacional-layout">
            <header className="operacional-cabecalho">
                <div>
                    <p>{nomesPerfis[usuario?.perfil] || "Operação"}</p>
                    <h1>{nomeEstabelecimento}</h1>
                </div>
                <div className="operacional-usuario">
                    <strong>{usuario?.nome || "Usuário"}</strong>
                    <span>{usuario?.perfil}</span>
                    <button type="button" onClick={sair}>Sair</button>
                </div>
            </header>

            {erro && <p className="operacional-erro">{erro}</p>}
            {sucesso && <p className="operacional-sucesso">{sucesso}</p>}
            {carregando && <p>Carregando pedidos...</p>}

            {comprovantes.length > 0 && (
                <section className="operacional-comprovantes">
                    <h2>Comprovantes de pagamento</h2>
                    {comprovantes.map((comprovante) => (
                        <article key={comprovante.id}>
                            <span>
                                Mesa {comprovante.mesaNumero} —{" "}
                                {formatarMoeda(comprovante.total)}
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    imprimirComprovante(comprovante)
                                }
                            >
                                Imprimir comprovante
                            </button>
                            <button
                                type="button"
                                className="operacional-botao-secundario"
                                onClick={() =>
                                    setComprovantes((atuais) =>
                                        atuais.filter(
                                            (item) =>
                                                item.id !== comprovante.id
                                        )
                                    )
                                }
                            >
                                Dispensar
                            </button>
                        </article>
                    ))}
                </section>
            )}

            {pedidosProntosMesa.length > 0 && (
                <section
                    className="operacional-alerta-prontos"
                    role="status"
                    aria-live="polite"
                >
                    <h2>
                        {pedidosProntosMesa.length} pedido(s) pronto(s) para
                        levar à mesa
                    </h2>
                    <p>
                        O aviso permanece aqui até o fechamento da comanda.
                    </p>
                    {pedidosProntosMesa.map((pedido) => (
                        <article key={pedido.id}>
                            <strong>
                                Pedido #{pedido.numeroPedido} — Mesa{" "}
                                {pedido.comanda?.mesa?.numero || "?"}
                            </strong>
                            <span>
                                {pedido.itens
                                    ?.map(
                                        (item) =>
                                            `${item.quantidade}x ${item.produto?.nome || "Produto"}`
                                    )
                                    .join(", ")}
                            </span>
                        </article>
                    ))}
                </section>
            )}

            {usuario?.perfil === "ATENDENTE" &&
                comandasAbertas.length > 0 && (
                    <section className="operacional-comandas">
                        <h2>Pagamento e fechamento de mesas</h2>
                        <p>
                            Receba pedidos individualmente ou feche uma comanda
                            inteira. A mesa será liberada quando não houver mais
                            comandas abertas.
                        </p>
                        {comandasAbertas.map((comanda) => {
                            const totalCentavos = comanda.pedidos.reduce(
                                (soma, pedido) =>
                                    soma + emCentavos(pedido.total),
                                0
                            );
                            const total = totalCentavos / 100;
                            const todosProntos = comanda.pedidos.every(
                                (pedido) =>
                                    ["PRONTO", "ENTREGUE", "FINALIZADO"].includes(
                                        pedido.status
                                    )
                            );
                            const fechando =
                                Boolean(comandasFechando[comanda.id]);

                            return (
                                <article
                                    className="operacional-comanda"
                                    key={comanda.id}
                                >
                                    <div>
                                        <strong>
                                            Mesa {comanda.mesa.numero}
                                            {comanda.mesa.nome
                                                ? ` - ${comanda.mesa.nome}`
                                                : ""}
                                            {" | "}Comanda #{comanda.id}
                                        </strong>
                                        <span>
                                            {comanda.pedidos.length} pedido(s)
                                            pendente(s)
                                        </span>
                                        <strong>
                                            Saldo pendente: {formatarMoeda(total)}
                                        </strong>
                                    </div>
                                    <div className="operacional-pagamentos-pedidos">
                                        {comanda.pedidos.map((pedido) => {
                                            const pedidoPronto = [
                                                "PRONTO",
                                                "ENTREGUE",
                                                "FINALIZADO",
                                            ].includes(pedido.status);

                                            return (
                                                <article key={pedido.id}>
                                                    <div>
                                                        <strong>
                                                            Pedido #
                                                            {pedido.numeroPedido}
                                                        </strong>
                                                        <span>
                                                            Cliente: {pedido.nomeCliente || "Não informado"}
                                                        </span>
                                                        <span>{pedido.status}</span>
                                                    </div>
                                                    <strong>
                                                        {formatarMoeda(
                                                            Number(pedido.total || 0)
                                                        )}
                                                    </strong>
                                                    <button
                                                        type="button"
                                                        disabled={!pedidoPronto || fechando}
                                                        onClick={() =>
                                                            solicitarPagamento(
                                                                comanda,
                                                                [pedido],
                                                                false
                                                            )
                                                        }
                                                    >
                                                        Receber este pedido
                                                    </button>
                                                </article>
                                            );
                                        })}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!todosProntos || fechando}
                                        onClick={() =>
                                            solicitarPagamento(
                                                comanda,
                                                comanda.pedidos,
                                                true
                                            )
                                        }
                                    >
                                        {fechando
                                            ? "Registrando pagamento..."
                                            : "Receber saldo e fechar esta comanda"}
                                    </button>
                                    {!todosProntos && (
                                        <span className="operacional-comanda-aviso">
                                            Todos os pedidos precisam estar prontos
                                            antes do fechamento.
                                        </span>
                                    )}
                                </article>
                            );
                        })}
                    </section>
                )}

            {!carregando && pedidosVisiveis.length === 0 && (
                <p className="operacional-vazio">
                    {usuario?.perfil === "COZINHA"
                        ? "Nenhum pedido aguardando preparo."
                        : usuario?.perfil === "ATENDENTE"
                            ? "Nenhum pedido pronto para levar à mesa."
                        : "Nenhum pedido encontrado."}
                </p>
            )}

            <section className="operacional-pedidos">
                {pedidosVisiveis.map((pedido) => (
                    <article className="operacional-pedido" key={pedido.id}>
                        <div className="operacional-pedido-info">
                            <strong>Pedido #{pedido.numeroPedido}</strong>
                            <span>
                                Cliente: {pedido.nomeCliente || "Não informado"}
                            </span>
                            {pedido.tipoAtendimento === "MESA" &&
                                pedido.comanda?.mesa && (
                                    <span>
                                        Mesa {pedido.comanda.mesa.numero}
                                        {pedido.comanda.mesa.nome
                                            ? ` - ${pedido.comanda.mesa.nome}`
                                            : ""}
                                        {` | Comanda #${pedido.comanda.id}`}
                                    </span>
                                )}
                            {pedido.enderecoEntrega && (
                                <span>
                                    Endereço: {pedido.enderecoEntrega}
                                    {pedido.bairro ? ` - ${pedido.bairro}` : ""}
                                </span>
                            )}
                            <span>
                                Pagamento: {pedido.formaPagamento || "Não definido"}
                            </span>
                            {pedido.trocoPara && (
                                <span>
                                    Troco para: {formatarMoeda(Number(pedido.trocoPara))}
                                </span>
                            )}
                            <span>
                                {new Date(pedido.createdAt).toLocaleString("pt-BR", {
                                    timeZone: "America/Fortaleza",
                                    dateStyle: "short",
                                    timeStyle: "short",
                                })}
                            </span>
                            {pedido.observacao && (
                                <span>Observação: {pedido.observacao}</span>
                            )}
                            {pedido.itens?.length > 0 && (
                                <div className="operacional-itens">
                                    {pedido.itens.map((item) => (
                                        <div
                                            className="operacional-item"
                                            key={item.id}
                                        >
                                            <strong>
                                                {item.quantidade}x{" "}
                                                {item.produto?.nome ||
                                                    "Produto"}
                                            </strong>
                                            {item.tipoPreco === "PESO" ? (
                                                <span>
                                                    Produto por peso
                                                    {item.pesoGramas
                                                        ? ` - ${item.pesoGramas} g`
                                                        : " - peso pendente"}
                                                </span>
                                            ) : (
                                                <span>
                                                    {formatarMoeda(
                                                        Number(
                                                            item.valorFinal ??
                                                            item.valorUnitario ??
                                                            0
                                                        )
                                                    )}
                                                </span>
                                            )}
                                            {item.observacao && (
                                                <span>{item.observacao}</span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <strong className="operacional-total">
                            {formatarMoeda(Number(pedido.total || 0))}
                        </strong>
                        {pedido.tipoAtendimento === "MESA" &&
                        usuario?.perfil === "COZINHA" ? (
                            <div className="operacional-acoes-pedido">
                                <button
                                    type="button"
                                    className="operacional-imprimir"
                                    onClick={() => imprimirTicket(pedido)}
                                >
                                    Imprimir pedido
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        alterarStatus(
                                            pedido,
                                            pedido.status === "NOVO"
                                                ? "EM_PRODUCAO"
                                                : "PRONTO"
                                        )
                                    }
                                >
                                    {pedido.status === "NOVO"
                                        ? "Iniciar preparo"
                                        : "Pedido pronto"}
                                </button>
                            </div>
                        ) : pedido.tipoAtendimento === "MESA" &&
                          usuario?.perfil === "ATENDENTE" ? (
                            <strong className="operacional-status-pronto">
                                PRONTO — levar à mesa
                            </strong>
                        ) : (
                            <select
                                value={pedido.status}
                                onChange={(evento) =>
                                    alterarStatus(pedido, evento.target.value)
                                }
                                disabled={
                                    statusPermitidosParaPedido(
                                        usuario?.perfil,
                                        pedido
                                    ).length === 0
                                }
                                aria-label={`Status do pedido ${pedido.numeroPedido}`}
                            >
                                {!statusPermitidosParaPedido(
                                    usuario?.perfil,
                                    pedido
                                ).includes(pedido.status) && (
                                    <option value={pedido.status}>
                                        {pedido.status}
                                    </option>
                                )}
                                {statusPermitidosParaPedido(
                                    usuario?.perfil,
                                    pedido
                                ).map((status) => (
                                    <option value={status} key={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                        )}
                    </article>
                ))}
            </section>

            {pagamentoPendente && (
                <div className="operacional-modal-fundo">
                    <form
                        className="operacional-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="titulo-pagamento"
                        onSubmit={confirmarPagamento}
                    >
                        <h2 id="titulo-pagamento">
                            {pagamentoPendente.pagarTudo
                                ? "Receber saldo da comanda"
                                : `Receber pedido #${pagamentoPendente.pedidos[0].numeroPedido}`}
                        </h2>
                        <p>
                            Mesa {pagamentoPendente.comanda.mesa.numero}
                            {" — "}
                            {pagamentoPendente.pedidos.length} pedido(s)
                        </p>
                        <strong>
                            Total a receber:{" "}
                            {formatarMoeda(totalPagamentoPendente)}
                        </strong>
                        <label>
                            Forma de pagamento
                            <select
                                value={formaPagamento}
                                onChange={(evento) =>
                                    setFormaPagamento(evento.target.value)
                                }
                                required
                            >
                                <option value="">Selecione</option>
                                <option value="DINHEIRO">Dinheiro</option>
                                <option value="PIX">Pix</option>
                                <option value="CARTAO">Cartão</option>
                            </select>
                        </label>
                        {formaPagamento === "DINHEIRO" && (
                            <>
                                <label>
                                    Valor recebido
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={valorRecebido}
                                        onChange={(evento) =>
                                            setValorRecebido(
                                                evento.target.value
                                            )
                                        }
                                        required
                                    />
                                </label>
                                <p>
                                    Troco: {formatarMoeda(trocoCalculado)}
                                </p>
                            </>
                        )}
                        {erro && (
                            <p className="operacional-erro">{erro}</p>
                        )}
                        <div className="operacional-modal-acoes">
                            <button
                                type="submit"
                                disabled={Boolean(
                                    comandasFechando[
                                        pagamentoPendente.comanda.id
                                    ]
                                )}
                            >
                                Confirmar recebimento
                            </button>
                            <button
                                type="button"
                                className="operacional-botao-secundario"
                                onClick={() =>
                                    setPagamentoPendente(null)
                                }
                            >
                                Cancelar
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </main>
    );
}
