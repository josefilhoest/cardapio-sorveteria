import { useEffect, useState } from "react";
import { apiUrl } from "../utils/api";

export default function LojaUsuarios({ usuario }) {
    const [usuarios, setUsuarios] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [form, setForm] = useState({
        nome: "",
        email: "",
        senha: "",
        perfil: "ATENDENTE",
    });

    const token = localStorage.getItem("painel_token");
    const estabelecimentoId = usuario?.estabelecimentoId;

    async function carregarUsuarios() {
        setErro("");

        try {
            const resposta = await fetch(
                apiUrl(
                    `/api/usuarios?estabelecimentoId=${estabelecimentoId}`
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
                    "Não foi possível carregar usuários."
                );
            }

            setUsuarios(dados);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        let ativo = true;

        async function carregarInicialmente() {
            if (!estabelecimentoId) {
                if (ativo) {
                    setErro(
                        "Este usuário não está associado a um estabelecimento."
                    );
                    setCarregando(false);
                }
                return;
            }

            try {
                const resposta = await fetch(
                    apiUrl(
                        `/api/usuarios?estabelecimentoId=${estabelecimentoId}`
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
    }, [estabelecimentoId, token]);

    async function criarUsuario(evento) {
        evento.preventDefault();
        setErro("");

        if (form.senha.length < 8) {
            setErro(
                "A senha deve ter pelo menos 8 caracteres."
            );
            return;
        }

        try {
            const resposta = await fetch(
                apiUrl("/api/usuarios"),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        ...form,
                        estabelecimentoId,
                    }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível criar o usuário."
                );
            }

            setForm({
                nome: "",
                email: "",
                senha: "",
                perfil: "ATENDENTE",
            });
            await carregarUsuarios();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function alterarAtivo(usuarioAlterado) {
        if (
            !window.confirm(
                `${usuarioAlterado.ativo ? "Desativar" : "Ativar"} o usuário "${usuarioAlterado.nome}"?`
            )
        ) {
            return;
        }

        try {
            const resposta = await fetch(
                apiUrl(`/api/usuarios/${usuarioAlterado.id}`),
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        ativo: !usuarioAlterado.ativo,
                    }),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível alterar o usuário."
                );
            }

            await carregarUsuarios();
        } catch (error) {
            setErro(error.message);
        }
    }

    if (carregando) {
        return <p>Carregando usuários...</p>;
    }

    return (
        <section className="catalogo-painel">
            <form
                className="catalogo-form"
                onSubmit={criarUsuario}
            >
                <h2>Novo usuário</h2>
                {erro && (
                    <p className="dashboard-erro">{erro}</p>
                )}
                <label>
                    Nome
                    <input
                        value={form.nome}
                        onChange={(evento) =>
                            setForm((atual) => ({
                                ...atual,
                                nome: evento.target.value,
                            }))
                        }
                        required
                    />
                </label>
                <label>
                    Email
                    <input
                        type="email"
                        value={form.email}
                        onChange={(evento) =>
                            setForm((atual) => ({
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
                        minLength={8}
                        value={form.senha}
                        onChange={(evento) =>
                            setForm((atual) => ({
                                ...atual,
                                senha: evento.target.value,
                            }))
                        }
                        required
                    />
                </label>
                <label>
                    Perfil
                    <select
                        value={form.perfil}
                        onChange={(evento) =>
                            setForm((atual) => ({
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
                <div className="catalogo-botoes">
                    <button type="submit">Cadastrar</button>
                </div>
            </form>

            <div className="catalogo-lista">
                {usuarios.length === 0 ? (
                    <p>Nenhum usuário cadastrado.</p>
                ) : (
                    usuarios.map((usuarioItem) => (
                        <article
                            className="catalogo-item"
                            key={usuarioItem.id}
                        >
                            <div>
                                <strong>{usuarioItem.nome}</strong>
                                <span>{usuarioItem.email}</span>
                                <span>{usuarioItem.perfil}</span>
                                <span>
                                    {usuarioItem.ativo
                                        ? "Ativo"
                                        : "Inativo"}
                                </span>
                            </div>
                            <div className="catalogo-acoes">
                                <button
                                    type="button"
                                    onClick={() =>
                                        alterarAtivo(usuarioItem)
                                    }
                                >
                                    {usuarioItem.ativo
                                        ? "Desativar"
                                        : "Ativar"}
                                </button>
                            </div>
                        </article>
                    ))
                )}
            </div>
        </section>
    );
}
