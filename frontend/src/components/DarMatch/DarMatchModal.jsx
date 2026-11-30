import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Modal from '../Modal/Modal';
import MatchOverlay from '../MatchOverlay/MatchOverlay';
import { favoritarServico, listarFavoritos } from '../../services/matchService';
import { buscarPerfilPublico } from '../../services/perfilService';
import { consultarPerfil } from '../../services/authService';
import './DarMatchModal.css';

// Janela "Qual serviço de Fulano te interessa?", usada no perfil (♡ e Dar Match) e no Feed (Combinar).
// Favoritar e dar match são a mesma ação no backend: favoritar um serviço da pessoa.
// Se ela já tinha se interessado por um serviço meu, vira match (comemoração + chat).
//
// pessoa: { id, name }; modo: 'match' | 'favorito'
// servicos: opcional — sem ele, a janela busca os serviços da pessoa (perfil público)
// linkPerfil: mostra "Ver perfil completo" (no Feed, para quem quer ver mais antes)
// onConcluido: avisa quem abriu que algo foi favoritado (para atualizar botões)
export default function DarMatchModal({ pessoa, modo = 'match', servicos: servicosRecebidos, linkPerfil = false, onClose, onConcluido }) {
  const navigate = useNavigate();
  // sem serviços meus cadastrados, favoritar funciona mas nunca vira match.
  // Consulta na hora (e não o usuário carregado no login), para valer logo depois de cadastrar um serviço.
  const [semServicosMeus, setSemServicosMeus] = useState(false);
  const [servicos, setServicos] = useState(servicosRecebidos ?? null);
  const [jaFavoritados, setJaFavoritados] = useState(null);
  const [erroCarregar, setErroCarregar] = useState(false);
  const [escolhido, setEscolhido] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState(null); // { tipo: 'match' | 'pendente' | 'favorito', matchId }

  // serviços da pessoa (quando não vieram prontos) e o que eu já favoritei dela
  useEffect(() => {
    let ativo = true;
    Promise.all([
      servicosRecebidos ? Promise.resolve(null) : buscarPerfilPublico(pessoa.id),
      listarFavoritos().catch(() => []),
      consultarPerfil().catch(() => null),
    ])
      .then(([perfil, favoritos, eu]) => {
        if (!ativo) return;
        setSemServicosMeus(Array.isArray(eu?.data?.servicos) && eu.data.servicos.length === 0);
        if (perfil) setServicos(perfil.servicos ?? []);
        setJaFavoritados(new Set(favoritos.filter((f) => f.servico?.usuario?.id === pessoa.id).map((f) => f.servico_id)));
      })
      .catch(() => { if (ativo) setErroCarregar(true); });
    return () => { ativo = false; };
    // carrega uma vez ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pessoa.id]);

  const primeiroNome = pessoa.name?.split(' ')[0] ?? '';
  const carregando = !erroCarregar && (servicos === null || jaFavoritados === null);
  const opcoes = (servicos ?? []).filter((s) => !jaFavoritados?.has(s.id));
  // um serviço só: já vem marcado
  const selecionado = escolhido ?? (opcoes.length === 1 ? opcoes[0].id : null);

  async function confirmar() {
    if (!selecionado || enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const resposta = await favoritarServico(selecionado);
      onConcluido?.();
      if (resposta?.meta?.match_criado) setResultado({ tipo: 'match', matchId: resposta.meta.match_id });
      else setResultado({ tipo: modo === 'match' && !semServicosMeus ? 'pendente' : 'favorito' });
    } catch (falha) {
      if (falha.status === 401 || falha.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setErro(Object.values(falha.errors ?? {})[0]?.[0] ?? 'Não foi possível agora. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  // match feito (ou enviado): a mesma comemoração da tela de Match
  if (resultado && resultado.tipo !== 'favorito') {
    return (
      <MatchOverlay
        perfil={{ nome: pessoa.name }}
        pendente={resultado.tipo === 'pendente'}
        onConversar={() => navigate(resultado.matchId ? `/chat?match=${resultado.matchId}` : '/chat')}
        onContinuar={onClose}
      />
    );
  }

  const titulo = modo === 'match' ? `Dar match com ${primeiroNome}` : `Favoritar serviço de ${primeiroNome}`;

  return (
    <Modal isOpen onClose={() => !enviando && onClose()} title={titulo}>
      {resultado?.tipo === 'favorito' ? (
        <>
          <p className="dar-match-texto">
            Salvo nos seus favoritos! Se {primeiroNome} também se interessar por um serviço seu, vira match.
          </p>
          <div className="dar-match-rodape">
            <button type="button" className="dar-match-confirmar" onClick={onClose}>Ok</button>
          </div>
        </>
      ) : (
        <>
          {carregando && <p className="dar-match-texto" role="status">Carregando serviços…</p>}
          {erroCarregar && <p className="dar-match-erro" role="alert">Não foi possível carregar os serviços de {primeiroNome}.</p>}

          {!carregando && !erroCarregar && (servicos.length === 0 ? (
            <p className="dar-match-texto">{primeiroNome} ainda não cadastrou serviços para trocar.</p>
          ) : opcoes.length === 0 ? (
            <p className="dar-match-texto">
              Você já demonstrou interesse em todos os serviços de {primeiroNome}. Agora é esperar a resposta!
            </p>
          ) : (
            <>
              <p className="dar-match-texto">Qual serviço de {primeiroNome} te interessa?</p>
              <div className="dar-match-opcoes" role="radiogroup" aria-label={`Serviços de ${primeiroNome}`}>
                {opcoes.map((servico) => (
                  <label key={servico.id} className={`dar-match-opcao${selecionado === servico.id ? ' ativa' : ''}`}>
                    <input
                      type="radio"
                      name={`servico-de-${pessoa.id}`}
                      checked={selecionado === servico.id}
                      onChange={() => setEscolhido(servico.id)}
                    />
                    <span>
                      <strong>{servico.titulo}</strong>
                      {servico.categoria && <small>{servico.categoria}</small>}
                    </span>
                  </label>
                ))}
              </div>
            </>
          ))}

          {/* escolheu um serviço mas eu não tenho serviços: não tem como virar match ainda */}
          {semServicosMeus && selecionado && opcoes.length > 0 && (
            <div className="dar-match-aviso" role="status">
              <p>
                <strong>Cadastre um serviço seu para trocar.</strong> O match só acontece quando {primeiroNome} se
                interessar por algo que você oferece. Por enquanto, dá para salvar este serviço nos favoritos.
              </p>
              <Link to="/perfil" className="dar-match-aviso-btn" onClick={onClose}>Cadastrar meus serviços</Link>
            </div>
          )}

          {erro && <p className="dar-match-erro" role="alert">{erro}</p>}

          <div className="dar-match-rodape">
            {linkPerfil && (
              <Link to={`/perfil/${pessoa.id}`} className="dar-match-link" onClick={onClose}>
                Ver perfil completo
              </Link>
            )}
            <button type="button" className="dar-match-voltar" onClick={onClose} disabled={enviando}>
              Voltar
            </button>
            {opcoes.length > 0 && (
              <button type="button" className="dar-match-confirmar" onClick={confirmar} disabled={!selecionado || enviando}>
                {enviando
                  ? 'Enviando…'
                  : semServicosMeus && selecionado
                    ? 'Só favoritar por enquanto'
                    : modo === 'match' ? 'Dar Match' : 'Favoritar'}
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
