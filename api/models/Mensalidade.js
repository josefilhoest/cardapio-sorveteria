import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Mensalidade = sequelize.define(
    "Mensalidade",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },
        estabelecimentoId: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        referencia: {
            type: DataTypes.STRING(7),
            allowNull: false,
        },
        valor: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
        },
        vencimento: {
            type: DataTypes.DATEONLY,
            allowNull: false,
        },
        status: {
            type: DataTypes.ENUM(
                "PENDENTE",
                "PAGA",
                "VENCIDA",
                "CANCELADA"
            ),
            allowNull: false,
            defaultValue: "PENDENTE",
        },
        pagoEm: {
            type: DataTypes.DATEONLY,
            allowNull: true,
        },
        observacao: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        tableName: "mensalidades",
        timestamps: true,
        indexes: [
            {
                name: "uq_mensalidades_estabelecimento_referencia",
                unique: true,
                fields: ["estabelecimentoId", "referencia"],
            },
        ],
    }
);

export default Mensalidade;
