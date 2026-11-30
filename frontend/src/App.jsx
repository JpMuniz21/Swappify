import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import RotaProtegida from './components/RotaProtegida/RotaProtegida';
import CarregandoPagina from './components/CarregandoPagina/CarregandoPagina';
// o login é a primeira tela: vem junto com o app
import Login from './pages/Login/Login';

// As outras páginas só são baixadas quando abertas pela primeira vez (code splitting).
// Antes, o site inteiro vinha num arquivo só (> 500 KB) logo na primeira visita.
// Cada página importa o próprio CSS; foi conferido que nenhuma depende do CSS de outra.
const Cadastro = lazy(() => import('./pages/Cadastro/Cadastro'));
const RecuperarSenha = lazy(() => import('./pages/RecuperarSenha/RecuperarSenha'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const PerfilPublico = lazy(() => import('./pages/PerfilPublico/PerfilPublico'));
const Chat = lazy(() => import('./pages/Chat/chat'));
const Feed = lazy(() => import('./pages/Feed/Feed'));
const Configuracoes = lazy(() => import('./pages/Configuracoes/Configuracoes'));
const Favoritos = lazy(() => import('./pages/Favoritos/Favoritos'));
const Match = lazy(() => import('./pages/Match/Match'));
const MinhasTrocas = lazy(() => import('./pages/MinhasTrocas'));
const Agendamentos = lazy(() => import('./pages/Agendamentos/Agendamentos'));
const NaoEncontrada = lazy(() => import('./pages/NaoEncontrada/NaoEncontrada'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<CarregandoPagina />}>
        <Routes>
          {/* Rotas públicas */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/recuperar-senha" element={<RecuperarSenha />} />

          {/* Rotas que exigem login: sem sessão válida, redireciona para /login */}
          <Route element={<RotaProtegida />}>
            <Route path="/perfil" element={<Profile />} />
            <Route path="/perfil/:id" element={<PerfilPublico />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/configuracoes" element={<Configuracoes />} />
            <Route path="/favoritos" element={<Favoritos />} />
            <Route path="/match" element={<Match />} />
            <Route path="/agendamentos" element={<Agendamentos />} />
            <Route path="/minhas-trocas" element={<MinhasTrocas />} />
          </Route>

          {/* endereço que não existe: página 404 (antes redirecionava para o Feed sem avisar) */}
          <Route path="*" element={<NaoEncontrada />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
