import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import AvaliacoesPerfil from '../../components/Avaliacoes/AvaliacoesPerfil';
import PublicacoesPerfil from '../../components/PublicacoesPerfil/PublicacoesPerfil';
import AcoesPerfil from './AcoesPerfil';
import Estrelas from '../../components/Avaliacoes/Estrelas';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import FotoAmpliada from '../../components/FotoAmpliada/FotoAmpliada';
import { IconeServico } from '../../components/ServiceSelectModal/ServiceSelectModal';
import { logout } from '../../services/authService';
import { buscarPerfilPublico } from '../../services/perfilService';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import '../Profile/Profile.css';
import './PerfilPublico.css';

function formatarLocal(localizacao) {
  if (!localizacao) return '';
  return [localizacao.cidade, localizacao.estado].filter(Boolean).join(', ');
}

// "2026-11-25" → "novembro de 2026"
function formatarMembroDesde(data) {
  if (!data) return '';
  const [ano, mes] = data.split('-').map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

// ícone para serviço personalizado ou que não está no catálogo
const ICONE_SERVICO_GENERICO = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
);

// Lista de serviços (oferecidos ou procurados), só leitura.
function ListaServicos({ titulo, servicos, vazio, comDivisor = false }) {
  return (
    <section className={`perfil-oferecimento-secao${comDivisor ? ' perfil-secao-divisor' : ''}`} aria-label={titulo}>
      <div className="perfil-oferecimento-header">
        <h2 className="perfil-oferecimento-titulo">{titulo}</h2>
      </div>
      {servicos.length === 0 ? (
        <p className="perfil-publico-vazio">{vazio}</p>
      ) : (
        <div className="perfil-servicos-grade">
          {servicos.map((servico) => (
            <div key={servico.id} className="servico-card perfil-publico-servico" title={servico.descricao || servico.titulo}>
              <div className="servico-card-icone-wrapper">
                {/* mesmos ícones do catálogo: oferecidos guardam o código em "tipo", procurados em "codigo" */}
                <IconeServico tipo={servico.tipo ?? servico.codigo} padrao={ICONE_SERVICO_GENERICO} />
              </div>
              <p className="servico-card-texto">{servico.titulo}</p>
              {servico.categoria && <span className="perfil-publico-categoria">{servico.categoria}</span>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// Perfil de outra pessoa: mesmo visual do /perfil, sem nada editável.
export default function PerfilPublico() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuario } = useOutletContext() ?? {};
  const [perfil, setPerfil] = useState(null);
  const [estado, setEstado] = useState('carregando'); // carregando | ok | nao-encontrado | erro
  const [fotoAberta, setFotoAberta] = useState(null);
  // resumo das avaliações ({ media, total }), vindo da seção de avaliações
  const [resumoAvaliacoes, setResumoAvaliacoes] = useState(null);
  const [publicacoesAbertas, setPublicacoesAbertas] = useState(false);

  const ehMeuPerfil = Boolean(usuario) && String(usuario.id) === String(id);

  useEffect(() => {
    if (ehMeuPerfil) return undefined;
    let ativo = true;
    buscarPerfilPublico(id)
      .then((dados) => {
        if (!ativo) return;
        setPerfil(dados);
        setEstado('ok');
      })
      .catch((erro) => {
        if (!ativo) return;
        if (erro.status === 401 || erro.status === 419) {
          navigate('/login', { replace: true });
          return;
        }
        setEstado(erro.status === 404 ? 'nao-encontrado' : 'erro');
      });
    return () => { ativo = false; };
  }, [id, ehMeuPerfil, navigate]);

  // o próprio perfil tem a página editável
  if (ehMeuPerfil) return <Navigate to="/perfil" replace />;

  async function sair() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  const disponibilidade = perfil?.disponibilidade;
  const subtitulo = [perfil?.profession, formatarLocal(perfil?.localizacao)].filter(Boolean).join(' | ');

  return (
    <div className="perfil-pagina">
      <Navbar usuario={usuario} onLogout={sair} onEditProfile={() => navigate('/perfil')} />
      <ComBarraLateral>

      <main className="perfil-main">
        <section className="perfil-card-container" aria-label={perfil ? `Perfil de ${perfil.name}` : 'Perfil'}>
          <button type="button" className="perfil-publico-voltar" onClick={() => navigate(-1)}>
            ← Voltar
          </button>

          {estado === 'carregando' && <Esqueleto variante="perfil" quantidade={1} rotulo="Carregando perfil" />}
          {estado === 'nao-encontrado' && (
            <p className="perfil-publico-status" role="alert">Este perfil não existe ou foi excluído.</p>
          )}
          {estado === 'erro' && (
            <p className="perfil-publico-status" role="alert">Não foi possível carregar o perfil. Tente novamente.</p>
          )}

          {estado === 'ok' && perfil && (
            <>
              {/* cabecalho */}
              <div className="perfil-topo">
                <div className="perfil-usuario-col">
                  <div className="perfil-avatar-wrapper">
                    {perfil.avatar_url ? (
                      <button
                        type="button"
                        className="foto-clicavel perfil-avatar-ampliar"
                        onClick={() => setFotoAberta({ imagem_url: perfil.avatar_url, titulo: perfil.name })}
                        aria-label={`Ampliar foto de ${perfil.name}`}
                      >
                        <img src={perfil.avatar_url} alt={`Foto de ${perfil.name}`} className="perfil-avatar-foto" />
                      </button>
                    ) : (
                      <img src={avatarPadrao} alt="" className="perfil-avatar-foto" />
                    )}
                  </div>
                  <h1 className="perfil-nome-usuario">{perfil.name}</h1>
                  <div className="perfil-avaliacao-estrelas">
                    <Estrelas nota={resumoAvaliacoes?.media ?? 0} tamanho={18} />
                    <span className="perfil-nota-texto">
                      {resumoAvaliacoes?.total
                        ? `${resumoAvaliacoes.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} (${resumoAvaliacoes.total} ${resumoAvaliacoes.total === 1 ? 'avaliação' : 'avaliações'})`
                        : 'Sem avaliações'}
                    </span>
                  </div>
                  {subtitulo && <p className="perfil-subtitulo">{subtitulo}</p>}
                  {perfil.membro_desde && (
                    <p className="perfil-publico-membro">Membro desde {formatarMembroDesde(perfil.membro_desde)}</p>
                  )}
                  <p className="perfil-publico-membro">
                    {perfil.trocas_realizadas === 1 ? '1 troca realizada' : `${perfil.trocas_realizadas ?? 0} trocas realizadas`}
                    {perfil.taxa_conclusao != null && ` · ${perfil.taxa_conclusao}% de conclusão`}
                  </p>
                  <button
                    type="button"
                    className="perfil-btn-publicacoes"
                    onClick={() => setPublicacoesAbertas(true)}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <path d="M7 8h10M7 12h10M7 16h6" />
                    </svg>
                    Ver publicações
                  </button>
                </div>

                <div className="perfil-detalhes-col">
                  <div className="perfil-sobre-card">
                    <div className="perfil-sobre-card-header">
                      <h2 className="perfil-sobre-titulo">Sobre</h2>
                    </div>
                    <p className={`perfil-sobre-texto${perfil.bio ? '' : ' placeholder'}`}>
                      {perfil.bio || `${perfil.name} ainda não escreveu sobre si.`}
                    </p>
                  </div>
                </div>
              </div>

              <ListaServicos
                titulo="O que oferece"
                servicos={perfil.servicos}
                vazio="Nenhum serviço oferecido ainda."
              />
              <ListaServicos
                titulo="O que procura"
                servicos={perfil.servicos_procurados}
                vazio="Nenhum serviço procurado ainda."
                comDivisor
              />

              {/* portfolio */}
              <section className="perfil-portfolio-secao" aria-label="Portfólio">
                <div className="perfil-portfolio-header">
                  <h2 className="perfil-portfolio-titulo">Portfólio</h2>
                </div>
                {perfil.portfolio.length === 0 ? (
                  <p className="perfil-publico-vazio">Nenhum trabalho no portfólio ainda.</p>
                ) : (
                  <div className="perfil-portfolio-grade">
                    {perfil.portfolio.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="portfolio-foto-card perfil-publico-foto"
                        onClick={() => setFotoAberta(item)}
                        title={item.titulo}
                        aria-label={`Ampliar ${item.titulo}`}
                      >
                        <img src={item.imagem_url} alt={item.titulo} className="portfolio-foto-img" />
                        <div className="portfolio-foto-overlay">
                          <span>{item.titulo}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* layout do Figma: avaliações + botões à esquerda, disponibilidade à direita */}
              <div className="perfil-grade-avaliacoes">
                <div className="perfil-grade-coluna">
                  <AvaliacoesPerfil usuarioId={perfil.id} onResumo={setResumoAvaliacoes} previa />
                  <AcoesPerfil perfil={perfil} />
                </div>
                <div className="perfil-grade-coluna">
                  {/* disponibilidade */}
                  <section className="perfil-disponibilidade-secao" aria-label="Disponibilidade">
                    <h2 className="perfil-disponibilidade-titulo-central">Disponibilidade</h2>
                    {!disponibilidade ? (
                      <p className="perfil-publico-vazio">Disponibilidade ainda não informada.</p>
                    ) : (
                      <div className="perfil-disponibilidade-card-preenchido">
                        {[
                          ['Dias disponíveis', disponibilidade.dias],
                          ['Horários', disponibilidade.horarios],
                          ['Atendimentos', disponibilidade.atendimentos],
                          ['Distância Máxima', disponibilidade.distancia],
                        ].filter(([, valor]) => valor).map(([rotulo, valor]) => (
                          <div key={rotulo} className="disponibilidade-linha-item">
                            <div className="disponibilidade-textos">
                              <h3 className="disponibilidade-item-titulo">{rotulo}</h3>
                              <p className="disponibilidade-item-subtitulo">{valor}</p>
                            </div>
                          </div>
                        ))}
                        {disponibilidade.mensagem && (
                          <div className="disponibilidade-bloco-destaque">
                            <p>{disponibilidade.mensagem}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      {publicacoesAbertas && (
        <PublicacoesPerfil
          usuarioId={perfil.id}
          nome={perfil.name}
          usuario={usuario}
          onClose={() => setPublicacoesAbertas(false)}
        />
      )}

      {/* foto do portfolio ampliada */}
      {fotoAberta && (
        <FotoAmpliada
          src={fotoAberta.imagem_url}
          alt={fotoAberta.titulo}
          legenda={fotoAberta.titulo}
          onClose={() => setFotoAberta(null)}
        />
      )}
      </ComBarraLateral>
    </div>
  );
}
