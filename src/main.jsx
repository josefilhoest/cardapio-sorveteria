import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import "./index.css";
import App from "./App.jsx";
import LoginPainel from "./pages/LoginPainel.jsx";
import DashboardPainel from "./pages/DashboardPainel.jsx";
import RotaProtegida from "./components/RotaProtegida.jsx";
import DashboardSuperAdmin from "./pages/DashboardSuperAdmin.jsx";
import DashboardOperacional from "./pages/DashboardOperacional.jsx";


createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/loja/:estabelecimentoId" element={<App />} />
        <Route path="/mesa/:mesaId" element={<App />} />
        <Route path="/painel" element={<LoginPainel />} />


        {/* PAINEL GERAL - SUPER ADMIN */}
        <Route
          path="/painel/admin"
          element={
            <RotaProtegida perfisPermitidos={["SUPER_ADMIN"]}>
              <DashboardSuperAdmin />
            </RotaProtegida>
          }
        />

        {/* PAINEL DO ESTABELECIMENTO */}
        <Route
          path="/painel/dashboard"
          element={
            <RotaProtegida perfisPermitidos={["ADMIN_LOJA"]}>
              <DashboardPainel />
            </RotaProtegida>
          }
        />
        <Route
          path="/painel/operacional"
          element={
            <RotaProtegida
              perfisPermitidos={["ATENDENTE", "COZINHA", "ENTREGADOR"]}
            >
              <DashboardOperacional />
            </RotaProtegida>
          }
        />


      </Routes>
    </BrowserRouter>
  </StrictMode>
);