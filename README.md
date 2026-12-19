# Cardapio Sorveteria

Aplicacao React/Vite com API Express e banco MySQL.

## Desenvolvimento

1. Copie `.env.example` para `.env` e configure `VITE_API_URL` e `VITE_ESTABELECIMENTO_ID`.
2. Copie `api/.env.example` para `api/.env` e configure banco, JWT e CORS.
3. Na raiz: `npm install && npm run dev`.
4. Na pasta `api`: `npm install && npm run dev`.

## Producao

- Defina `NODE_ENV=production`.
- Defina `CORS_ORIGINS` com os dominios HTTPS separados por virgula.
- Defina `VITE_API_URL` antes do build do frontend.
- Defina `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` e `JWT_SECRET`.
- Gere o super administrador somente pela instalacao: `npm run criar-super-admin`.
- Imagens de produtos aceitam JPG, PNG ou WEBP ate 5 MB e ficam em `api/uploads/produtos`; mantenha esse diretorio em armazenamento persistente no servidor.

## Pedidos por mesa

- O cliente envia o pedido pelo QR e recebe uma confirmacao na tela; pedidos de mesa nao abrem o WhatsApp.
- O cliente informa seu nome antes de enviar cada pedido. O nome fica associado ao pedido e aparece na fila operacional e nos tickets; o campo permanece preenchido enquanto o cardapio estiver aberto, facilitando pedidos seguintes no mesmo nome.
- Pedidos novos do QR aparecem diretamente na cozinha. A cozinha inicia o preparo e aciona "Pedido pronto"; o atendente recebe um aviso persistente no painel e leva o pedido a mesa.
- A comanda mantem a mesa agrupada, mas o atendente pode receber cada pedido pronto separadamente ou quitar todo o saldo da comanda. A mesa e liberada quando todas as comandas abertas da mesa estiverem fechadas.
- Cada recebimento gera um comprovante imprimivel; a cozinha pode imprimir o ticket de preparo pela fila. A impressao abre a janela do navegador para escolher a impressora.

## Validacao

- Frontend: `npm run lint && npm run build`.
- API: `node --check server.js` dentro da pasta `api`.
