let apiBaseUrl = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

if (!apiBaseUrl) {
    if (import.meta.env.PROD) {
        throw new Error(
            "VITE_API_URL não configurada para o ambiente de produção."
        );
    }

    apiBaseUrl = "http://localhost:3001";
}

export function apiUrl(caminho) {
    return `${apiBaseUrl}${caminho}`;
}
