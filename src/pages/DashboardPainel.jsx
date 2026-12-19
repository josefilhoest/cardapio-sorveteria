
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../utils/api";
import { formatarMoeda } from "../utils/moeda";
import LojaCatalogo from "./LojaCatalogo";
import LojaUsuarios from "./LojaUsuarios";
import LojaMesas from "./LojaMesas";
import LojaRelatorios from "./LojaRelatorios";
import "./DashboardPainel.css";

export default function DashboardPainel() {
    const navigate = useNavigate();
    const [pedidos, setPedidos] = useState([]);
    const [mesas, setMesas] = useState([]);
    const [estabelecimento, setEstabelecimento] = useState(() => {
        try {
            const salvo = localStorage.getItem(
                "painel_estabelecimento"
            );
            return salvo ? JSON.parse(salvo) : null;
        } catch {
            return null;
        }
    });
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [secaoAtiva, setSecaoAtiva] = useState("geral");

    function lerUsuarioSalvo() {
        try {
            const usuarioSalvo =
                localStorage.getItem("painel_usuario");

            return usuarioSalvo
                ? JSON.parse(usuarioSalvo)
                : null;
        } catch {
            return null;
        }
    }

    const usuario = lerUsuarioSalvo();
    const estabelecimentoId = usuario?.estabelecimentoId;
    const nomeEstabelecimento =
        estabelecimento?.nomeFantasia ||
        estabelecimento?.nome ||
        "Estabelecimento";

    useEffect(() => {
        let ativo = true;

        async function carregarEstabelecimento() {
            const token = localStorage.getItem("painel_token");

            try {
                const resposta = await fetch(
                    apiUrl("/api/auth/me"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                const dados = await resposta.json();

                if (resposta.ok && dados.estabelecimento && ativo) {
                    setEstabelecimento(dados.estabelecimento);
                    localStorage.setItem(
                        "painel_estabelecimento",
                        JSON.stringify(dados.estabelecimento)
                    );
                }
            } catch {
                return;
            }
        }

        carregarEstabelecimento();

        return () => {
            ativo = false;
        };
    }, []);

    useEffect(() => {
        document.title =
            nomeEstabelecimento !== "Estabelecimento"
                ? `${nomeEstabelecimento} - Painel`
                : "Painel Administrativo";

        return () => {
            document.title = "cardapio-sorveteria";
        };
    }, [nomeEstabelecimento]);

    useEffect(() => {
        const controlador = new AbortController();

        async function carregarPedidos() {
            const token = localStorage.getItem("painel_token");

            try {
                const resposta = await fetch(
                    apiUrl("/api/pedidos"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        signal: controlador.signal,
                    }
                );

                const dados = await resposta.json();

                if (!resposta.ok) {
                    setErro(
                        dados.mensagem ||
                        "Não foi possível carregar os pedidos."
                    );
                    return;
                }

                setPedidos(dados);

                const mesasResposta = await fetch(
                    apiUrl(
                        `/api/mesas?estabelecimentoId=${estabelecimentoId}`
                    ),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        signal: controlador.signal,
                    }
                );
                const mesasDados = await mesasResposta.json();

                if (mesasResposta.ok) {
                    setMesas(mesasDados);
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    setErro(
                        "Não foi possível conectar ao servidor."
                    );
                }
            } finally {
                if (!controlador.signal.aborted) {
                    setCarregando(false);
                }
            }
        }

        carregarPedidos();

        return () => controlador.abort();
    }, [estabelecimentoId]);

    function sairDoPainel() {
        localStorage.removeItem("painel_token");
        localStorage.removeItem("painel_usuario");
        localStorage.removeItem("painel_estabelecimento");

        navigate("/painel", { replace: true });
    }

    function dataHojeFortaleza() {
        const partes = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Fortaleza",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(new Date());

        const valores = Object.fromEntries(
            partes
                .filter((parte) => parte.type !== "literal")
                .map((parte) => [parte.type, parte.value])
        );

        return `${valores.year}-${valores.month}-${valores.day}`;
    }

    function dataPedidoFortaleza(pedido) {
        const partes = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Fortaleza",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(new Date(pedido.createdAt));

        const valores = Object.fromEntries(
            partes
                .filter((parte) => parte.type !== "literal")
                .map((parte) => [parte.type, parte.value])
        );

        return `${valores.year}-${valores.month}-${valores.day}`;
    }

    async function alterarStatus(pedidoId, status) {
        const token = localStorage.getItem("painel_token");

        try {
            const resposta = await fetch(
                apiUrl(`/api/pedidos/${pedidoId}/status`),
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
                setErro(
                    dados.mensagem ||
                    "Não foi possível alterar o status."
                );
                return;
            }

            setPedidos((atuais) =>
                atuais.map((pedido) =>
                    pedido.id === pedidoId
                        ? dados
                        : pedido
                )
            );
            setErro("");
        } catch {
            setErro(
                "Não foi possível conectar ao servidor."
            );
        }
    }

    const hoje = dataHojeFortaleza();

    const pedidosHoje = pedidos.filter(
        (pedido) => dataPedidoFortaleza(pedido) === hoje
    );

    const pedidosAtivos = pedidos.filter(
        (pedido) =>
            !pedido.pago &&
            pedido.status !== "CANCELADO"
    );

    const pedidosEmPreparo = pedidosHoje.filter(
        (pedido) => pedido.status === "EM_PRODUCAO"
    );

    const vendasHoje = pedidos
        .filter(
            (pedido) =>
                pedido.pago &&
                dataPedidoFortaleza({
                    createdAt: pedido.updatedAt,
                }) === hoje
        )
        .reduce(
            (total, pedido) =>
                total + Number(pedido.total || 0),
            0
        );

    const mesasOcupadas = mesas.filter(
        (mesa) =>
            mesa.ativa &&
            mesa.status !== "LIVRE"
    ).length;

    function renderListaPedidos(titulo, limite) {
        const lista = limite
            ? pedidosAtivos.slice(0, limite)
            : pedidosAtivos;

        return (
            <section className="dashboard-pedidos">
                <h2>{titulo}</h2>
                {carregando && <p>Carregando pedidos...</p>}
                {!carregando && erro && (
                    <p className="dashboard-erro">{erro}</p>
                )}
                {!carregando && !erro && lista.length === 0 && (
                    <p>Nenhum pedido ativo no momento.</p>
                )}
                {!carregando && !erro && lista.length > 0 && (
                    <div className="lista-pedidos">
                        {lista.map((pedido) => (
                            <article
                                className="pedido-card"
                                key={pedido.id}
                            >
                                <div>
                                    <strong>
                                        Pedido #{pedido.numeroPedido}
                                    </strong>
                                    <span>
                                        {pedido.nomeCliente || "Cliente"}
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
                                            {pedido.enderecoEntrega}
                                            {pedido.bairro
                                                ? ` - ${pedido.bairro}`
                                                : ""}
                                        </span>
                                    )}
                                    <span>
                                        {pedido.formaPagamento ||
                                            "Pagamento não definido"}
                                    </span>
                                    {pedido.itens?.map((item) => (
                                        <span key={item.id}>
                                            {item.quantidade}x{" "}
                                            {item.produto?.nome || "Produto"}
                                            {item.tipoPreco === "PESO"
                                                ? item.pesoGramas
                                                    ? ` - ${item.pesoGramas} g`
                                                    : " - peso pendente"
                                                : ` - ${formatarMoeda(
                                                    Number(
                                                        item.valorFinal ??
                                                        item.valorUnitario ??
                                                        0
                                                    )
                                                )}`}
                                            {item.observacao
                                                ? ` - ${item.observacao}`
                                                : ""}
                                        </span>
                                    ))}
                                    {pedido.observacao && (
                                        <span>
                                            Observação: {pedido.observacao}
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <strong>
                                        {formatarMoeda(
                                            Number(pedido.total || 0)
                                        )}
                                    </strong>
                                    <span>
                                        {new Date(
                                            pedido.createdAt
                                        ).toLocaleString("pt-BR", {
                                            timeZone: "America/Fortaleza",
                                            dateStyle: "short",
                                            timeStyle: "short",
                                        })}
                                    </span>
                                </div>
                                {pedido.tipoAtendimento === "MESA" ? (
                                    <span className="pedido-status-fluxo">
                                        Fluxo operacional: {pedido.status}
                                    </span>
                                ) : (
                                    <select
                                        value={pedido.status}
                                        onChange={(evento) =>
                                            alterarStatus(
                                                pedido.id,
                                                evento.target.value
                                            )
                                        }
                                        aria-label={`Status do pedido ${pedido.numeroPedido}`}
                                    >
                                        <option value="NOVO">Novo</option>
                                        <option value="EM_PRODUCAO">
                                            Em preparação
                                        </option>
                                        <option value="PRONTO">Pronto</option>
                                        <option value="SAIU_PARA_ENTREGA">
                                            Saiu para entrega
                                        </option>
                                        <option value="ENTREGUE">Entregue</option>
                                        <option value="FINALIZADO">
                                            Finalizado
                                        </option>
                                        <option value="CANCELADO">Cancelado</option>
                                    </select>
                                )}
                            </article>
                        ))}
                    </div>
                )}
            </section>
        );
    }

    return (
        <div className="dashboard-painel">

            <aside className="dashboard-menu">
                <div className="dashboard-logo">
                    <h2>{nomeEstabelecimento}</h2>
                    <p>Painel Administrativo</p>
                </div>

                <nav className="dashboard-navegacao">
                    <button
                        className={secaoAtiva === "geral" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("geral")}
                    >
                        🏠 Visão Geral
                    </button>
                    <button
                        className={secaoAtiva === "categorias" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("categorias")}
                    >
                        🗂️ Categorias
                    </button>
                    <button
                        className={secaoAtiva === "produtos" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("produtos")}
                    >
                        🍦 Produtos
                    </button>
                    <button
                        className={secaoAtiva === "pedidos" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("pedidos")}
                    >
                        🧾 Pedidos
                    </button>
                    <button
                        className={secaoAtiva === "mesas" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("mesas")}
                    >
                        🍽️ Mesas
                    </button>
                    <button
                        className={secaoAtiva === "usuarios" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("usuarios")}
                    >
                        👥 Usuários
                    </button>
                    <button
                        className={secaoAtiva === "relatorios" ? "menu-ativo" : ""}
                        onClick={() => setSecaoAtiva("relatorios")}
                    >
                        📊 Relatórios
                    </button>
                </nav>

                <button
                    className="dashboard-sair"
                    onClick={sairDoPainel}
                >
                    🚪 Sair do sistema
                </button>
            </aside>

            <main className="dashboard-conteudo">
                <header className="dashboard-cabecalho">
                    <div>
                        <h1>
                            {secaoAtiva === "categorias"
                                ? "Categorias"
                                : secaoAtiva === "produtos"
                                  ? "Produtos"
                                  : secaoAtiva === "usuarios"
                                    ? "Usuários"
                                    : secaoAtiva === "mesas"
                                      ? "Mesas"
                                      : secaoAtiva === "relatorios"
                                        ? "Relatórios"
                                        : secaoAtiva === "pedidos"
                                          ? "Pedidos"
                                  : "Visão Geral"}
                        </h1>
                        <p>
                            Bem-vindo ao painel da {nomeEstabelecimento}!
                        </p>
                    </div>

                    <div className="dashboard-usuario">
                        <span>👤</span>
                        <div>
                            <strong>
                                {usuario?.nome || "Administrador"}
                            </strong>
                            <small>
                                {usuario?.perfil || "Usuário"}
                            </small>
                        </div>
                    </div>
                </header>

                {secaoAtiva !== "geral" ? (
                    secaoAtiva === "usuarios" ? (
                        <LojaUsuarios usuario={usuario} />
                    ) : secaoAtiva === "mesas" ? (
                        <LojaMesas usuario={usuario} />
                    ) : secaoAtiva === "relatorios" ? (
                        <LojaRelatorios usuario={usuario} />
                    ) : secaoAtiva === "pedidos" ? (
                        renderListaPedidos("🧾 Pedidos ativos")
                    ) : (
                        <LojaCatalogo
                            secao={secaoAtiva}
                            usuario={usuario}
                        />
                    )
                ) : (
                    <>
                <section className="dashboard-indicadores">
                    <div className="indicador-card">
                        <span>🧾</span>
                        <p>Pedidos hoje</p>
                        <h2>{carregando ? "…" : pedidosHoje.length}</h2>
                    </div>

                    <div className="indicador-card">
                        <span>👨‍🍳</span>
                        <p>Em preparo</p>
                        <h2>{carregando ? "…" : pedidosEmPreparo.length}</h2>
                    </div>

                    <div className="indicador-card">
                        <span>💰</span>
                        <p>Vendas hoje</p>
                        <h2>
                            {carregando
                                ? "…"
                                : formatarMoeda(vendasHoje)}
                        </h2>
                    </div>

                    <div className="indicador-card">
                        <span>🍽️</span>
                        <p>Mesas ocupadas</p>
                        <h2>{carregando ? "…" : mesasOcupadas}</h2>
                    </div>
                </section>

                {renderListaPedidos("📋 Pedidos recentes", 12)}
                    </>
                )}
            </main>

        </div>
    );
}
