
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../utils/api";
import { formatarMoeda } from "../utils/moeda";
import "./DashboardSuperAdmin.css";

export default function DashboardSuperAdmin() {
    const navigate = useNavigate();
    const [estabelecimentos, setEstabelecimentos] = useState([]);
    const [resumo, setResumo] = useState({
        total: 0,
        ativos: 0,
        licencasAtivas: 0,
    });
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [modoEdicao, setModoEdicao] = useState(null);
    const [secaoAtiva, setSecaoAtiva] = useState("geral");
    const [mensalidades, setMensalidades] = useState([]);
    const [mensalidadeForm, setMensalidadeForm] = useState({
        estabelecimentoId: "",
        referencia: "",
        valor: "",
        vencimento: "",
        observacao: "",
    });
    const [mensalidadeResumo, setMensalidadeResumo] = useState({
        pendentes: 0,
        pagas: 0,
        totalPendente: 0,
        totalPago: 0,
    });
    const [relatorio, setRelatorio] = useState(null);
    const [periodoRelatorio, setPeriodoRelatorio] = useState({
        inicio: "",
        fim: "",
    });
    const [usuarios, setUsuarios] = useState([]);
    const [usuarioForm, setUsuarioForm] = useState({
        nome: "",
        email: "",
        senha: "",
        perfil: "ADMIN_LOJA",
        estabelecimentoId: "",
    });
    const [form, setForm] = useState({
        nome: "",
        nomeFantasia: "",
        telefone: "",
        whatsapp: "",
        endereco: "",
        cidade: "",
        estado: "",
        ativo: true,
        licencaStatus: "ATIVA",
        inicioLicenca: "",
        observacao: "",
    });

    const token = localStorage.getItem("painel_token");

    function sairDoSistema() {
        localStorage.removeItem("painel_token");
        localStorage.removeItem("painel_usuario");

        navigate("/painel", { replace: true });
    }

    async function carregarEstabelecimentos() {
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl("/api/estabelecimentos"),
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível carregar estabelecimentos."
                );
            }

            setEstabelecimentos(
                dados.estabelecimentos
            );
            setResumo(dados.resumo);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        let ativo = true;

        async function carregarInicialmente() {
            try {
                const resposta = await fetch(
                    apiUrl("/api/estabelecimentos"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                const dados = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(
                        dados.mensagem ||
                        "Não foi possível carregar estabelecimentos."
                    );
                }

                if (ativo) {
                    setEstabelecimentos(
                        dados.estabelecimentos
                    );
                    setResumo(dados.resumo);
                }
            } catch (error) {
                if (ativo) {
                    setErro(error.message);
                }
            } finally {
                if (ativo) {
                    setCarregando(false);
                }
            }
        }

        carregarInicialmente();

        return () => {
            ativo = false;
        };
    }, [token]);

    useEffect(() => {
        let ativo = true;

        async function carregarUsuarios() {
            try {
                const resposta = await fetch(
                    apiUrl("/api/usuarios"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                const dados = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(
                        dados.mensagem ||
                        "Não foi possível carregar usuários."
                    );
                }

                if (ativo) {
                    setUsuarios(dados);
                }
            } catch (error) {
                if (ativo) {
                    setErro(error.message);
                }
            }
        }

        carregarUsuarios();

        return () => {
            ativo = false;
        };
    }, [token]);

    useEffect(() => {
        let ativo = true;

        async function carregarMensalidades() {
            try {
                const resposta = await fetch(
                    apiUrl("/api/mensalidades"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                const dados = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(
                        dados.mensagem ||
                        "Não foi possível carregar mensalidades."
                    );
                }

                if (ativo) {
                    setMensalidades(dados.mensalidades);
                    setMensalidadeResumo(dados.resumo);
                }
            } catch (error) {
                if (ativo) {
                    setErro(error.message);
                }
            }
        }

        carregarMensalidades();

        return () => {
            ativo = false;
        };
    }, [token]);

    function limparFormulario() {
        setModoEdicao(null);
        setForm({
            nome: "",
            nomeFantasia: "",
            telefone: "",
            whatsapp: "",
            endereco: "",
            cidade: "",
            estado: "",
            ativo: true,
            licencaStatus: "ATIVA",
            inicioLicenca: "",
            observacao: "",
        });
    }

    function editar(estabelecimento) {
        setModoEdicao(estabelecimento.id);
        setForm({
            nome: estabelecimento.nome || "",
            nomeFantasia:
                estabelecimento.nomeFantasia || "",
            telefone: estabelecimento.telefone || "",
            whatsapp: estabelecimento.whatsapp || "",
            endereco: estabelecimento.endereco || "",
            cidade: estabelecimento.cidade || "",
            estado: estabelecimento.estado || "",
            ativo: estabelecimento.ativo,
            licencaStatus:
                estabelecimento.licencaStatus || "ATIVA",
            inicioLicenca:
                estabelecimento.inicioLicenca || "",
            observacao:
                estabelecimento.observacao || "",
        });
    }

    async function salvarEstabelecimento(evento) {
        evento.preventDefault();
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl(
                    modoEdicao
                        ? `/api/estabelecimentos/${modoEdicao}`
                        : "/api/estabelecimentos"
                ),
                {
                    method: modoEdicao ? "PATCH" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(form),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível salvar o estabelecimento."
                );
            }

            limparFormulario();
            await carregarEstabelecimentos();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function carregarMensalidadesNovamente() {
        const resposta = await fetch(
            apiUrl("/api/mensalidades"),
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );
        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem ||
                "Não foi possível carregar mensalidades."
            );
        }

        setMensalidades(dados.mensalidades);
        setMensalidadeResumo(dados.resumo);
    }

    async function salvarMensalidade(evento) {
        evento.preventDefault();
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl("/api/mensalidades"),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        ...mensalidadeForm,
                        estabelecimentoId: Number(
                            mensalidadeForm.estabelecimentoId
                        ),
                        valor: Number(mensalidadeForm.valor),
                    }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível registrar a mensalidade."
                );
            }

            setMensalidadeForm({
                estabelecimentoId: "",
                referencia: "",
                valor: "",
                vencimento: "",
                observacao: "",
            });
            await carregarMensalidadesNovamente();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function alterarStatusMensalidade(mensalidade, status) {
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl(`/api/mensalidades/${mensalidade.id}`),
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
                    "Não foi possível atualizar a mensalidade."
                );
            }

            await carregarMensalidadesNovamente();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function criarUsuario(evento) {
        evento.preventDefault();
        setErro("");

        if (usuarioForm.senha.length < 8) {
            setErro("A senha deve ter pelo menos 8 caracteres.");
            return;
        }

        try {
            const resposta = await fetch(apiUrl("/api/usuarios"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    ...usuarioForm,
                    estabelecimentoId: Number(usuarioForm.estabelecimentoId),
                }),
            });
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível criar o usuário."
                );
            }

            setUsuarioForm({
                nome: "",
                email: "",
                senha: "",
                perfil: "ADMIN_LOJA",
                estabelecimentoId: "",
            });

            const usuariosResposta = await fetch(apiUrl("/api/usuarios"), {
                headers: { Authorization: `Bearer ${token}` },
            });
            const usuariosDados = await usuariosResposta.json();
            if (usuariosResposta.ok) {
                setUsuarios(usuariosDados);
            }
        } catch (error) {
            setErro(error.message);
        }
    }

    async function alterarUsuario(usuarioAlterado, dadosAlterados) {
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl(`/api/usuarios/${usuarioAlterado.id}`),
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(dadosAlterados),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível atualizar o usuário."
                );
            }

            setUsuarios((atuais) =>
                atuais.map((usuario) =>
                    usuario.id === usuarioAlterado.id
                        ? dados
                        : usuario
                )
            );
        } catch (error) {
            setErro(error.message);
        }
    }

    async function alterarLicenca(estabelecimento, licencaStatus) {
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl(`/api/estabelecimentos/${estabelecimento.id}`),
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ licencaStatus }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível atualizar a licença."
                );
            }

            await carregarEstabelecimentos();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function carregarRelatorio(evento) {
        if (evento) {
            evento.preventDefault();
        }

        setErro("");

        try {
            const parametros = new URLSearchParams();

            if (
                periodoRelatorio.inicio &&
                periodoRelatorio.fim
            ) {
                parametros.set(
                    "inicio",
                    periodoRelatorio.inicio
                );
                parametros.set(
                    "fim",
                    periodoRelatorio.fim
                );
            }

            const resposta = await fetch(
                apiUrl(
                    `/api/relatorios/geral${
                        parametros.toString()
                            ? `?${parametros.toString()}`
                            : ""
                    }`
                ),
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível gerar o relatório."
                );
            }

            setRelatorio(dados);
        } catch (error) {
            setErro(error.message);
        }
    }

    return (
        <div className="superadmin-layout">

            {/* MENU LATERAL */}
            <aside className="superadmin-sidebar">
                <div className="superadmin-marca">
                    <h2>JF DEV</h2>
                    <p>Administração Geral</p>
                </div>

                <nav className="superadmin-menu">
                    <button
                        className={secaoAtiva === "geral" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("geral")}
                    >
                        🏠 Visão Geral
                    </button>

                    <button
                        className={secaoAtiva === "estabelecimentos" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("estabelecimentos")}
                    >
                        🏪 Estabelecimentos
                    </button>

                    <button
                        className={secaoAtiva === "usuarios" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("usuarios")}
                    >
                        👥 Usuários
                    </button>

                    <button
                        className={secaoAtiva === "licencas" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("licencas")}
                    >
                        🔐 Licenças
                    </button>

                    <button
                        className={secaoAtiva === "mensalidades" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("mensalidades")}
                    >
                        💳 Mensalidades
                    </button>

                    <button
                        className={secaoAtiva === "relatorios" ? "superadmin-ativo" : ""}
                        onClick={() => setSecaoAtiva("relatorios")}
                    >
                        📊 Relatórios
                    </button>
                </nav>

                <button
                    className="superadmin-sair"
                    onClick={sairDoSistema}
                >
                    🚪 Sair do sistema
                </button>
            </aside>

            {/* CONTEÚDO PRINCIPAL */}
            <main className="superadmin-conteudo">

                <header className="superadmin-cabecalho">
                    <div>
                        <h1>
                            {secaoAtiva === "estabelecimentos"
                                ? "Estabelecimentos"
                                : secaoAtiva === "usuarios"
                                  ? "Usuários"
                                  : secaoAtiva === "licencas"
                                    ? "Licenças"
                                    : secaoAtiva === "mensalidades"
                                      ? "Mensalidades"
                                      : secaoAtiva === "relatorios"
                                        ? "Relatórios"
                                        : "Visão Geral"}
                        </h1>
                        <p>
                            Gerencie seus estabelecimentos e clientes.
                        </p>
                    </div>

                    <div className="superadmin-perfil">
                        <span>👤</span>
                        <div>
                            <strong>JF DEV</strong>
                            <small>SUPER_ADMIN</small>
                        </div>
                    </div>
                </header>

                {/* INDICADORES */}
                <section className="superadmin-indicadores">

                    <div className="superadmin-card">
                        <span>🏪</span>
                        <p>Estabelecimentos</p>
                        <h2>{carregando ? "…" : resumo.total}</h2>
                    </div>

                    <div className="superadmin-card">
                        <span>✅</span>
                        <p>Clientes ativos</p>
                        <h2>{carregando ? "…" : resumo.ativos}</h2>
                    </div>

                    <div className="superadmin-card">
                        <span>🔐</span>
                        <p>Licenças ativas</p>
                        <h2>{carregando ? "…" : resumo.licencasAtivas}</h2>
                    </div>

                    <div className="superadmin-card">
                        <span>💰</span>
                        <p>Mensalidades</p>
                        <h2>
                            {formatarMoeda(
                                Number(
                                    mensalidadeResumo.totalPendente
                                )
                            )}
                        </h2>
                    </div>

                </section>

                {(secaoAtiva === "geral" ||
                    secaoAtiva === "estabelecimentos") && (
                <section className="superadmin-estabelecimentos">
                    <div className="superadmin-secao-titulo">
                        <h2>🏪 Estabelecimentos cadastrados</h2>
                    </div>
                    {erro && (
                        <p className="superadmin-erro">{erro}</p>
                    )}
                    {carregando && (
                        <p>Carregando estabelecimentos...</p>
                    )}
                    {!carregando && (
                        <div className="superadmin-gerenciamento">
                            <form
                                className="superadmin-form"
                                onSubmit={salvarEstabelecimento}
                            >
                                <h3>
                                    {modoEdicao
                                        ? "Editar estabelecimento"
                                        : "Novo estabelecimento"}
                                </h3>
                                {[
                                    ["nome", "Nome", "text"],
                                    ["nomeFantasia", "Nome fantasia", "text"],
                                    ["telefone", "Telefone", "text"],
                                    ["whatsapp", "WhatsApp", "text"],
                                    ["endereco", "Endereço", "text"],
                                    ["cidade", "Cidade", "text"],
                                    ["estado", "Estado (UF)", "text"],
                                ].map(([campo, rotulo, tipo]) => (
                                    <label key={campo}>
                                        {rotulo}
                                        <input
                                            type={tipo}
                                            value={form[campo]}
                                            maxLength={
                                                campo === "estado"
                                                    ? 2
                                                    : undefined
                                            }
                                            onChange={(evento) =>
                                                setForm((atual) => ({
                                                    ...atual,
                                                    [campo]:
                                                        evento.target.value,
                                                }))
                                            }
                                            required={campo === "nome"}
                                        />
                                    </label>
                                ))}
                                <label>
                                    Situação da licença
                                    <select
                                        value={form.licencaStatus}
                                        onChange={(evento) =>
                                            setForm((atual) => ({
                                                ...atual,
                                                licencaStatus:
                                                    evento.target.value,
                                            }))
                                        }
                                    >
                                        <option value="ATIVA">ATIVA</option>
                                        <option value="BLOQUEADA">BLOQUEADA</option>
                                        <option value="SUSPENSA">SUSPENSA</option>
                                    </select>
                                </label>
                                <label>
                                    Início da licença
                                    <input
                                        type="date"
                                        value={form.inicioLicenca || ""}
                                        onChange={(evento) =>
                                            setForm((atual) => ({
                                                ...atual,
                                                inicioLicenca:
                                                    evento.target.value,
                                            }))
                                        }
                                    />
                                </label>
                                <label>
                                    Observação
                                    <textarea
                                        value={form.observacao}
                                        onChange={(evento) =>
                                            setForm((atual) => ({
                                                ...atual,
                                                observacao:
                                                    evento.target.value,
                                            }))
                                        }
                                    />
                                </label>
                                <label className="superadmin-check">
                                    <input
                                        type="checkbox"
                                        checked={form.ativo}
                                        onChange={(evento) =>
                                            setForm((atual) => ({
                                                ...atual,
                                                ativo:
                                                    evento.target.checked,
                                            }))
                                        }
                                    />
                                    Estabelecimento ativo
                                </label>
                                <div className="superadmin-form-acoes">
                                    <button type="submit">
                                        {modoEdicao
                                            ? "Salvar"
                                            : "Cadastrar"}
                                    </button>
                                    {modoEdicao && (
                                        <button
                                            type="button"
                                            onClick={limparFormulario}
                                        >
                                            Cancelar
                                        </button>
                                    )}
                                </div>
                            </form>

                            <div className="superadmin-lista">
                                {estabelecimentos.length === 0 ? (
                                    <p>Nenhum estabelecimento cadastrado.</p>
                                ) : (
                                    estabelecimentos.map((item) => (
                                        <article
                                            className="superadmin-item"
                                            key={item.id}
                                        >
                                            <div>
                                                <strong>
                                                    {item.nomeFantasia ||
                                                        item.nome}
                                                </strong>
                                                <span>{item.nome}</span>
                                                <span>
                                                    {item.ativo
                                                        ? "Ativo"
                                                        : "Inativo"}
                                                    {" • "}
                                                    Licença {item.licencaStatus}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    editar(item)
                                                }
                                            >
                                                Editar
                                            </button>
                                        </article>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </section>
                )}

                {secaoAtiva === "usuarios" && (
                    <section className="superadmin-estabelecimentos">
                        <div className="superadmin-secao-titulo">
                            <h2>👥 Usuários</h2>
                        </div>
                        {erro && (
                            <p className="superadmin-erro">{erro}</p>
                        )}
                        <div className="superadmin-gerenciamento">
                            <form
                                className="superadmin-form"
                                onSubmit={criarUsuario}
                            >
                                <h3>Novo usuário</h3>
                                <label>
                                    Nome
                                    <input
                                        value={usuarioForm.nome}
                                        onChange={(evento) =>
                                            setUsuarioForm((atual) => ({
                                                ...atual,
                                                nome: evento.target.value,
                                            }))
                                        }
                                        required
                                    />
                                </label>
                                <label>
                                    E-mail
                                    <input
                                        type="email"
                                        value={usuarioForm.email}
                                        onChange={(evento) =>
                                            setUsuarioForm((atual) => ({
                                                ...atual,
                                                email: evento.target.value,
                                            }))
                                        }
                                        required
                                    />
                                </label>
                                <label>
                                    Senha
                                    <input
                                        type="password"
                                        value={usuarioForm.senha}
                                        onChange={(evento) =>
                                            setUsuarioForm((atual) => ({
                                                ...atual,
                                                senha: evento.target.value,
                                            }))
                                        }
                                        minLength={8}
                                        required
                                    />
                                </label>
                                <label>
                                    Perfil
                                    <select
                                        value={usuarioForm.perfil}
                                        onChange={(evento) =>
                                            setUsuarioForm((atual) => ({
                                                ...atual,
                                                perfil: evento.target.value,
                                            }))
                                        }
                                    >
                                        <option value="ADMIN_LOJA">Administrador da loja</option>
                                        <option value="ATENDENTE">Atendente</option>
                                        <option value="COZINHA">Cozinha</option>
                                        <option value="ENTREGADOR">Entregador</option>
                                    </select>
                                </label>
                                <label>
                                    Estabelecimento
                                    <select
                                        value={usuarioForm.estabelecimentoId}
                                        onChange={(evento) =>
                                            setUsuarioForm((atual) => ({
                                                ...atual,
                                                estabelecimentoId: evento.target.value,
                                            }))
                                        }
                                        required
                                    >
                                        <option value="">Selecione</option>
                                        {estabelecimentos.map((item) => (
                                            <option value={item.id} key={item.id}>
                                                {item.nomeFantasia || item.nome}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <div className="superadmin-form-acoes">
                                    <button type="submit">Cadastrar usuário</button>
                                </div>
                            </form>

                            <div className="superadmin-lista">
                                {usuarios.length === 0 ? (
                                    <p>Nenhum usuário cadastrado.</p>
                                ) : (
                                    usuarios.map((item) => (
                                        <article className="superadmin-item" key={item.id}>
                                            <div>
                                                <strong>{item.nome}</strong>
                                                <span>{item.email}</span>
                                                <span>
                                                    {item.perfil} • {item.ativo ? "Ativo" : "Inativo"}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    alterarUsuario(item, { ativo: !item.ativo })
                                                }
                                            >
                                                {item.ativo ? "Desativar" : "Ativar"}
                                            </button>
                                        </article>
                                    ))
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {secaoAtiva === "licencas" && (
                    <section className="superadmin-estabelecimentos">
                        <div className="superadmin-secao-titulo">
                            <h2>🔐 Licenças</h2>
                        </div>
                        {erro && (
                            <p className="superadmin-erro">{erro}</p>
                        )}
                        <div className="superadmin-lista">
                            {estabelecimentos.map((item) => (
                                <article className="superadmin-item" key={item.id}>
                                    <div>
                                        <strong>{item.nomeFantasia || item.nome}</strong>
                                        <span>
                                            Licença atual: {item.licencaStatus}
                                        </span>
                                    </div>
                                    <select
                                        value={item.licencaStatus}
                                        onChange={(evento) =>
                                            alterarLicenca(item, evento.target.value)
                                        }
                                        aria-label={`Licença de ${item.nomeFantasia || item.nome}`}
                                    >
                                        <option value="ATIVA">ATIVA</option>
                                        <option value="BLOQUEADA">BLOQUEADA</option>
                                        <option value="SUSPENSA">SUSPENSA</option>
                                    </select>
                                </article>
                            ))}
                        </div>
                    </section>
                )}

                {secaoAtiva === "mensalidades" && (
                    <section className="superadmin-estabelecimentos">
                        <div className="superadmin-secao-titulo">
                            <h2>💳 Mensalidades</h2>
                        </div>
                        {erro && (
                            <p className="superadmin-erro">{erro}</p>
                        )}
                        <div className="superadmin-gerenciamento">
                            <form
                                className="superadmin-form"
                                onSubmit={salvarMensalidade}
                            >
                                <h3>Nova mensalidade</h3>
                                <label>
                                    Estabelecimento
                                    <select
                                        value={
                                            mensalidadeForm.estabelecimentoId
                                        }
                                        onChange={(evento) =>
                                            setMensalidadeForm((atual) => ({
                                                ...atual,
                                                estabelecimentoId:
                                                    evento.target.value,
                                            }))
                                        }
                                        required
                                    >
                                        <option value="">Selecione</option>
                                        {estabelecimentos.map((item) => (
                                            <option key={item.id} value={item.id}>
                                                {item.nomeFantasia || item.nome}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Referência (AAAA-MM)
                                    <input
                                        value={mensalidadeForm.referencia}
                                        placeholder="2026-11"
                                        pattern="[0-9]{4}-[0-9]{2}"
                                        onChange={(evento) =>
                                            setMensalidadeForm((atual) => ({
                                                ...atual,
                                                referencia: evento.target.value,
                                            }))
                                        }
                                        required
                                    />
                                </label>
                                <label>
                                    Valor
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={mensalidadeForm.valor}
                                        onChange={(evento) =>
                                            setMensalidadeForm((atual) => ({
                                                ...atual,
                                                valor: evento.target.value,
                                            }))
                                        }
                                        required
                                    />
                                </label>
                                <label>
                                    Vencimento
                                    <input
                                        type="date"
                                        value={mensalidadeForm.vencimento}
                                        onChange={(evento) =>
                                            setMensalidadeForm((atual) => ({
                                                ...atual,
                                                vencimento: evento.target.value,
                                            }))
                                        }
                                        required
                                    />
                                </label>
                                <label>
                                    Observação
                                    <textarea
                                        value={mensalidadeForm.observacao}
                                        onChange={(evento) =>
                                            setMensalidadeForm((atual) => ({
                                                ...atual,
                                                observacao: evento.target.value,
                                            }))
                                        }
                                    />
                                </label>
                                <div className="superadmin-form-acoes">
                                    <button type="submit">Cadastrar</button>
                                </div>
                            </form>

                            <div className="superadmin-lista">
                                {mensalidades.length === 0 ? (
                                    <p>Nenhuma mensalidade cadastrada.</p>
                                ) : (
                                    mensalidades.map((item) => (
                                        <article
                                            className="superadmin-item"
                                            key={item.id}
                                        >
                                            <div>
                                                <strong>
                                                    {item.estabelecimento?.nomeFantasia ||
                                                        item.estabelecimento?.nome ||
                                                        "Estabelecimento"}
                                                </strong>
                                                <span>
                                                    {item.referencia} • Vence em{" "}
                                                    {item.vencimento}
                                                </span>
                                                <span>
                                                    {formatarMoeda(Number(item.valor))} •{" "}
                                                    {item.statusEfetivo || item.status}
                                                </span>
                                            </div>
                                            {item.status !== "PAGA" ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        alterarStatusMensalidade(
                                                            item,
                                                            "PAGA"
                                                        )
                                                    }
                                                >
                                                    Marcar paga
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        alterarStatusMensalidade(
                                                            item,
                                                            "PENDENTE"
                                                        )
                                                    }
                                                >
                                                    Reabrir
                                                </button>
                                            )}
                                        </article>
                                    ))
                                )}
                            </div>
                        </div>
                    </section>
                )}

                {secaoAtiva === "relatorios" && (
                    <section className="superadmin-estabelecimentos">
                        <div className="superadmin-secao-titulo">
                            <h2>📊 Relatório geral</h2>
                        </div>
                        <form
                            className="superadmin-form"
                            onSubmit={carregarRelatorio}
                        >
                            <label>
                                Início
                                <input
                                    type="date"
                                    value={periodoRelatorio.inicio}
                                    onChange={(evento) =>
                                        setPeriodoRelatorio((atual) => ({
                                            ...atual,
                                            inicio: evento.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <label>
                                Fim
                                <input
                                    type="date"
                                    value={periodoRelatorio.fim}
                                    onChange={(evento) =>
                                        setPeriodoRelatorio((atual) => ({
                                            ...atual,
                                            fim: evento.target.value,
                                        }))
                                    }
                                />
                            </label>
                            <div className="superadmin-form-acoes">
                                <button type="submit">Gerar relatório</button>
                            </div>
                        </form>

                        {erro && (
                            <p className="superadmin-erro">{erro}</p>
                        )}

                        {relatorio && (
                            <div className="superadmin-lista">
                                <article className="superadmin-item">
                                    <div>
                                        <strong>Estabelecimentos</strong>
                                        <span>
                                            {relatorio.estabelecimentos.total} total •{" "}
                                            {relatorio.estabelecimentos.ativos} ativos
                                        </span>
                                        <span>
                                            Licenças:{" "}
                                            {relatorio.estabelecimentos.licencasAtivas} ativas •{" "}
                                            {relatorio.estabelecimentos.licencasBloqueadas} bloqueadas •{" "}
                                            {relatorio.estabelecimentos.licencasSuspensas} suspensas
                                        </span>
                                    </div>
                                </article>
                                <article className="superadmin-item">
                                    <div>
                                        <strong>Mensalidades</strong>
                                        <span>
                                            {relatorio.mensalidades.pendentes} pendentes •{" "}
                                            {relatorio.mensalidades.pagas} pagas
                                        </span>
                                        <span>
                                            Pendente:{" "}
                                            {formatarMoeda(
                                                Number(
                                                    relatorio.mensalidades.valorPendente
                                                )
                                            )}
                                        </span>
                                    </div>
                                </article>
                                <article className="superadmin-item">
                                    <div>
                                        <strong>Vendas confirmadas</strong>
                                        <span>
                                            {relatorio.vendas.pedidos} pedidos pagos
                                        </span>
                                        <span>
                                            Total:{" "}
                                            {formatarMoeda(
                                                Number(relatorio.vendas.total)
                                            )}
                                        </span>
                                    </div>
                                </article>
                                {relatorio.vendas.porEstabelecimento.map((item) => (
                                    <article
                                        className="superadmin-item"
                                        key={item.estabelecimentoId}
                                    >
                                        <div>
                                            <strong>{item.nome}</strong>
                                            <span>{item.pedidos} pedidos</span>
                                            <span>
                                                {formatarMoeda(
                                                    Number(item.vendas)
                                                )}
                                            </span>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                )}

            </main>
        </div>
    );
}
