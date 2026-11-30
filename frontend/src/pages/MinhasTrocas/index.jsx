import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import TrocasMetricas from './components/TrocasMetricas';
import TrocasFiltros from './components/TrocasFiltros';
import TrocaCard from './components/TrocaCard';
import TrocasEmpty from './components/TrocasEmpty';
import TrocaModal from './components/TrocaModal';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import { FILTROS_TROCAS, paraCard } from './trocas';
import { listarMinhasTrocas, favoritarServico, recusarSolicitacao, desfazerRecusa } from '../../services/matchService';
import ConfirmarAcao from '../../components/ConfirmarAcao/ConfirmarAcao';
import { logout } from '../../services/authService';
import { avaliarEncontro } from '../../services/avaliacaoService';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import './MinhasTrocas.css';

export default function MinhasTrocas() {
  const navigate = useNavigate();

  // Usuário logado, vindo do RotaProtegida (mesmo padrão do Feed).

  const { usuario } = useOutletContext() ?? {};
  const usuarioLogado = useMemo(
    () => ({
      ...usuario,
      name: usuario?.name ?? 'Meu perfil',
      avatar_url: usuario?.avatar_url || avatarPadrao,
    }),
    [usuario]
  );

  const [metricas, setMetricas] = useState({ ativas: 0, aguardando: 0, concluidas: 0 });
  const [trocas, setTrocas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState('');
  const [aceitando, setAceitando] = useState(false);
  const [avaliando, setAvaliando] = useState(false);
  const [erroAvaliacao, setErroAvaliacao] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [busca, setBusca] = useState('');
  const [ordenacao, setOrdenacao] = useState('recentes');
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [aviso, setAviso] = useState('');
  const [recusando, setRecusando] = useState(null); // troca a confirmar a recusa
  const [desfazer, setDesfazer] = useState(null); // { id, nome } da última recusa, para o "Desfazer"
  const [modalAtivo, setModalAtivo] = useState(null);

  // links das notificações: ?filtro=solicitacoes abre a aba; ?avaliar=<id da troca> abre a avaliação.
  // Aplicado uma vez por link, depois que a lista carrega (ajuste de estado durante a renderização,
  // no lugar de um useEffect que só copiaria a URL para o estado).
  const [params] = useSearchParams();
  const linkAtual = params.toString();
  const [linkAplicado, setLinkAplicado] = useState('');

  const dropdownRef = useRef(null);

  // "recarregar" muda quando algo é aceito: busca a lista de novo
  const [recarregar, setRecarregar] = useState(0);
  useEffect(() => {
    let ativo = true;
    listarMinhasTrocas()
      .then((resposta) => {
        if (!ativo) return;
        setTrocas((resposta?.data ?? []).map(paraCard));
        setMetricas(resposta?.meta?.metricas ?? { ativas: 0, aguardando: 0, concluidas: 0 });
        setErroCarregar('');
      })
      .catch((erro) => {
        if (!ativo) return;
        if (erro.status === 401 || erro.status === 419) {
          navigate('/login', { replace: true });
          return;
        }
        setErroCarregar('Não foi possível carregar suas trocas.');
      })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [recarregar, navigate]);


  if (linkAtual && linkAtual !== linkAplicado && !carregando) {
    setLinkAplicado(linkAtual);
    const filtroDoLink = params.get('filtro');
    if (FILTROS_TROCAS.some((f) => f.id === filtroDoLink)) setFiltro(filtroDoLink);
    const paraAvaliar = trocas.find((t) => t.id === params.get('avaliar') && t.avaliacaoPendente);
    if (paraAvaliar) {
      setFiltro('concluidas');
      setModalAtivo({ tipo: 'avaliar', troca: paraAvaliar });
    }
  }

  const primeiroNome = usuario?.name?.split(' ')[0] ?? '';
  const trocasComUsuario = useMemo(
    () =>
      trocas.map((t) => ({
        ...t,
        voce: {
          ...t.voce,
          nome: primeiroNome ? `Você (${primeiroNome})` : 'Você',
          avatar: usuarioLogado.avatar_url,
        },
      })),
    [trocas, primeiroNome, usuarioLogado.avatar_url]
  );

  useEffect(() => {
    function handleClickFora(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownAberto(false);
      }
    }
    document.addEventListener('mousedown', handleClickFora);
    return () => document.removeEventListener('mousedown', handleClickFora);
  }, []);

  const contadores = useMemo(() => {
    return {
      todas: trocas.length,
      em_andamento: trocas.filter((t) => t.status === 'em_andamento').length,
      solicitacoes: trocas.filter((t) => t.status === 'aguardando_voce').length,
      concluidas: trocas.filter((t) => t.status === 'concluida').length,
      canceladas: trocas.filter((t) => t.status === 'cancelada').length,
    };
  }, [trocas]);

  const trocasFiltradas = useMemo(() => {
    const termo = busca.toLowerCase().trim();

    const resultado = trocasComUsuario.filter((troca) => {
      if (filtro === 'em_andamento' && troca.status !== 'em_andamento') return false;
      if (filtro === 'solicitacoes' && troca.status !== 'aguardando_voce') return false;
      if (filtro === 'concluidas' && troca.status !== 'concluida') return false;
      if (filtro === 'canceladas' && troca.status !== 'cancelada') return false;

      if (!termo) return true;

      const nomeParceiro = (troca.parceiro?.nome || '').toLowerCase();
      const servicoParceiro = (troca.parceiro?.servico || '').toLowerCase();
      const servicoVoce = (troca.voce?.servico || '').toLowerCase();
      const acordo = (troca.acordo || '').toLowerCase();
      const categoria = (troca.parceiro?.categoria || '').toLowerCase();

      return (
        nomeParceiro.includes(termo) ||
        servicoParceiro.includes(termo) ||
        servicoVoce.includes(termo) ||
        acordo.includes(termo) ||
        categoria.includes(termo)
      );
    });

    if (ordenacao === 'nome') {
      resultado.sort((a, b) =>
        (a.parceiro?.nome || '').localeCompare(b.parceiro?.nome || '')
      );
    } else if (ordenacao === 'antigas') {
      resultado.sort((a, b) => a.dataOrdenacao - b.dataOrdenacao);
    } else {
      resultado.sort((a, b) => b.dataOrdenacao - a.dataOrdenacao);
    }

    return resultado;
  }, [trocasComUsuario, filtro, busca, ordenacao]);


  // a conversa já abre direto na troca certa
  function handleConversar(troca) {
    navigate(troca?.matchId ? `/chat?match=${troca.matchId}` : '/chat');
  }

  function handleVerDetalhes(troca, tipo = 'detalhes') {
    setModalAtivo({ tipo, troca });
  }

  // a troca é concluída pelo agendamento (quando o encontro acontece), na tela de Agendamentos
  function handleAgendar() {
    navigate('/agendamentos');
  }

  function handleVerPerfil(troca) {
    if (troca.parceiro?.id) navigate(`/perfil/${troca.parceiro.id}`);
  }

  function handleAceitar(troca) {
    setModalAtivo({ tipo: 'aceitar', troca });
  }

  // aceitar = favoritar um serviço da pessoa; como ela já favoritou um meu, a API cria o match
  async function handleConfirmarAceite(troca, servicoId) {
    setAceitando(true);
    try {
      await favoritarServico(servicoId);
      setModalAtivo(null);
      setAviso(`Troca com ${troca.parceiro?.nome} aceita! Agora vocês podem conversar e marcar um horário.`);
      setRecarregar((n) => n + 1);
    } catch (erro) {
      if (erro.status === 401 || erro.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setModalAtivo(null);
      setAviso(Object.values(erro.errors ?? {})[0]?.[0] ?? 'Não foi possível aceitar a troca. Tente novamente.');
    } finally {
      setAceitando(false);
    }
  }

  function handleAvaliar(troca) {
    setErroAvaliacao('');
    setModalAtivo({ tipo: 'avaliar', troca });
  }

  async function handleConfirmarAvaliacao(troca, nota, comentario) {
    setAvaliando(true);
    setErroAvaliacao('');
    try {
      const resposta = await avaliarEncontro(troca.avaliacaoPendente.agendamento_id, { nota, comentario });
      setModalAtivo(null);
      const primeiroNome = troca.parceiro?.nome?.split(' ')[0] ?? '';
      setAviso(resposta?.data?.visivel
        ? `Avaliação enviada! Ela já aparece no perfil de ${primeiroNome}.`
        : `Avaliação enviada! Ela aparece no perfil de ${primeiroNome} quando vocês dois avaliarem (ou em até 14 dias).`);
      setRecarregar((n) => n + 1);
    } catch (erro) {
      if (erro.status === 401 || erro.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setErroAvaliacao(Object.values(erro.errors ?? {})[0]?.[0] ?? erro.message ?? 'Não foi possível enviar a avaliação.');
    } finally {
      setAvaliando(false);
    }
  }

  async function confirmarRecusa() {
    const troca = recusando;
    setRecusando(null);
    try {
      await recusarSolicitacao(troca.parceiro.id);
      setAviso(`Solicitação de ${troca.parceiro.nome} recusada.`);
      setDesfazer({ id: troca.parceiro.id, nome: troca.parceiro.nome });
      setRecarregar((n) => n + 1);
    } catch (erro) {
      if (erro.status === 401 || erro.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setAviso('Não foi possível recusar agora. Tente novamente.');
    }
  }

  async function desfazerUltimaRecusa() {
    const alvo = desfazer;
    setDesfazer(null);
    try {
      await desfazerRecusa(alvo.id);
      setAviso(`A solicitação de ${alvo.nome} voltou para a sua lista.`);
      setRecarregar((n) => n + 1);
    } catch {
      setAviso('Não foi possível desfazer agora. Tente novamente.');
    }
  }

  async function sair() {
    try {
      await logout();
      navigate('/login');
    } catch {
      setAviso('Não foi possível sair. Tente novamente.');
    }
  }

  return (
    <div className="minhas-trocas-pagina">
      {/* 1. Header Oficial Swappify */}
      <Navbar
        usuario={usuarioLogado}
        onLogout={sair}
        onEditProfile={() => navigate('/perfil')}
      />

      <ComBarraLateral usuario={usuarioLogado}>
      <div className="minhas-trocas-layout">

        {/* 3. Conteúdo Principal */}
        <main className="minhas-trocas-main" id="main-content">
          <div className="minhas-trocas-container">
            {/* Cabeçalho da Página */}
            <header className="minhas-trocas-cabecalho">
              <div className="minhas-trocas-titulo-grupo">
                <div className="minhas-trocas-icone-topo" aria-hidden="true">
                  <svg
                    width="28"
                    height="28"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 7h16l-4-4M20 17H4l4 4" />
                    <path d="M20 7v4M4 17v-4" />
                  </svg>
                </div>
                <div>
                  <h1 className="minhas-trocas-titulo">Minhas Trocas</h1>
                  <p className="minhas-trocas-subtitulo">
                    Acompanhe o status e histórico de todas as suas trocas de serviços.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="minhas-trocas-btn-explorar"
                onClick={() => navigate('/match')}
                aria-label="Explorar novos matches para troca"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="16" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                </svg>
                Nova Troca
              </button>
            </header>

            {/* Aviso/Feedback Dinâmico */}
            {aviso && (
              <aside className="minhas-trocas-aviso" role="status" aria-live="polite">
                <span className="minhas-trocas-aviso-texto">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {aviso}
                </span>
                {desfazer && (
                  <button type="button" className="minhas-trocas-aviso-desfazer" onClick={desfazerUltimaRecusa}>
                    Desfazer
                  </button>
                )}
                <button
                  type="button"
                  className="minhas-trocas-aviso-fechar"
                  onClick={() => { setAviso(''); setDesfazer(null); }}
                  aria-label="Fechar notificação"
                >
                  ✕
                </button>
              </aside>
            )}

            {/* 4. Área de Métricas (Top Cards: Ativas: 2, Aguardando: 1, Concluídas: 14) */}
            <TrocasMetricas metricas={metricas} />

            {/* 5. Barra de Filtros e Busca */}
            <div className="minhas-trocas-toolbar">
              {/* Input de busca textual com ícone de lupa */}
              <div className="minhas-trocas-busca-wrapper">
                <svg
                  className="minhas-trocas-busca-icone"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="search"
                  className="minhas-trocas-busca-input"
                  placeholder="Buscar por parceiro, serviço ou resumo do acordo..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  aria-label="Buscar nas minhas trocas"
                />
                {busca && (
                  <button
                    type="button"
                    className="minhas-trocas-busca-limpar"
                    onClick={() => setBusca('')}
                    aria-label="Limpar busca"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Botão de Ordenação / Filtrar por */}
              <div className="minhas-trocas-ordenar-container" ref={dropdownRef}>
                <button
                  type="button"
                  className="minhas-trocas-btn-filtrar-por"
                  onClick={() => setDropdownAberto(!dropdownAberto)}
                  aria-expanded={dropdownAberto}
                  aria-haspopup="true"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                  </svg>
                  <span>
                    Filtrar por: {ordenacao === 'recentes' ? 'Recentes' : ordenacao === 'antigas' ? 'Antigas' : 'Nome'}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {dropdownAberto && (
                  <div className="minhas-trocas-dropdown-ordenar" role="menu">
                    <button
                      type="button"
                      className={`minhas-trocas-dropdown-item ${ordenacao === 'recentes' ? 'minhas-trocas-dropdown-item--ativo' : ''}`}
                      role="menuitem"
                      onClick={() => {
                        setOrdenacao('recentes');
                        setDropdownAberto(false);
                      }}
                    >
                      Mais recentes
                    </button>
                    <button
                      type="button"
                      className={`minhas-trocas-dropdown-item ${ordenacao === 'antigas' ? 'minhas-trocas-dropdown-item--ativo' : ''}`}
                      role="menuitem"
                      onClick={() => {
                        setOrdenacao('antigas');
                        setDropdownAberto(false);
                      }}
                    >
                      Mais antigas
                    </button>
                    <button
                      type="button"
                      className={`minhas-trocas-dropdown-item ${ordenacao === 'nome' ? 'minhas-trocas-dropdown-item--ativo' : ''}`}
                      role="menuitem"
                      onClick={() => {
                        setOrdenacao('nome');
                        setDropdownAberto(false);
                      }}
                    >
                      Nome do parceiro
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Abas/Pills de Status (Todas, Em Andamento, Solicitações, Concluídas, Canceladas) */}
            <TrocasFiltros
              filtroAtivo={filtro}
              onFiltroChange={setFiltro}
              contadores={contadores}
            />

            {/* 6. Lista de Cards de Troca */}
            {carregando ? (
              <Esqueleto variante="linha" quantidade={3} rotulo="Carregando suas trocas" />
            ) : erroCarregar ? (
              <p className="minhas-trocas-erro" role="alert">
                {erroCarregar}{' '}
                <button type="button" onClick={() => { setCarregando(true); setRecarregar((n) => n + 1); }}>
                  Tentar novamente
                </button>
              </p>
            ) : trocasFiltradas.length > 0 ? (
              <section className="minhas-trocas-lista" aria-label="Lista de trocas">
                {trocasFiltradas.map((troca) => (
                  <TrocaCard
                    key={troca.id}
                    troca={troca}
                    onConversar={handleConversar}
                    onVerDetalhes={handleVerDetalhes}
                    onAgendar={handleAgendar}
                    onAceitar={handleAceitar}
                    onVerPerfil={handleVerPerfil}
                    onRecusar={setRecusando}
                    onAvaliar={handleAvaliar}
                  />
                ))}
              </section>
            ) : (
              /* 7. Estado Vazio (Empty State) */
              <TrocasEmpty
                termoBusca={busca}
                filtroAtivo={filtro}
                onLimparFiltros={() => {
                  setBusca('');
                  setFiltro('todas');
                }}
                onExplorar={() => navigate('/match')}
              />
            )}
          </div>
        </main>
      </div>
      </ComBarraLateral>

      {recusando && (
        <ConfirmarAcao
          titulo={`Recusar a solicitação de ${recusando.parceiro?.nome}?`}
          mensagem={`Ela some da sua lista e das notificações. ${recusando.parceiro?.nome?.split(' ')[0]} não é avisada. Se mudar de ideia, dá para desfazer logo em seguida.`}
          rotuloConfirmar="Recusar"
          perigo
          onConfirmar={confirmarRecusa}
          onCancelar={() => setRecusando(null)}
        />
      )}

      {/* Modal de Detalhes ou Avaliação */}
      {modalAtivo && (
        <TrocaModal
          tipo={modalAtivo.tipo}
          troca={modalAtivo.troca}
          onClose={() => setModalAtivo(null)}
          onConfirmarAceite={handleConfirmarAceite}
          aceitando={aceitando}
          onConfirmarAvaliacao={handleConfirmarAvaliacao}
          avaliando={avaliando}
          erroAvaliacao={erroAvaliacao}
        />
      )}
    </div>
  );
}

