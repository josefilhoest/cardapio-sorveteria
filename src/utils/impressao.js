import { formatarMoeda } from "./moeda";

function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (caractere) => {
        const entidades = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };
        return entidades[caractere];
    });
}

function abrirDocumento(titulo, conteudo) {
    const janela = window.open("", "_blank");

    if (!janela) {
        throw new Error(
            "Permita janelas pop-up para abrir a impressão."
        );
    }

    janela.opener = null;
    janela.document.open();
    janela.document.write(`<!doctype html>
        <html lang="pt-BR">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>${escaparHtml(titulo)}</title>
                <style>
                    @page { size: auto; margin: 8mm; }
                    body {
                        box-sizing: border-box;
                        max-width: 76mm;
                        margin: 0 auto;
                        color: #111;
                        font: 12px Arial, sans-serif;
                    }
                    h1, h2, p { margin: 0 0 8px; }
                    h1 { font-size: 17px; text-align: center; }
                    h2 { font-size: 14px; }
                    .centralizado { text-align: center; }
                    .separador { border-top: 1px dashed #555; margin: 10px 0; }
                    .linha {
                        display: flex;
                        justify-content: space-between;
                        gap: 8px;
                        margin: 5px 0;
                    }
                    .item { margin: 8px 0; }
                    .observacao { margin: 3px 0 0 18px; font-size: 11px; }
                    .total { font-size: 15px; font-weight: bold; }
                    @media print {
                        body { width: 76mm; }
                    }
                </style>
            </head>
            <body>${conteudo}</body>
        </html>`);
    janela.document.close();
    janela.focus();
    janela.onafterprint = () => janela.close();
    janela.print();
}

function dataLocal(data) {
    return new Date(data || Date.now()).toLocaleString("pt-BR", {
        timeZone: "America/Fortaleza",
        dateStyle: "short",
        timeStyle: "short",
    });
}

export function imprimirTicketCozinha(pedido, nomeEstabelecimento) {
    const mesaNumero =
        pedido.comanda?.mesa?.numero || pedido.mesa?.numero;
    const itens = (pedido.itens || [])
        .map((item) => `
            <div class="item">
                <div><strong>${escaparHtml(item.quantidade)}x</strong> ${escaparHtml(item.produto?.nome || "Produto")}</div>
                ${item.observacao
                    ? `<p class="observacao">${escaparHtml(item.observacao)}</p>`
                    : ""}
            </div>
        `)
        .join("");

    abrirDocumento(
        `Pedido ${pedido.numeroPedido} - Cozinha`,
        `<h1>${escaparHtml(nomeEstabelecimento)}</h1>
         <p class="centralizado">TICKET DE PREPARO</p>
         <div class="separador"></div>
         <h2>Pedido #${escaparHtml(pedido.numeroPedido)}</h2>
         <p><strong>Cliente:</strong> ${escaparHtml(pedido.nomeCliente || "Não informado")}</p>
         <p><strong>Mesa:</strong> ${escaparHtml(mesaNumero || "—")}</p>
         <p><strong>Comanda:</strong> ${escaparHtml(pedido.comanda?.id || "—")}</p>
         <p><strong>Recebido:</strong> ${escaparHtml(dataLocal(pedido.createdAt))}</p>
         <div class="separador"></div>
         ${itens}
         <div class="separador"></div>
         <p class="centralizado">Preparar e avisar o atendimento ao concluir.</p>`
    );
}

export function imprimirComprovanteCliente(comprovante) {
    const itens = comprovante.pedidos
        .map((pedido) => `
            <div class="item">
                <h2>Pedido #${escaparHtml(pedido.numeroPedido)}</h2>
                <p><strong>Cliente:</strong> ${escaparHtml(pedido.nomeCliente || "Não informado")}</p>
                ${(pedido.itens || [])
                    .map((item) => {
                        const quantidade = Number(item.quantidade || 1);
                        const totalItem =
                            item.valorFinal ??
                            Number(item.valorUnitario || 0) * quantidade;
                        return `
                            <div class="linha">
                                <span>${escaparHtml(quantidade)}x ${escaparHtml(item.produto?.nome || "Produto")}</span>
                                <span>${formatarMoeda(Number(totalItem || 0))}</span>
                            </div>
                            ${item.observacao
                                ? `<p class="observacao">${escaparHtml(item.observacao)}</p>`
                                : ""}
                        `;
                    })
                    .join("")}
            </div>
        `)
        .join("");

    abrirDocumento(
        "Comprovante de pagamento",
        `<h1>${escaparHtml(comprovante.estabelecimento)}</h1>
         <p class="centralizado">COMPROVANTE NÃO FISCAL</p>
         <div class="separador"></div>
         <p><strong>Mesa:</strong> ${escaparHtml(comprovante.mesaNumero)}</p>
         <p><strong>Data:</strong> ${escaparHtml(dataLocal(comprovante.pagoEm))}</p>
         <div class="separador"></div>
         ${itens}
         <div class="separador"></div>
         <div class="linha total"><span>Total pago</span><span>${formatarMoeda(comprovante.total)}</span></div>
         <p><strong>Pagamento:</strong> ${escaparHtml(comprovante.formaPagamento)}</p>
         ${comprovante.formaPagamento === "DINHEIRO"
            ? `<p><strong>Valor recebido:</strong> ${formatarMoeda(comprovante.valorRecebido)}</p>
               <p><strong>Troco:</strong> ${formatarMoeda(comprovante.troco)}</p>`
            : ""}
         <div class="separador"></div>
         <p class="centralizado">Obrigado pela preferência!</p>`
    );
}
