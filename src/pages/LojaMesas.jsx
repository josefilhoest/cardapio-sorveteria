import { useEffect, useState } from "react";
import { apiUrl } from "../utils/api";
import { QRCodeSVG } from "qrcode.react";

export default function LojaMesas({ usuario }) {
    const [mesas, setMesas] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [form, setForm] = useState({ numero: "", nome: "" });
    const token = localStorage.getItem("painel_token");
    const estabelecimentoId = usuario?.estabelecimentoId;

    async function carregarMesas() {
        try {
            setErro("");
            const resposta = await fetch(
                apiUrl(`/api/mesas?estabelecimentoId=${estabelecimentoId}`),
                {
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.mensagem || "Não foi possível carregar as mesas.");
            }

            setMesas(dados);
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
                setErro("Este usuário não está associado a um estabelecimento.");
                setCarregando(false);
                return;
            }

            try {
                const resposta = await fetch(
                    apiUrl(`/api/mesas?estabelecimentoId=${estabelecimentoId}`),
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    }
                );
                const dados = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(dados.mensagem || "Não foi possível carregar as mesas.");
                }

                if (ativo) setMesas(dados);
            } catch (error) {
                if (ativo) setErro(error.message);
            } finally {
                if (ativo) setCarregando(false);
            }
        }

        carregarInicialmente();
        return () => {
            ativo = false;
        };
    }, [estabelecimentoId, token]);

    async function criarMesa(evento) {
        evento.preventDefault();
        setErro("");

        try {
            const resposta = await fetch(apiUrl("/api/mesas"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    numero: Number(form.numero),
                    nome: form.nome,
                }),
            });
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.mensagem || "Não foi possível criar a mesa.");
            }

            setForm({ numero: "", nome: "" });
            await carregarMesas();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function alterarMesa(mesa, dadosAlterados) {
        setErro("");

        try {
            const resposta = await fetch(apiUrl(`/api/mesas/${mesa.id}`), {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(dadosAlterados),
            });
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.mensagem || "Não foi possível alterar a mesa.");
            }

            setMesas((atuais) =>
                atuais.map((item) => (item.id === mesa.id ? dados : item))
            );
        } catch (error) {
            setErro(error.message);
        }
    }

    return (
        <section className="loja-gestao">
            <form className="loja-form" onSubmit={criarMesa}>
                <h2>Nova mesa</h2>
                <label>
                    Número
                    <input
                        type="number"
                        min="1"
                        value={form.numero}
                        onChange={(evento) =>
                            setForm((atual) => ({
                                ...atual,
                                numero: evento.target.value,
                            }))
                        }
                        required
                    />
                </label>
                <label>
                    Nome ou identificação
                    <input
                        value={form.nome}
                        onChange={(evento) =>
                            setForm((atual) => ({
                                ...atual,
                                nome: evento.target.value,
                            }))
                        }
                        placeholder="Ex.: Varanda"
                    />
                </label>
                <button type="submit">Adicionar mesa</button>
            </form>

            {erro && <p className="dashboard-erro">{erro}</p>}
            {carregando && <p>Carregando mesas...</p>}

            {!carregando && (
                <div className="mesas-grade">
                    {mesas.map((mesa) => (
                        <article className={`mesa-card mesa-${mesa.status.toLowerCase()}`} key={mesa.id}>
                            <strong>Mesa {mesa.numero}</strong>
                            {mesa.nome && <span>{mesa.nome}</span>}
                            <select
                                value={mesa.status}
                                onChange={(evento) =>
                                    alterarMesa(mesa, { status: evento.target.value })
                                }
                                aria-label={`Status da mesa ${mesa.numero}`}
                            >
                                <option value="LIVRE">Livre</option>
                                <option value="OCUPADA">Ocupada</option>
                                <option value="AGUARDANDO_PAGAMENTO">Aguardando pagamento</option>
                            </select>
                            <button
                                type="button"
                                className="mesa-ativa"
                                onClick={() =>
                                    alterarMesa(mesa, { ativa: !mesa.ativa })
                                }
                            >
                                {mesa.ativa ? "Desativar" : "Ativar"}
                            </button>
                            {mesa.ativa && (
                                <div className="mesa-qr">
                                    <QRCodeSVG
                                        value={`${window.location.origin}/mesa/${mesa.id}`}
                                        size={112}
                                        level="M"
                                    />
                                    <a
                                        href={`/mesa/${mesa.id}`}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Abrir cardápio da mesa
                                    </a>
                                </div>
                            )}
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
