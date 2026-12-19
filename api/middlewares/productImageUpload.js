import multer from "multer";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const diretorioImagens = fileURLToPath(
    new URL("../uploads/produtos/", import.meta.url)
);

const extensoesPermitidas = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
};

const armazenamento = multer.diskStorage({
    destination(_req, _arquivo, callback) {
        mkdir(diretorioImagens, { recursive: true })
            .then(() => callback(null, diretorioImagens))
            .catch(callback);
    },
    filename(_req, arquivo, callback) {
        callback(
            null,
            `${randomUUID()}${extensoesPermitidas[arquivo.mimetype]}`
        );
    },
});

const upload = multer({
    storage: armazenamento,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
    },
    fileFilter(_req, arquivo, callback) {
        if (!extensoesPermitidas[arquivo.mimetype]) {
            callback(new Error("Envie uma imagem JPG, PNG ou WEBP."));
            return;
        }

        callback(null, true);
    },
});

export function receberImagemProduto(req, res, next) {
    upload.single("imagemArquivo")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            const tamanhoExcedido = error.code === "LIMIT_FILE_SIZE";
            return res.status(tamanhoExcedido ? 413 : 400).json({
                mensagem: tamanhoExcedido
                    ? "A imagem deve ter no máximo 5 MB."
                    : "Não foi possível receber a imagem.",
            });
        }

        if (error.message === "Envie uma imagem JPG, PNG ou WEBP.") {
            return res.status(400).json({ mensagem: error.message });
        }

        console.error("Erro ao receber imagem do produto:", error);
        return res.status(500).json({
            mensagem: "Não foi possível receber a imagem.",
        });
    });
}
