
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { apiUrl } from "../utils/api.js";

export default function RotaProtegida({
    children,
    perfisPermitidos = [],
}) {
    const [verificando, setVerificando] = useState(true);
    const [autenticado, setAutenticado] = useState(false);
    const [usuario, setUsuario] = useState(null);

    useEffect(() => {
        const controlador = new AbortController();

        async function verificarSessao() {
            const token = localStorage.getItem("painel_token");

            if (!token) {
                setVerificando(false);
                return;
            }

            try {
                const resposta = await fetch(
                    apiUrl("/api/auth/me"),
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                        signal: controlador.signal,
                    }
                );

                if (!resposta.ok) {
                    if (
                        resposta.status === 401 ||
                        resposta.status === 403
                    ) {
                        localStorage.removeItem("painel_token");
                        localStorage.removeItem("painel_usuario");
                    }

                    return;
                }

                const dados = await resposta.json();

                if (!dados.usuario) {
                    return;
                }

                setUsuario(dados.usuario);
                setAutenticado(true);
            } catch (erro) {
                if (erro.name !== "AbortError") {
                    console.error(
                        "Erro ao verificar sessão:",
                        erro
                    );
                }
            } finally {
                if (!controlador.signal.aborted) {
                    setVerificando(false);
                }
            }
        }

        verificarSessao();

        return () => controlador.abort();
    }, []);

    if (verificando) {
        return <p>Verificando autenticação...</p>;
    }

    if (!autenticado) {
        return <Navigate to="/painel" replace />;
    }

    if (
        perfisPermitidos.length > 0 &&
        !perfisPermitidos.includes(usuario?.perfil)
    ) {
        return (
            <main style={{ padding: "30px" }}>
                <h2>Acesso não autorizado</h2>
                <p>
                    Seu perfil não possui permissão
                    para acessar esta área.
                </p>
            </main>
        );
    }

    return children;
}
