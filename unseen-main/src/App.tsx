import { lazy } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/query-client";
import { adminGalleryDemoPath } from "@/lib/auth-redirect";
import AdminPreviewGate from "@/components/admin/AdminPreviewGate";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Navbar from "@/components/Navbar";
import PageMetadata from "@/components/PageMetadata";
import Index from "./pages/Index";
import Arena from "./pages/Arena";
import ArenaChoice from "./pages/ArenaChoice";
import MusicArena from "./pages/MusicArena";
import AdminMusicArenaDemo from "./pages/AdminMusicArenaDemo";
import Championship from "./pages/Championship";
import ChampionshipArena from "./pages/ChampionshipArena";
import Gallery from "./pages/Gallery";
import Regolamento from "./pages/Regolamento";
import Terms from "./pages/Terms";
import Submit from "./pages/Submit";
import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import Profile from "./pages/Profile";
import AdminDashboard from "./pages/AdminDashboard";
import NotFound from "./pages/NotFound";

const queryClient = createQueryClient();
const GalleryDemo = lazy(() => import('./pages/GalleryDemo'));

const App = () => (
  <div translate="no" className="notranslate">
    <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PageMetadata />
        <Navbar />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/arena" element={<ArenaChoice />} />
          <Route path="/arena/fotografica" element={<ChampionshipArena kind="photo" />} />
          <Route path="/arena/musicale" element={<ChampionshipArena kind="music" />} />
          <Route path="/arena/musicale/demo" element={<AdminMusicArenaDemo />} />
          <Route path="/campionato" element={<Championship />} />
          <Route path="/archivio/arena/fotografica" element={<Arena />} />
          <Route path="/archivio/arena/musicale" element={<MusicArena />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/regolamento" element={<Regolamento />} />
          <Route path="/how-it-works" element={<Navigate to="/regolamento" replace />} />
          <Route path="/termini" element={<Terms />} />
          <Route path="/privacy" element={<Navigate to="/termini#privacy" replace />} />
          <Route path="/submit" element={<Submit />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/profilo" element={<Profile />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path={adminGalleryDemoPath} element={<AdminPreviewGate path={adminGalleryDemoPath} fallbackPath="/gallery"><GalleryDemo /></AdminPreviewGate>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
    </QueryClientProvider>
  </div>
);

export default App;
