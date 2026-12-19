import "dotenv/config";
import bcrypt from "bcrypt";

import sequelize from "../config/database.js";
import Usuario from "../models/Usuario.js";
import "../models/index.js";

async function criarSuperAdmin() {
    try {
        const email = process.env.SUPER_ADMIN_EMAIL;
        const senha = process.env.SUPER_ADMIN_PASSWORD;
        const nome = process.env.SUPER_ADMIN_NAME || "Super Admin";

        if (!email || !senha) {
            throw new Error(
                "Defina SUPER_ADMIN_EMAIL e SUPER_ADMIN_PASSWORD no ambiente."
            );
        }

        await sequelize.authenticate();

        console.log("Conexão com o banco realizada com sucesso.");

        const usuarioExistente = await Usuario.findOne({
            where: { email },
        });

        if (usuarioExistente) {
            console.log("Já existe um usuário com este e-mail.");
            return;
        }

        const senhaHash = await bcrypt.hash(senha, 12);

        const usuario = await Usuario.create({
            nome,
            email,
            senhaHash,
            perfil: "SUPER_ADMIN",
            ativo: true,
            estabelecimentoId: null,
        });

        console.log("SUPER_ADMIN criado com sucesso!");
        console.log("ID:", usuario.id);
        console.log("Nome:", usuario.nome);
        console.log("Email:", usuario.email);
    } catch (error) {
        console.error(
            "Erro ao criar SUPER_ADMIN:",
            error
        );
    } finally {
        await sequelize.close();
    }
}

criarSuperAdmin();