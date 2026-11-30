import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listarAvaliacoes } from '../../services/avaliacaoService';
import Esqueleto from '../Esqueleto/Esqueleto';
import EstadoVazio from '../EstadoVazio/EstadoVazio';
import Estrelas from './Estrelas';
import Modal from '../Modal/Modal';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import './Avaliacoes.css';

const PREVIA = 3; // avaliações mostradas direto no perfil; o resto fica no "Ver todas"

const formatoData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
const formatarData = (valor) => (valor ? formatoData.format(new Date(valor)).replace('.', '') : '');

// Seção de avaliações do perfil, no estilo das lojas online (Mercado Livre, Shopee):
// média grande, estrelas, total, barras de quantas avaliações de cada nota e a lista de comentários.
// onResumo: avisa a página do resumo ({ media, total }) para mostrar no topo do perfil.
// previa: modo do perfil (layout do Figma) — resumo + as 3 mais recentes em cards + "Ver todas",
// que abre a lista completa numa janela.
export default function AvaliacoesPerfil({ usuarioId, proprio = false, onResumo, previa = false, semTitulo = false }) {
  const [todasAbertas, setTodasAbertas] = useState(false);
  const [estado, setEstado] = useState({ carregando: true, erro: false, itens: [], resumo: null, pagina: 1, temMais: false });
  const [carregandoMais, setCarregandoMais] = useState(false);

  useEffect(() => {
    if (!usuarioId) return undefined;
    let ativo = true;
    listarAvaliacoes(usuarioId)
      .then((resposta) => {
        if (!ativo) return;
        const resumo = resposta?.meta?.resumo ?? null;
        setEstado({
          carregando: false,
          erro: false,
          itens: resposta?.data ?? [],
          resumo,
          pagina: 1,
          temMais: Boolean(resposta?.meta?.tem_mais),
        });
        onResumo?.(resumo);
      })
      .catch(() => {
        if (ativo) setEstado((atual) => ({ ...atual, carregando: false, erro: true }));
      });
    return () => { ativo = false; };
    // onResumo fica de fora de propósito: a página não precisa recarregar quando ele muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuarioId]);

  async function verMais() {
    setCarregandoMais(true);
    try {
      const resposta = await listarAvaliacoes(usuarioId, estado.pagina + 1);
      setEstado((atual) => ({
        ...atual,
        itens: [...atual.itens, ...(resposta?.data ?? [])],
        pagina: atual.pagina + 1,
        temMais: Boolean(resposta?.meta?.tem_mais),
      }));
    } finally {
      setCarregandoMais(false);
    }
  }

  const { carregando, erro, itens, resumo, temMais } = estado;
  const total = resumo?.total ?? 0;

  return (
    <section className={`avaliacoes-perfil${previa ? ' avaliacoes-perfil--previa' : ''}${semTitulo ? ' avaliacoes-perfil--sem-titulo' : ''}`} aria-label="Avaliações">
      {!semTitulo && (
        <div className="avaliacoes-perfil-topo">
          <h2 className="avaliacoes-perfil-titulo">Avaliações</h2>
          {previa && total > PREVIA && (
            <button type="button" className="avaliacoes-ver-todas" onClick={() => setTodasAbertas(true)}>
              Ver todas ({total})
            </button>
          )}
        </div>
      )}

      {carregando && <Esqueleto variante="linha" quantidade={2} rotulo="Carregando avaliações" />}

      {!carregando && erro && (
        <p className="avaliacoes-perfil-erro" role="alert">Não foi possível carregar as avaliações.</p>
      )}

      {!carregando && !erro && total === 0 && (
        <EstadoVazio
          compacto
          icone="busca"
          titulo="Ainda sem avaliações"
          texto={proprio
            ? 'Depois de cada troca concluída, a outra pessoa pode te avaliar. As notas aparecem aqui.'
            : 'Quando esta pessoa concluir trocas, as avaliações aparecem aqui.'}
        />
      )}

      {!carregando && !erro && total > 0 && (
        <>
          <div className="avaliacoes-resumo">
            <div className="avaliacoes-resumo-nota">
              <span className="avaliacoes-media">{resumo.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}</span>
              <Estrelas nota={resumo.media} tamanho={20} />
              <span className="avaliacoes-total">{total === 1 ? '1 avaliação' : `${total} avaliações`}</span>
            </div>

            <ul className="avaliacoes-barras" aria-label="Quantidade de avaliações por nota">
              {[5, 4, 3, 2, 1].map((nota) => {
                const quantidade = resumo.por_nota?.[nota] ?? 0;
                const porcentagem = total ? Math.round((quantidade / total) * 100) : 0;
                return (
                  <li key={nota} aria-label={`${nota} estrelas: ${quantidade}`}>
                    <span className="avaliacoes-barra-rotulo">{nota} ★</span>
                    <span className="avaliacoes-barra">
                      <span className="avaliacoes-barra-cheia" style={{ width: `${porcentagem}%` }} />
                    </span>
                    <span className="avaliacoes-barra-qtd">{quantidade}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <ul className="avaliacoes-lista">
            {(previa ? itens.slice(0, PREVIA) : itens).map((avaliacao) => (
              <li key={avaliacao.id} className={`avaliacao-item${previa ? ' avaliacao-item--card' : ''}`}>
                <div className="avaliacao-item-topo">
                  <Link to={`/perfil/${avaliacao.avaliador.id}`} className="avaliacao-autor">
                    <img src={avaliacao.avaliador.avatar_url || avatarPadrao} alt="" />
                    <strong>{avaliacao.avaliador.name}</strong>
                  </Link>
                  <span className="avaliacao-data">{formatarData(avaliacao.data)}</span>
                </div>
                <Estrelas nota={avaliacao.nota} tamanho={14} />
                {avaliacao.servico && <span className="avaliacao-servico">Troca: {avaliacao.servico}</span>}
                {avaliacao.comentario && <p className="avaliacao-comentario">{avaliacao.comentario}</p>}
              </li>
            ))}
          </ul>

          {!previa && temMais && (
            <button type="button" className="avaliacoes-ver-mais" onClick={verMais} disabled={carregandoMais}>
              {carregandoMais ? 'Carregando…' : 'Ver mais avaliações'}
            </button>
          )}
        </>
      )}

      {todasAbertas && (
        <Modal isOpen onClose={() => setTodasAbertas(false)} title="Avaliações" className="avaliacoes-todas-modal">
          <AvaliacoesPerfil usuarioId={usuarioId} proprio={proprio} semTitulo />
        </Modal>
      )}
    </section>
  );
}
