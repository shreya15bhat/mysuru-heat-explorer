import React from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import Footer from "./components/Footer";
import Header from "./components/Header";
import { DataProvider, useProjectData } from "./context/DataContext";
import { ThemeProvider } from "./context/ThemeContext";
import CompareLayersPage from "./pages/CompareLayersPage";
import CompareLocationsPage from "./pages/CompareLocationsPage";
import HomePage from "./pages/HomePage";
import HotspotAnalysisPage from "./pages/HotspotAnalysisPage";
import LayerDetailPage from "./pages/LayerDetailPage";
import MapExplorerPage from "./pages/MapExplorerPage";
import ModelPerformancePage from "./pages/ModelPerformancePage";

function AppShell() {
  const { error, retry } = useProjectData();
  const { pathname } = useLocation();
  const isFullViewport = pathname === "/map" || pathname === "/";

  return (
    <div className={isFullViewport ? "h-dvh flex flex-col overflow-hidden" : "min-h-screen flex flex-col overflow-x-hidden"}>
      <Header />

      {error && (
        <div className="bg-amber-950/85 border-b border-amber-500/40 text-amber-100 px-4 py-2.5 text-xs">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>Data service temporarily unavailable ({error}).</span>
            <button
              type="button"
              onClick={retry}
              className="px-2.5 py-1 rounded bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] font-semibold"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <main className={isFullViewport ? "flex-1 min-h-0" : "flex-1"}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/map" element={<MapExplorerPage />} />
          <Route path="/map/layer/:layerId" element={<LayerDetailPage />} />
          <Route path="/map/compare-layers" element={<CompareLayersPage />} />
          <Route path="/map/compare-locations" element={<CompareLocationsPage />} />
          <Route path="/map/hotspots" element={<HotspotAnalysisPage />} />
          <Route path="/model" element={<ModelPerformancePage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>

      {!isFullViewport && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <DataProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </DataProvider>
    </ThemeProvider>
  );
}
