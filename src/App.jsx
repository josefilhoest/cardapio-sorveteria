import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { formatarMoeda } from "./utils/moeda";
import "./App.css";
import { useCarrinho } from "./hooks/useCarrinho";
import {
  categorias as categoriasEstaticas,
  produtos as produtosEstaticos,
} from "./data/produtos";
import { ProdutoCard } from "./components/ProdutoCard";
import { configuracao } from "./data/configuracao";
import { apiUrl } from "./utils/api";

function obterImagemDoProduto(imagem) {
  if (!imagem) {
    return `${import.meta.env.BASE_URL}favicon.svg`;
  }

  return /^https?:\/\//i.test(imagem) ? imagem : apiUrl(imagem);
}

function App() {
  const {
    estabelecimentoId: estabelecimentoIdDaUrl,
    mesaId,
  } = useParams();
  const [categoriaAtiva, setCategoriaAtiva] = useState("todos");
  const [estabelecimento, setEstabelecimento] = useState(null);
  const [mesa, setMesa] = useState(null);
  const [comanda, setComanda] = useState(null);
  const [categorias, setCategorias] =
    useState(categoriasEstaticas);
  const [produtos, setProdutos] =
    useState(produtosEstaticos);
  const [carregandoCardapio, setCarregandoCardapio] =
    useState(Boolean(estabelecimentoIdDaUrl || mesaId));
  const {
    itens: carrinho,
    adicionarItem: adicionarAoCarrinho,
    removerItem: removerDoCarrinho,
    diminuirQuantidade,
    setItens: limparCarrinho,
  } = useCarrinho();
  const [nomeCliente, setNomeCliente] = useState("");
  const [endereco, setEndereco] = useState("");
  const [formaPagamento, setFormaPagamento] = useState("");
  const [bairroSelecionado, setBairroSelecionado] = useState("");
  const [erroPedido, setErroPedido] = useState("");
  const [sucessoPedido, setSucessoPedido] = useState("");
  const [trocoPara, setTrocoPara] = useState("");

  useEffect(() => {
    if (!estabelecimentoIdDaUrl && !mesaId) {
      return;
    }

    let ativo = true;

    async function carregarCardapio() {
      try {
        let estabelecimentoDados;
        let estabelecimentoId;

        if (mesaId) {
          const mesaResposta = await fetch(
            apiUrl(`/api/mesas/publico/${mesaId}/abrir`),
            { method: "POST" }
          );
          const mesaDados = await mesaResposta.json();

          if (!mesaResposta.ok) {
            throw new Error(
              mesaDados.mensagem ||
              "Mesa indisponível."
            );
          }

          estabelecimentoDados = mesaDados.estabelecimento;
          estabelecimentoId = mesaDados.estabelecimento.id;

          if (ativo) {
            setMesa(mesaDados.mesa);
            setComanda(mesaDados.comanda);
          }
        } else {
          const estabelecimentoResposta = await fetch(
            apiUrl(
              `/api/estabelecimentos/publico/${estabelecimentoIdDaUrl}`
            )
          );
          estabelecimentoDados =
            await estabelecimentoResposta.json();

          if (!estabelecimentoResposta.ok) {
            throw new Error(
              estabelecimentoDados.mensagem ||
              "Cardápio indisponível."
            );
          }

          estabelecimentoId =
            Number(estabelecimentoIdDaUrl);
        }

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
          setEstabelecimento(estabelecimentoDados);
          setCategorias([
            { id: "todos", nome: "Todos" },
            ...categoriasDados
              .filter((categoria) => categoria.ativa)
              .map((categoria) => ({
                id: categoria.slug,
                nome: categoria.nome,
              })),
          ]);
          setProdutos(
            produtosDados
              .filter(
                (produto) =>
                  produto.ativo &&
                  produto.disponivel
              )
              .map((produto) => ({
                ...produto,
                id: String(produto.id),
                produtoId: produto.id,
                categoria:
                  produto.categoria?.slug ||
                  String(produto.categoriaId),
                preco: Number(produto.preco),
                imagem: obterImagemDoProduto(produto.imagem),
              }))
          );
          document.title =
            `${estabelecimentoDados.nomeFantasia ||
              estabelecimentoDados.nome} - Cardápio`;
        }
      } catch (error) {
        if (ativo) {
          setErroPedido(error.message);
          setProdutos([]);
          setCategorias([{ id: "todos", nome: "Todos" }]);
        }
      } finally {
        if (ativo) {
          setCarregandoCardapio(false);
        }
      }
    }

    carregarCardapio();

    return () => {
      ativo = false;
      document.title = "cardapio-sorveteria";
    };
  }, [estabelecimentoIdDaUrl, mesaId]);

  const produtosVisiveis = produtos.filter((produto) =>
    categoriaAtiva === "todos"
      ? true
      : produto.categoria === categoriaAtiva
  );



  const totalItens = carrinho.reduce(
    (total, item) => total + item.quantidade,
    0
  );

  const totalPedido = carrinho.reduce(
    (total, item) => total + item.preco * item.quantidade,
    0
  );

  const temProdutoPorPeso = carrinho.some(
    (item) => item.precoPorPeso
  );

  const bairro = configuracao.bairros.find(
    (item) => item.id === bairroSelecionado
  );

  const taxaEntrega = bairro ? bairro.taxa : 0;

  const totalComEntrega = totalPedido + taxaEntrega;

  const valorPago = Number(trocoPara) || 0;

  const valorTroco =
    formaPagamento === "dinheiro" &&
      !temProdutoPorPeso &&
      valorPago >= totalComEntrega
      ? valorPago - totalComEntrega
      : 0;

  // Função para validar os dados do pedido
  const validarPedido = () => {
    if (carrinho.length === 0) {
      return "Adicione pelo menos um produto.";
    }

    if (!nomeCliente.trim() || nomeCliente.trim().length > 120) {
      return "Informe seu nome (até 120 caracteres).";
    }

    if (!mesaId && !endereco.trim()) {
      return "Informe seu endereço.";
    }

    if (!mesaId && !bairroSelecionado) {
      return "Selecione o bairro.";
    }

    if (!formaPagamento) {
      return "Selecione a forma de pagamento.";
    }
    if (
      formaPagamento === "dinheiro" &&
      trocoPara &&
      !temProdutoPorPeso &&
      Number(trocoPara) < totalComEntrega
    ) {
      return "O valor informado para pagamento é menor que o total do pedido.";
    }

    return "";
  };

  const icones = {
    pedido: String.fromCodePoint(0x1F9FE),
    cliente: String.fromCodePoint(0x1F464),
    endereco: String.fromCodePoint(0x1F4CD),
    bairro: String.fromCodePoint(0x1F3D8),
    pagamento: String.fromCodePoint(0x1F4B0),
    dinheiro: String.fromCodePoint(0x1F4B5),
    itens: String.fromCodePoint(0x1F6CD),
    entrega: String.fromCodePoint(0x1F69A),
    peso: String.fromCodePoint(0x2696),
  };


  const montarMensagemPedido = () => {
    const linhasItens = carrinho.map((item) => {
      const complementos =
        item.complementos?.length > 0
          ? `\nComplementos: ${item.complementos
            .map((complemento) => complemento.nome)
            .join(", ")}`
          : "";

      const valor = item.precoPorPeso
        ? "\nValor: após a pesagem"
        : `\nSubtotal: ${formatarMoeda(
          item.preco * item.quantidade
        )}`;

      return `• ${item.nome}
Quantidade: ${item.quantidade}${complementos}${valor}`;
    });

    const mensagem = `
${icones.pedido} *NOVO PEDIDO*

${icones.cliente} *Cliente:* ${nomeCliente}
${icones.endereco} *Endereço:* ${endereco}
${icones.bairro} *Bairro:* ${bairro?.nome || ""}
${icones.pagamento} *Pagamento:* ${formaPagamento}

${formaPagamento === "dinheiro" && trocoPara
        ? temProdutoPorPeso
          ? `${icones.dinheiro} *Troco para:* ${formatarMoeda(Number(trocoPara))}
${icones.peso} Troco será calculado após a pesagem.`
          : `${icones.dinheiro} *Pago com:* ${formatarMoeda(Number(trocoPara))}
${icones.dinheiro} *Troco:* ${formatarMoeda(valorTroco)}`
        : ""
      }

${icones.itens} *ITENS DO PEDIDO*

${linhasItens.join("\n\n")}

${icones.entrega} *Taxa de entrega:* ${formatarMoeda(taxaEntrega)}

${temProdutoPorPeso
        ? `${icones.pagamento} *Total parcial:* ${formatarMoeda(totalComEntrega)}
${icones.peso} + valor do Açaí após a pesagem`
        : `${icones.pagamento} *Total:* ${formatarMoeda(totalComEntrega)}`
      }
`.trim();

    return mensagem;
  };

  const finalizarPedido = async () => {
    const erro = validarPedido();

    if (erro) {
      setErroPedido(erro);
      return;
    }

    setErroPedido("");
    setSucessoPedido("");

    const mensagem = montarMensagemPedido();

    try {
      const estabelecimentoId =
        Number(
          estabelecimentoIdDaUrl ||
          mesa?.estabelecimentoId ||
          import.meta.env.VITE_ESTABELECIMENTO_ID
        );

      if (!estabelecimentoId) {
        throw new Error(
          "VITE_ESTABELECIMENTO_ID não configurado."
        );
      }

      const resposta = await fetch(
        apiUrl("/api/pedidos"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            estabelecimentoId,
            nomeCliente: nomeCliente.trim(),
            enderecoEntrega: mesa ? null : endereco,
            bairroId: mesa ? null : bairroSelecionado,
            bairro: mesa
              ? `Mesa ${mesa.numero}`
              : bairro?.nome,
            mesaId: mesa?.id,
            comandaId: comanda?.id,
            formaPagamento:
              formaPagamento === "pix"
                ? "PIX"
                : formaPagamento === "dinheiro"
                  ? "DINHEIRO"
                  : "CARTAO",
            trocoPara: trocoPara || null,
            itens: carrinho.map((item) => ({
              produtoId: item.produtoId || item.id,
              nomeProduto: item.nome,
              quantidade: item.quantidade,
              tipoPreco: item.precoPorPeso
                ? "PESO"
                : "FIXO",
              complementos: item.complementos || [],
            })),
          }),
        }
      );

      const dados = await resposta.json();

      if (!resposta.ok) {
        setErroPedido(
          dados.mensagem ||
          "Não foi possível registrar o pedido."
        );
        return;
      }

      limparCarrinho([]);

      if (mesa) {
        setSucessoPedido(
          `Pedido #${dados.pedido.numeroPedido} em nome de ${nomeCliente.trim()} enviado para a cozinha.`
        );
        return;
      }
    } catch (error) {
      setErroPedido(
        error.message ===
          "VITE_ESTABELECIMENTO_ID não configurado."
          ? error.message
          : "Não foi possível conectar ao servidor."
      );
      return;
    }

    const urlWhatsApp = new URL(
      "https://api.whatsapp.com/send"
    );

    urlWhatsApp.searchParams.set(
      "phone",
      estabelecimento?.whatsapp || configuracao.whatsapp
    );

    urlWhatsApp.searchParams.set(
      "text",
      mensagem
    );

    window.open(urlWhatsApp.toString(), "_blank");
  };


  return (
    carregandoCardapio ? (
      <main className="App">
        <p>Carregando cardápio...</p>
      </main>
    ) : (
    <main className="App">
      <header className="cabecalho">
        <div className="cabecalho-overlay"></div>

        <span className="decoracao-sorvete sorvete-1">🍦</span>
        <span className="decoracao-sorvete sorvete-2">🍨</span>
        <span className="decoracao-sorvete sorvete-3">🍧</span>
        <span className="decoracao-sorvete sorvete-4">🧁</span>

        <div className="conteudo-cabecalho">

          <div className="selo-header">
            CARDÁPIO DIGITAL
          </div>

          <img
            className="logo-sorveteria"
            src={`${import.meta.env.BASE_URL}logo-doce-mel.png`}
            alt="Sorveteria Doce Mel"
          />

          <p className="subtitulo-header">
            {mesaId
              ? "Escolha seus favoritos e envie o pedido pelo cardápio"
              : "Escolha seus favoritos e faça seu pedido pelo WhatsApp"}
          </p>

          <div className="destaques-header">
            <span>🍦 Sorvetes</span>
            <span>🍧 Açaí</span>
            <span>🍔 Hambúrgueres</span>
            <span>🥟 Pastéis</span>
          </div>

          <button
            type="button"
            className="botao-pedir-agora"
            onClick={() =>
              document
                .querySelector(".produtos")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            Ver cardápio
          </button>

          <p className="assinatura-header">
            JF DEV • Cardápio Digital
          </p>

        </div>
      </header>

      <section className="categorias">
        {categorias.map((categoria) => (
          <button
            key={categoria.id}
            type="button"
            onClick={() => setCategoriaAtiva(categoria.id)}
          >
            {categoria.nome}
          </button>
        ))}
      </section>

      <section className="secao-produtos">
        <div className="titulo-secao">
          <span>Nosso cardápio</span>

          <h2>Escolha seus favoritos</h2>

          <p>
            Sorvetes, açaí, lanches e muito mais.
          </p>
        </div>

        <section className="produtos">
          {produtosVisiveis.map((produto) => (
            <ProdutoCard
              key={produto.id}
              produto={produto}
              onAdicionar={adicionarAoCarrinho}
            />
          ))}
        </section>
      </section>

      <p>Itens no pedido: {totalItens}</p>

      <section className="carrinho">
        <h2>seu pedido</h2>

        {carrinho.length === 0 ? (
          <p>Seu carrinho está vazio</p>
        ) : (
          <>
            {carrinho.map((item) => (
              <div key={item.chave || item.id} className="item-carrinho">
                <strong>{item.nome}</strong>

                {item.complementos?.length > 0 && (
                  <p>
                    Complementos:{" "}
                    {item.complementos
                      .map((complemento) => complemento.nome)
                      .join(", ")}
                  </p>
                )}

                <p>Quantidade: {item.quantidade}</p>

                <div className="acoes-carrinho">
                  <button onClick={() => diminuirQuantidade(item.chave || item.id)}>
                    -
                  </button>

                  <button onClick={() => adicionarAoCarrinho(item)}>
                    +
                  </button>

                  <button onClick={() => removerDoCarrinho(item.chave || item.id)}>
                    Remover
                  </button>

                  {item.precoPorPeso ? (
                    <p>Valor: após a pesagem</p>
                  ) : (
                    <p>
                      Subtotal: {formatarMoeda(item.preco * item.quantidade)}
                    </p>
                  )}
                </div>
              </div>
            ))}

            <p>
              Taxa de entrega: {formatarMoeda(taxaEntrega)}
            </p>

            <h3 className="total-carrinho">
              {temProdutoPorPeso ? "Total parcial: " : "Total: "}
              {formatarMoeda(totalComEntrega)}
            </h3>

            {temProdutoPorPeso && (
              <p>
                + valor do Açaí após a pesagem
              </p>
            )}

          </>
        )}
      </section>
      <section className="dados-cliente">
        <h2>Dados do cliente</h2>

        <label>
          Nome do cliente:
          <input
            type="text"
            value={nomeCliente}
            onChange={(evento) => setNomeCliente(evento.target.value)}
            placeholder="Digite seu nome"
            autoComplete="name"
            maxLength={120}
            required
          />
        </label>
        {mesaId && (
          <p>O nome ficará associado a este pedido. Você pode usar o mesmo nome nos próximos pedidos.</p>
        )}

        {!mesaId && (
          <>
            <label>
              Endereço:
              <input
                type="text"
                value={endereco}
                onChange={(evento) => setEndereco(evento.target.value)}
                placeholder="Rua, número e bairro"
              />
            </label>
          </>
        )}

        <label>
          Forma de pagamento:

          <select
            value={formaPagamento}
            onChange={(evento) => setFormaPagamento(evento.target.value)}
          >
            <option value="">Selecione</option>
            <option value="pix">Pix</option>
            <option value="dinheiro">Dinheiro</option>
            <option value="cartao">Cartão</option>
          </select>
        </label>

        {formaPagamento === "dinheiro" && (
          <label>
            Troco para quanto?
            <input
              type="number"
              min="0"
              step="0.01"
              value={trocoPara}
              onChange={(evento) => setTrocoPara(evento.target.value)}
              placeholder="Ex.: 50,00"
            />
          </label>
        )}

        {formaPagamento === "dinheiro" &&
          trocoPara &&
          !temProdutoPorPeso && (
            <p>
              Troco: {formatarMoeda(valorTroco)}
            </p>
          )}

        {!mesaId && (
          <label>
            Bairro:
            <select
              value={bairroSelecionado}
              onChange={(evento) =>
                setBairroSelecionado(evento.target.value)
              }
            >
              <option value="">Selecione o bairro</option>

              {configuracao.bairros.map((bairro) => (
                <option key={bairro.id} value={bairro.id}>
                  {bairro.nome} - {formatarMoeda(bairro.taxa)}
                </option>
              ))}
            </select>
          </label>
        )}
        {erroPedido && (
          <p className="erro-pedido">
            {erroPedido}
          </p>
        )}
        {sucessoPedido && (
          <p className="sucesso-pedido" role="status">
            {sucessoPedido} O atendimento também verá o nome para identificar
            quem fez cada pedido.
          </p>
        )}

        <button
          type="button"
          onClick={finalizarPedido}
        >
          Finalizar pedido
        </button>
      </section>

      <footer className="rodape">
        <div className="rodape-conteudo">

          <div className="rodape-bloco">
            <h3>
              {estabelecimento?.nomeFantasia ||
                estabelecimento?.nome ||
                configuracao.nome}
            </h3>

            <p>
              Sabores especiais para adoçar seus momentos.
            </p>
          </div>

          <div className="rodape-bloco">
            <strong>Atendimento</strong>

            <p>
              Aberto das 17:00 às 21:30
            </p>

            <p>
              De terça a domingo
            </p>

            <p>
              {mesaId
                ? "Pedidos encaminhados para atendimento e cozinha"
                : "Pedidos pelo WhatsApp"}
            </p>
          </div>

          <div className="rodape-bloco rodape-localizacao">
            <strong>Localização</strong>

            <div className="mapa-footer">
              <iframe
                src="https://www.google.com/maps/embed?pb=!3m2!1spt-BR!2sbr!4v1790217181716!5m2!1spt-BR!2sbr!6m8!1m7!1sTVMAHblXNrjsS4gEfjESzA!2m2!1d-4.357603968707172!2d-38.02754223780553!3f170.79506313514779!4f3.0707534095551097!5f0.4000000000000002"
                width="600"
                height="450"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                title={`Localização da ${
                  estabelecimento?.nomeFantasia ||
                  estabelecimento?.nome ||
                  configuracao.nome
                }`}
              />
            </div>
          </div>

        </div>

        <div className="rodape-final">
          <span>
            © 2026{" "}
            {estabelecimento?.nomeFantasia ||
              estabelecimento?.nome ||
              configuracao.nome}
          </span>
          <span>Desenvolvido por JF DEV</span>
        </div>
      </footer>

    </main>
    )
  );
}

export default App;