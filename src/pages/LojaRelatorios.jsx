import { useEffect, useState } from "react";
import { apiUrl } from "../utils/api";
import { formatarMoeda } from "../utils/moeda";

export default function LojaRelatorios({ usuario }) {
    const [inicio, setInicio] = useState("");
    const [fim, setFim] = useState("");
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    async function carregarRelatorio(periodo = {}) {
        setCarregando(true);
        setErro("");

        try {
            const parametros = new URLSearchParams();
            if (periodo.inicio) parametros.set("inicio", periodo.inicio);
            if (periodo.fim) parametros.set("fim", periodo.fim);

            const resposta = await fetch(
                apiUrl(
                    `/api/relatorios/estabelecimento/${usuario.estabelecimentoId}?${parametros}`
                ),
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem("painel_token")}`,
                    },
                }
            );
            const resultado = await resposta.json();

            if (!resposta.ok) {
                throw new Error(resultado.mensagem || "Não foi possível gerar o relatório.");
            }

            setDados(resultado);
        } catch (error) {
            setErro(error.message);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        let ativo = true;

        async function carregarInicialmente() {
            if (!usuario?.estabelecimentoId) {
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
                        `/api/relatorios/estabelecimento/${usuario.estabelecimentoId}`
                    ),
                    {
                        headers: {
                            Authorization: `Bearer ${localStorage.getItem("painel_token")}`,
                        },
                    }
                );
                const resultado = await resposta.json();

                if (!resposta.ok) {
                    throw new Error(
                        resultado.mensagem ||
                        "Não foi possível gerar o relatório."
                    );
                }

                if (ativo) {
                    setDados(resultado);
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
    }, [usuario?.estabelecimentoId]);

    function filtrar(evento) {
        evento.preventDefault();
        carregarRelatorio({ inicio, fim });
    }

    return (
        <section className="loja-gestao">
            <form className="loja-form loja-form-periodo" onSubmit={filtrar}>
                <h2>Período</h2>
                <label>
                    Início
                    <input
                        type="date"
                        value={inicio}
                        onChange={(evento) => setInicio(evento.target.value)}
                    />
                </label>
                <label>
                    Fim
                    <input
                        type="date"
                        value={fim}
                        onChange={(evento) => setFim(evento.target.value)}
                    />
                </label>
                <button type="submit">Gerar relatório</button>
                <button
                    type="button"
                    onClick={() => {
                        setInicio("");
                        setFim("");
                        carregarRelatorio();
                    }}
                >
                    Limpar período
                </button>
            </form>

            <p className="relatorio-observacao">
                Vendas consideram pagamentos confirmados no fechamento da
                comanda; pedidos não pagos continuam fora dos totais.
            </p>

            {erro && <p className="dashboard-erro">{erro}</p>}
            {carregando && <p>Gerando relatório...</p>}

            {dados && !carregando && (
                <>
                    <div className="dashboard-indicadores relatorio-indicadores">
                        <div className="indicador-card">
                            <span>🧾</span>
                            <p>Pedidos pagos</p>
                            <h2>{dados.pedidos.quantidade}</h2>
                        </div>
                        <div className="indicador-card">
                            <span>💰</span>
                            <p>Vendas no período</p>
                            <h2>{formatarMoeda(dados.pedidos.total)}</h2>
                        </div>
                    </div>

                    <div className="relatorio-grid">
                        <article>
                            <h2>Pedidos por status</h2>
                            {Object.entries(dados.pedidos.porStatus).length === 0 ? (
                                <p>Nenhum pedido no período.</p>
                            ) : (
                                Object.entries(dados.pedidos.porStatus).map(([status, quantidade]) => (
                                    <div className="relatorio-linha" key={status}>
                                        <span>{status}</span>
                                        <strong>{quantidade}</strong>
                                    </div>
                                ))
                            )}
                        </article>
                        <article>
                            <h2>Vendas por atendimento</h2>
                            {Object.entries(dados.pedidos.vendasPorTipo).length === 0 ? (
                                <p>Nenhuma venda no período.</p>
                            ) : (
                                Object.entries(dados.pedidos.vendasPorTipo).map(([tipo, valor]) => (
                                    <div className="relatorio-linha" key={tipo}>
                                        <span>{tipo}</span>
                                        <strong>{formatarMoeda(valor)}</strong>
                                    </div>
                                ))
                            )}
                        </article>
                    </div>
                </>
            )}
        </section>
    );
}
