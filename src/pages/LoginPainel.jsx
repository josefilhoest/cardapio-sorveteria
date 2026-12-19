import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiUrl } from "../utils/api.js";
import "./LoginPainel.css";

function LoginPainel() {
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(false);
    const navigate = useNavigate();

    async function fazerLogin(evento) {
        evento.preventDefault();

        setErro("");
        setCarregando(true);

        try {
            const resposta = await fetch(
                apiUrl("/api/auth/login"),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email,
                        senha,
                    }),
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok) {
                setErro(
                    dados.mensagem ||
                    "Não foi possível realizar o login."
                );

                return;
            }

            localStorage.setItem(
                "painel_token",
                dados.token
            );

            localStorage.setItem(
                "painel_usuario",
                JSON.stringify(dados.usuario)
            );

            if (dados.estabelecimento) {
                localStorage.setItem(
                    "painel_estabelecimento",
                    JSON.stringify(dados.estabelecimento)
                );
            } else {
                localStorage.removeItem(
                    "painel_estabelecimento"
                );
            }

            if (dados.usuario.perfil === "SUPER_ADMIN") {
                navigate("/painel/admin", { replace: true });
            } else if (dados.usuario.perfil === "ADMIN_LOJA") {
                navigate("/painel/dashboard", { replace: true });
            } else if (
                ["ATENDENTE", "COZINHA", "ENTREGADOR"].includes(
                    dados.usuario.perfil
                )
            ) {
                navigate("/painel/operacional", { replace: true });
            } else {
                setErro(
                    "Seu perfil ainda não possui um painel disponível."
                );
            }

        } catch (error) {
            console.error(
                "Erro ao realizar login:",
                error
            );

            setErro(
                "Não foi possível conectar ao servidor."
            );
        } finally {
            setCarregando(false);
        }
    }

    return (
        <main className="login-page">
            <section
                className="login-card"
                aria-labelledby="login-title"
            >
                <div className="login-brand">
                    <span className="login-brand-icon" aria-hidden="true">
                        🍦
                    </span>
                    <span>JF DEV</span>
                </div>

                <div className="login-intro">
                    <p className="login-eyebrow">PAINEL DE GESTÃO</p>
                    <h1 id="login-title">Acesse seu painel</h1>
                    <p>
                        Entre com suas credenciais para gerenciar seu
                        estabelecimento.
                    </p>
                </div>

                <form className="login-form" onSubmit={fazerLogin}>
                    <div className="login-field">
                        <label htmlFor="email">E-mail</label>
                        <input
                            id="email"
                            type="email"
                            autoComplete="username"
                            placeholder="seu@email.com"
                            value={email}
                            onChange={(evento) =>
                                setEmail(evento.target.value)
                            }
                            required
                        />
                    </div>

                    <div className="login-field">
                        <label htmlFor="senha">Senha</label>
                        <div className="login-password">
                            <input
                                id="senha"
                                type={mostrarSenha ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="Digite sua senha"
                                value={senha}
                                onChange={(evento) =>
                                    setSenha(evento.target.value)
                                }
                                required
                            />
                            <button
                                className="login-password-toggle"
                                type="button"
                                aria-label={
                                    mostrarSenha
                                        ? "Ocultar senha"
                                        : "Mostrar senha"
                                }
                                aria-pressed={mostrarSenha}
                                onClick={() =>
                                    setMostrarSenha((visivel) => !visivel)
                                }
                            >
                                {mostrarSenha ? "Ocultar" : "Mostrar"}
                            </button>
                        </div>
                    </div>

                    {erro && (
                        <p className="login-error" role="alert">
                            {erro}
                        </p>
                    )}

                    <button
                        className="login-submit"
                        type="submit"
                        disabled={carregando}
                        aria-busy={carregando}
                    >
                        {carregando && (
                            <span
                                className="login-spinner"
                                aria-hidden="true"
                            />
                        )}
                        {carregando ? "Entrando..." : "Entrar"}
                    </button>
                </form>

                <p className="login-footer">
                    Acesso restrito a usuários autorizados.
                </p>
            </section>
        </main>
    );
}

export default LoginPainel;