import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DarMatchModal from '../../components/DarMatch/DarMatchModal';
import { listarFavoritos } from '../../services/matchService';
import './AcoesPerfil.css';

// Botões do perfil de outra pessoa (layout do Figma): favoritar, Dar Match e conversar.
// Favoritar e dar match abrem a mesma janela (DarMatchModal), que também é usada no "Combinar" do Feed.
export default function AcoesPerfil({ perfil }) {
  const navigate = useNavigate();
  const [favoritos, setFavoritos] = useState(null); // null = carregando
  const [abrindo, setAbrindo] = useState(null); // 'favorito' | 'match'
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    let ativo = true;
    listarFavoritos()
      .then((lista) => { if (ativo) setFavoritos(lista); })
      .catch(() => { if (ativo) setFavoritos([]); });
    return () => { ativo = false; };
  }, [recarregar]);

  const servicos = perfil.servicos ?? [];
  const primeiroNome = perfil.name?.split(' ')[0] ?? '';
  // meus favoritos que são serviços desta pessoa
  const meusDaPessoa = (favoritos ?? []).filter((f) => f.servico?.usuario?.id === perfil.id);
  const matchId = meusDaPessoa.find((f) => f.match_id)?.match_id ?? null;
  const jaFavoritei = meusDaPessoa.length > 0;
  const carregando = favoritos === null;
  const semServicos = servicos.length === 0;

  let rotuloMatch = 'Dar Match';
  if (matchId) rotuloMatch = 'Vocês deram match';
  else if (jaFavoritei) rotuloMatch = 'Interesse enviado';

  return (
    <div className="acoes-perfil">
      <div className="acoes-perfil-botoes" role="group" aria-label={`Ações com ${perfil.name}`}>
        <button
          type="button"
          className={`acoes-perfil-btn acoes-perfil-btn--icone${jaFavoritei ? ' ativo' : ''}`}
          onClick={() => (jaFavoritei ? navigate('/favoritos') : setAbrindo('favorito'))}
          disabled={carregando || (semServicos && !jaFavoritei)}
          aria-label={jaFavoritei ? 'Nos seus favoritos (abrir favoritos)' : `Favoritar serviço de ${primeiroNome}`}
          data-dica={jaFavoritei ? 'Nos seus favoritos' : 'Favoritar'}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill={jaFavoritei ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        <button
          type="button"
          className={`acoes-perfil-btn acoes-perfil-btn--match${matchId ? ' feito' : ''}`}
          onClick={() => (matchId ? navigate(`/chat?match=${matchId}`) : setAbrindo('match'))}
          // "Interesse enviado": fica parado até a outra pessoa se interessar por um serviço meu
          disabled={carregando || (!matchId && (jaFavoritei || semServicos))}
          title={jaFavoritei && !matchId ? `Aguardando ${primeiroNome} se interessar por um serviço seu` : undefined}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          {rotuloMatch}
        </button>

        <button
          type="button"
          className="acoes-perfil-btn acoes-perfil-btn--icone"
          onClick={() => navigate(`/chat?match=${matchId}`)}
          disabled={!matchId}
          aria-label={matchId ? `Conversar com ${primeiroNome}` : 'O chat abre depois do match'}
          data-dica={matchId ? 'Conversar' : 'O chat abre depois do match'}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </button>
      </div>

      {semServicos && !jaFavoritei && (
        <p className="acoes-perfil-ajuda">{primeiroNome} ainda não cadastrou serviços para trocar.</p>
      )}

      {abrindo && (
        <DarMatchModal
          pessoa={{ id: perfil.id, name: perfil.name }}
          modo={abrindo}
          servicos={servicos}
          onClose={() => setAbrindo(null)}
          onConcluido={() => setRecarregar((n) => n + 1)}
        />
      )}
    </div>
  );
}
