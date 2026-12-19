import express from "express";
import cors from "cors";
import "dotenv/config";
import { fileURLToPath } from "node:url";


import sequelize from "./config/database.js";
import "./models/index.js";
import categoriaRoutes from "./routes/categoriaRoutes.js";
import produtoRoutes from "./routes/produtoRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import pedidoRoutes from "./routes/pedidoRoutes.js";
import usuarioRoutes from "./routes/usuarioRoutes.js";
import estabelecimentoRoutes from "./routes/estabelecimentoRoutes.js";
import mensalidadeRoutes from "./routes/mensalidadeRoutes.js";
import relatorioRoutes from "./routes/relatorioRoutes.js";
import mesaRoutes from "./routes/mesaRoutes.js";

const app = express();
const diretorioUploads = fileURLToPath(
    new URL("./uploads/", import.meta.url)
);

const origensPermitidas = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origem) => origem.trim())
    .filter(Boolean);

const producao = process.env.NODE_ENV === "production";

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) {
                return callback(null, true);
            }

            if (!producao && origensPermitidas.length === 0) {
                return callback(null, true);
            }

            if (origensPermitidas.includes(origin)) {
                return callback(null, true);
            }

            return callback(new Error("Origem não permitida pelo CORS."));
        },
    })
);
app.use(
    "/uploads",
    express.static(diretorioUploads, {
        dotfiles: "deny",
        index: false,
    })
);
app.use(express.json());
app.use("/api/categorias", categoriaRoutes);
app.use("/api/produtos", produtoRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/pedidos", pedidoRoutes);
app.use("/api/usuarios", usuarioRoutes);
app.use("/api/estabelecimentos", estabelecimentoRoutes);
app.use("/api/mensalidades", mensalidadeRoutes);
app.use("/api/relatorios", relatorioRoutes);
app.use("/api/mesas", mesaRoutes);

const variaveisObrigatorias = [
    "DB_HOST",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD",
    "JWT_SECRET",
];

const variaveisAusentes = variaveisObrigatorias.filter(
    (nome) => !process.env[nome]
);

if (variaveisAusentes.length > 0) {
    throw new Error(
        `Configuração ausente: ${variaveisAusentes.join(", ")}`
    );
}

if (producao && origensPermitidas.length === 0) {
    throw new Error(
        "CORS_ORIGINS deve conter os domínios permitidos em produção."
    );
}

app.get("/", (req, res) => {
    res.json({
        mensagem: "API da Sorveteria funcionando!",
    });
});

const PORT = process.env.PORT || 3001;

try {
    await sequelize.authenticate();
    console.log("Conexão com o MySQL realizada com sucesso!");

    await sequelize.sync();

    console.log("Tabelas sincronizadas com sucesso!");
} catch (error) {
    console.error("Erro ao conectar ou sincronizar o MySQL:", error.message);
    process.exitCode = 1;
    throw error;
}

app.listen(PORT, () => {
    console.log(`API rodando em http://localhost:${PORT}`);
});