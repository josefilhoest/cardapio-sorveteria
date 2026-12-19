import { useEffect, useRef, useState } from "react";
import { apiUrl } from "../utils/api";
import { formatarMoeda } from "../utils/moeda";

function obterUrlImagem(imagem) {
    if (/^https?:\/\//i.test(imagem || "")) {
        return imagem;
    }

    return apiUrl(imagem.startsWith("/") ? imagem : `/${imagem}`);
}

export default function LojaCatalogo({ secao, usuario }) {
    const [categorias, setCategorias] = useState([]);
    const [produtos, setProdutos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [modoEdicao, setModoEdicao] = useState(null);

    const [categoriaForm, setCategoriaForm] = useState({
        nome: "",
        slug: "",
        ativa: true,
    });

    const [produtoForm, setProdutoForm] = useState({
        nome: "",
        descricao: "",
        preco: "",
        imagem: "",
        categoriaId: "",
        disponivel: true,
        ativo: true,
    });
    const [arquivoImagem, setArquivoImagem] = useState(null);
    const [previewImagem, setPreviewImagem] = useState("");
    const inputImagemRef = useRef(null);

    const token = localStorage.getItem("painel_token");
    const estabelecimentoId = usuario?.estabelecimentoId;

    function limparArquivoImagem() {
        setArquivoImagem(null);
        setPreviewImagem("");
        if (inputImagemRef.current) {
            inputImagemRef.current.value = "";
        }
    }

    function selecionarImagem(evento) {
        const arquivo = evento.target.files?.[0] || null;

        if (!arquivo) {
            limparArquivoImagem();
            return;
        }

        const formatosPermitidos = [
            "image/jpeg",
            "image/png",
            "image/webp",
        ];

        if (!formatosPermitidos.includes(arquivo.type)) {
            setErro("Escolha uma imagem JPG, PNG ou WEBP.");
            limparArquivoImagem();
            return;
        }

        if (arquivo.size > 5 * 1024 * 1024) {
            setErro("A imagem deve ter no máximo 5 MB.");
            limparArquivoImagem();
            return;
        }

        setErro("");
        setArquivoImagem(arquivo);

        const leitor = new FileReader();
        leitor.onload = () => setPreviewImagem(String(leitor.result || ""));
        leitor.onerror = () => {
            setArquivoImagem(null);
            setPreviewImagem("");
            setErro("Não foi possível visualizar esta imagem.");
        };
        leitor.readAsDataURL(arquivo);
    }

    async function carregarDados() {
        setCarregando(true);
        setErro("");

        try {
            const categoriasResposta = await fetch(
                apiUrl(
                    `/api/categorias?estabelecimentoId=${estabelecimentoId}`
                )
            );
            const categoriasDados =
                await categoriasResposta.json();

            if (!categoriasResposta.ok) {
                throw new Error(
                    categoriasDados.mensagem ||
                    "Não foi possível carregar categorias."
                );
            }

            setCategorias(categoriasDados);

            const produtosResposta = await fetch(
                apiUrl(
                    `/api/produtos?estabelecimentoId=${estabelecimentoId}`
                )
            );
            const produtosDados =
                await produtosResposta.json();

            if (!produtosResposta.ok) {
                throw new Error(
                    produtosDados.mensagem ||
                    "Não foi possível carregar produtos."
                );
            }

            setProdutos(produtosDados);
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
                const categoriasResposta = await fetch(
                    apiUrl(
                        `/api/categorias?estabelecimentoId=${estabelecimentoId}`
                    )
                );
                const categoriasDados =
                    await categoriasResposta.json();

                if (!categoriasResposta.ok) {
                    throw new Error(
                        categoriasDados.mensagem ||
                        "Não foi possível carregar categorias."
                    );
                }

                const produtosResposta = await fetch(
                    apiUrl(
                        `/api/produtos?estabelecimentoId=${estabelecimentoId}`
                    )
                );
                const produtosDados =
                    await produtosResposta.json();

                if (!produtosResposta.ok) {
                    throw new Error(
                        produtosDados.mensagem ||
                        "Não foi possível carregar produtos."
                    );
                }

                if (ativo) {
                    setCategorias(categoriasDados);
                    setProdutos(produtosDados);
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
    }, [estabelecimentoId]);

    function gerarSlug(texto) {
        return texto
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
    }

    async function salvarCategoria(evento) {
        evento.preventDefault();
        setErro("");

        const payload = {
            nome: categoriaForm.nome.trim(),
            slug:
                categoriaForm.slug.trim() ||
                gerarSlug(categoriaForm.nome),
            ativa: categoriaForm.ativa,
        };

        try {
            const resposta = await fetch(
                apiUrl(
                    modoEdicao
                        ? `/api/categorias/${modoEdicao}`
                        : "/api/categorias"
                ),
                {
                    method: modoEdicao ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(payload),
                }
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível salvar a categoria."
                );
            }

            setCategoriaForm({
                nome: "",
                slug: "",
                ativa: true,
            });
            setModoEdicao(null);
            await carregarDados();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function excluirCategoria(categoria) {
        if (
            !window.confirm(
                `Excluir a categoria "${categoria.nome}"?`
            )
        ) {
            return;
        }

        try {
            const resposta = await fetch(
                apiUrl(`/api/categorias/${categoria.id}`),
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!resposta.ok) {
                const dados = await resposta.json();
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível excluir a categoria."
                );
            }

            await carregarDados();
        } catch (error) {
            setErro(error.message);
        }
    }

    function editarCategoria(categoria) {
        setModoEdicao(categoria.id);
        setCategoriaForm({
            nome: categoria.nome,
            slug: categoria.slug,
            ativa: categoria.ativa,
        });
    }

    async function salvarProduto(evento) {
        evento.preventDefault();
        setErro("");

        const payload = {
            nome: produtoForm.nome.trim(),
            descricao: produtoForm.descricao.trim(),
            preco: Number(produtoForm.preco),
            imagem: produtoForm.imagem.trim(),
            categoriaId: Number(produtoForm.categoriaId),
            disponivel: produtoForm.disponivel,
            ativo: produtoForm.ativo,
        };

        if (!payload.nome || payload.preco < 0 || !payload.categoriaId) {
            setErro(
                "Informe nome, preço válido e categoria."
            );
            return;
        }

        try {
            const requisicao = {
                method: modoEdicao ? "PUT" : "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            };

            if (arquivoImagem) {
                const dadosFormulario = new FormData();
                Object.entries(payload).forEach(([chave, valor]) => {
                    dadosFormulario.append(chave, String(valor));
                });
                dadosFormulario.append("imagemArquivo", arquivoImagem);
                requisicao.body = dadosFormulario;
            } else {
                requisicao.headers["Content-Type"] = "application/json";
                requisicao.body = JSON.stringify(payload);
            }

            const resposta = await fetch(
                apiUrl(
                    modoEdicao
                        ? `/api/produtos/${modoEdicao}`
                        : "/api/produtos"
                ),
                requisicao
            );
            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível salvar o produto."
                );
            }

            setProdutoForm({
                nome: "",
                descricao: "",
                preco: "",
                imagem: "",
                categoriaId: "",
                disponivel: true,
                ativo: true,
            });
            limparArquivoImagem();
            setModoEdicao(null);
            await carregarDados();
        } catch (error) {
            setErro(error.message);
        }
    }

    async function excluirProduto(produto) {
        if (
            !window.confirm(
                `Excluir o produto "${produto.nome}"?`
            )
        ) {
            return;
        }

        try {
            const resposta = await fetch(
                apiUrl(`/api/produtos/${produto.id}`),
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!resposta.ok) {
                const dados = await resposta.json();
                throw new Error(
                    dados.mensagem ||
                    "Não foi possível excluir o produto."
                );
            }

            await carregarDados();
        } catch (error) {
            setErro(error.message);
        }
    }

    function editarProduto(produto) {
        limparArquivoImagem();
        setModoEdicao(produto.id);
        setProdutoForm({
            nome: produto.nome,
            descricao: produto.descricao || "",
            preco: String(produto.preco),
            imagem: produto.imagem || "",
            categoriaId: String(produto.categoriaId),
            disponivel: produto.disponivel,
            ativo: produto.ativo,
        });
    }

    function cancelarEdicao() {
        limparArquivoImagem();
        setModoEdicao(null);
        setCategoriaForm({
            nome: "",
            slug: "",
            ativa: true,
        });
        setProdutoForm({
            nome: "",
            descricao: "",
            preco: "",
            imagem: "",
            categoriaId: "",
            disponivel: true,
            ativo: true,
        });
    }

    if (carregando) {
        return <p>Carregando cadastro...</p>;
    }

    if (erro) {
        return (
            <section className="catalogo-painel">
                <p className="dashboard-erro">{erro}</p>
            </section>
        );
    }

    return (
        <section className="catalogo-painel">
            {secao === "categorias" ? (
                <>
                    <form
                        className="catalogo-form"
                        onSubmit={salvarCategoria}
                    >
                        <h2>
                            {modoEdicao
                                ? "Editar categoria"
                                : "Nova categoria"}
                        </h2>
                        <label>
                            Nome
                            <input
                                value={categoriaForm.nome}
                                onChange={(evento) =>
                                    setCategoriaForm((atual) => ({
                                        ...atual,
                                        nome: evento.target.value,
                                    }))
                                }
                                required
                            />
                        </label>
                        <label>
                            Identificador
                            <input
                                value={categoriaForm.slug}
                                onChange={(evento) =>
                                    setCategoriaForm((atual) => ({
                                        ...atual,
                                        slug: evento.target.value,
                                    }))
                                }
                                placeholder="Gerado automaticamente"
                            />
                        </label>
                        <label className="catalogo-check">
                            <input
                                type="checkbox"
                                checked={categoriaForm.ativa}
                                onChange={(evento) =>
                                    setCategoriaForm((atual) => ({
                                        ...atual,
                                        ativa: evento.target.checked,
                                    }))
                                }
                            />
                            Categoria ativa
                        </label>
                        <div className="catalogo-botoes">
                            <button type="submit">
                                {modoEdicao ? "Salvar" : "Cadastrar"}
                            </button>
                            {modoEdicao && (
                                <button
                                    type="button"
                                    className="botao-secundario"
                                    onClick={cancelarEdicao}
                                >
                                    Cancelar
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="catalogo-lista">
                        {categorias.length === 0 ? (
                            <p>Nenhuma categoria cadastrada.</p>
                        ) : (
                            categorias.map((categoria) => (
                                <article
                                    className="catalogo-item"
                                    key={categoria.id}
                                >
                                    <div>
                                        <strong>{categoria.nome}</strong>
                                        <span>
                                            {categoria.ativa
                                                ? "Ativa"
                                                : "Inativa"}
                                        </span>
                                    </div>
                                    <div className="catalogo-acoes">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                editarCategoria(categoria)
                                            }
                                        >
                                            Editar
                                        </button>
                                        <button
                                            type="button"
                                            className="botao-perigo"
                                            onClick={() =>
                                                excluirCategoria(categoria)
                                            }
                                        >
                                            Excluir
                                        </button>
                                    </div>
                                </article>
                            ))
                        )}
                    </div>
                </>
            ) : (
                <>
                    <form
                        className="catalogo-form"
                        onSubmit={salvarProduto}
                    >
                        <h2>
                            {modoEdicao
                                ? "Editar produto"
                                : "Novo produto"}
                        </h2>
                        <label>
                            Nome
                            <input
                                value={produtoForm.nome}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        nome: evento.target.value,
                                    }))
                                }
                                required
                            />
                        </label>
                        <label>
                            Descrição
                            <textarea
                                value={produtoForm.descricao}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        descricao: evento.target.value,
                                    }))
                                }
                            />
                        </label>
                        <label>
                            Preço
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={produtoForm.preco}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        preco: evento.target.value,
                                    }))
                                }
                                required
                            />
                        </label>
                        <label>
                            Imagem do produto
                            <input
                                ref={inputImagemRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={selecionarImagem}
                            />
                            <span>JPG, PNG ou WEBP; até 5 MB.</span>
                        </label>
                        {(previewImagem || produtoForm.imagem) && (
                            <img
                                className="catalogo-imagem-preview"
                                src={
                                    previewImagem ||
                                    obterUrlImagem(produtoForm.imagem)
                                }
                                alt="Pré-visualização do produto"
                            />
                        )}
                        <label>
                            Categoria
                            <select
                                value={produtoForm.categoriaId}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        categoriaId: evento.target.value,
                                    }))
                                }
                                required
                            >
                                <option value="">
                                    Selecione
                                </option>
                                {categorias.map((categoria) => (
                                    <option
                                        key={categoria.id}
                                        value={categoria.id}
                                    >
                                        {categoria.nome}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="catalogo-check">
                            <input
                                type="checkbox"
                                checked={produtoForm.disponivel}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        disponivel:
                                            evento.target.checked,
                                    }))
                                }
                            />
                            Disponível
                        </label>
                        <label className="catalogo-check">
                            <input
                                type="checkbox"
                                checked={produtoForm.ativo}
                                onChange={(evento) =>
                                    setProdutoForm((atual) => ({
                                        ...atual,
                                        ativo: evento.target.checked,
                                    }))
                                }
                            />
                            Produto ativo
                        </label>
                        <div className="catalogo-botoes">
                            <button type="submit">
                                {modoEdicao ? "Salvar" : "Cadastrar"}
                            </button>
                            {modoEdicao && (
                                <button
                                    type="button"
                                    className="botao-secundario"
                                    onClick={cancelarEdicao}
                                >
                                    Cancelar
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="catalogo-lista">
                        {produtos.length === 0 ? (
                            <p>Nenhum produto cadastrado.</p>
                        ) : (
                            produtos.map((produto) => (
                                <article
                                    className="catalogo-item catalogo-produto"
                                    key={produto.id}
                                >
                                    {produto.imagem && (
                                        <img
                                            src={obterUrlImagem(produto.imagem)}
                                            alt={produto.nome}
                                        />
                                    )}
                                    <div>
                                        <strong>{produto.nome}</strong>
                                        <span>
                                            {produto.categoria?.nome ||
                                                "Sem categoria"}
                                        </span>
                                        <b>
                                            {formatarMoeda(
                                                Number(produto.preco)
                                            )}
                                        </b>
                                        <span>
                                            {produto.ativo &&
                                            produto.disponivel
                                                ? "Disponível"
                                                : "Indisponível"}
                                        </span>
                                    </div>
                                    <div className="catalogo-acoes">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                editarProduto(produto)
                                            }
                                        >
                                            Editar
                                        </button>
                                        <button
                                            type="button"
                                            className="botao-perigo"
                                            onClick={() =>
                                                excluirProduto(produto)
                                            }
                                        >
                                            Excluir
                                        </button>
                                    </div>
                                </article>
                            ))
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
