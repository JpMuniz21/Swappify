import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import { listarComentarios, comentarPostagem, excluirComentario } from '../../services/postagemService';
import FotoAmpliada from '../FotoAmpliada/FotoAmpliada';
import QuemCurtiu from './QuemCurtiu';
import DarMatchModal from '../DarMatch/DarMatchModal';
import './FeedPost.css';

function Icone({ tipo, preenchido = false }) {
  const desenhos = {
    curtir: <path d="M7 10v11H3V10h4Zm0 0 4-7a2.5 2.5 0 0 1 3 2.6L13.5 9H19a2 2 0 0 1 2 2.3l-1.3 7.5A2.5 2.5 0 0 1 17.2 21H7" />,
    // raio = Match em todo o app (barra lateral, perfil)
    raio: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    coracao: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8Z" />,
    comentar: <><path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5A8.5 8.5 0 1 1 21 12Z" /><circle cx="8.5" cy="12" r=".6" /><circle cx="12" cy="12" r=".6" /><circle cx="15.5" cy="12" r=".6" /></>,
    enviar: <path d="m22 2-7 20-4-9-9-4 20-7Z" />,
    fechar: <path d="M18 6 6 18M6 6l12 12" />,
  };
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill={preenchido ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {desenhos[tipo]}
    </svg>
  );
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/**
 * Card de uma publicação do feed: cabeçalho com menu (···), texto, imagem,
 * contadores e as ações Curtir, Combinar (abre o Dar Match com os serviços do autor) e Comentar.
 */
export default function FeedPost({ post, usuario, curtido, onAlternarCurtida, onApagar, apagando, onComentariosMudaram, onSessaoExpirada }) {
  const navigate = useNavigate();
  const ehMeu = usuario?.id != null && post.usuarioId === usuario.id;

  const [menuAberto, setMenuAberto] = useState(false);
  const [fotoAberta, setFotoAberta] = useState(false);
  const [quemCurtiuAberto, setQuemCurtiuAberto] = useState(false);
  const [darMatchAberto, setDarMatchAberto] = useState(false);
  const menuRef = useRef(null);

  const [comentariosAbertos, setComentariosAbertos] = useState(false);
  const [comentarios, setComentarios] = useState(null); // null = ainda não carregou
  const [erroComentarios, setErroComentarios] = useState('');
  const [novoComentario, setNovoComentario] = useState('');
  const [enviando, setEnviando] = useState(false);
  const campoRef = useRef(null);

  // fecha o menu ao clicar fora ou apertar Esc
  useEffect(() => {
    if (!menuAberto) return undefined;
    const fora = (e) => { if (!menuRef.current?.contains(e.target)) setMenuAberto(false); };
    const esc = (e) => { if (e.key === 'Escape') setMenuAberto(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [menuAberto]);

  function tratarErro(erro, padrao) {
    if (erro.status === 401 || erro.status === 419) {
      onSessaoExpirada();
      return;
    }
    const primeiro = Object.values(erro.errors ?? {})[0]?.[0];
    setErroComentarios(primeiro ?? padrao);
  }

  async function abrirComentarios() {
    const abrir = !comentariosAbertos;
    setComentariosAbertos(abrir);
    if (!abrir) return;
    setTimeout(() => campoRef.current?.focus(), 0);
    if (comentarios !== null) return;
    setErroComentarios('');
    try {
      setComentarios(await listarComentarios(post.id));
    } catch (erro) {
      setComentarios([]);
      tratarErro(erro, 'Não foi possível carregar os comentários.');
    }
  }

  async function enviarComentario(e) {
    e.preventDefault();
    const conteudo = novoComentario.trim();
    if (!conteudo || enviando) return;
    setEnviando(true);
    setErroComentarios('');
    try {
      const resposta = await comentarPostagem(post.id, conteudo);
      setComentarios((atual) => [...(atual ?? []), resposta.data]);
      setNovoComentario('');
      onComentariosMudaram(post.id, resposta.meta?.comentarios_count);
    } catch (erro) {
      tratarErro(erro, 'Não foi possível comentar. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  async function apagarComentario(comentario) {
    setErroComentarios('');
    try {
      const resposta = await excluirComentario(comentario.id);
      setComentarios((atual) => atual.filter((c) => c.id !== comentario.id));
      onComentariosMudaram(post.id, resposta?.meta?.comentarios_count);
    } catch (erro) {
      tratarErro(erro, 'Não foi possível apagar o comentário.');
    }
  }

  return (
    <article className="feed-post">
      <header className="feed-post-header">
        <Link to={`/perfil/${post.usuarioId}`} className="feed-author-avatar" aria-label={`Ver perfil de ${post.nome}`}>
          <img src={post.avatar || avatarPadrao} alt="" />
        </Link>
        <div className="feed-post-autor">
          <div className="feed-post-autor-linha">
            <Link to={`/perfil/${post.usuarioId}`} className="feed-author-link">
              <strong>{post.nome}</strong>
            </Link>
            <span className="feed-post-time">{post.horario}</span>
          </div>
          <small>{post.profissao}{post.servico ? ` • ${post.servico}` : ''}</small>
        </div>

        <div className="feed-post-menu" ref={menuRef}>
          <button
            type="button"
            className="feed-post-menu-btn"
            onClick={() => setMenuAberto((v) => !v)}
            aria-label="Mais opções da publicação"
            aria-haspopup="menu"
            aria-expanded={menuAberto}
            disabled={apagando}
          >
            ···
          </button>
          {menuAberto && (
            <div className="feed-post-menu-lista" role="menu">
              <button type="button" role="menuitem" onClick={() => navigate(`/perfil/${post.usuarioId}`)}>
                {ehMeu ? 'Ver meu perfil' : `Ver perfil de ${post.nome.split(' ')[0]}`}
              </button>
              {ehMeu && (
                <button
                  type="button"
                  role="menuitem"
                  className="feed-post-menu-perigo"
                  onClick={() => { setMenuAberto(false); onApagar(post); }}
                >
                  Apagar publicação
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <p className="feed-post-text">
        {post.texto}
        {post.tags && <><br /><span className="feed-post-tags">{post.tags}</span></>}
      </p>
      {post.imagem && (
        <button type="button" className="foto-clicavel" onClick={() => setFotoAberta(true)} aria-label="Ampliar imagem da publicação">
          <img className="feed-post-image" src={post.imagem} alt="Mídia da publicação" />
        </button>
      )}
      {fotoAberta && (
        <FotoAmpliada src={post.imagem} alt="Mídia da publicação" legenda={post.nome} onClose={() => setFotoAberta(false)} />
      )}
      {darMatchAberto && (
        <DarMatchModal
          pessoa={{ id: post.usuarioId, name: post.nome }}
          modo="match"
          linkPerfil
          onClose={() => setDarMatchAberto(false)}
        />
      )}
      {quemCurtiuAberto && (
        <QuemCurtiu
          postagemId={post.id}
          meuId={usuario?.id}
          onClose={() => setQuemCurtiuAberto(false)}
          onSessaoExpirada={onSessaoExpirada}
        />
      )}
      {post.video && <video className="feed-post-image" src={post.video} controls />}

      <div className="feed-post-contadores">
        {/* só o autor vê quem curtiu; para os outros, só o número */}
        {ehMeu && post.curtidas > 0 ? (
          <button type="button" className="feed-post-ver-curtidas" onClick={() => setQuemCurtiuAberto(true)}>
            {plural(post.curtidas, 'Curtida', 'Curtidas')}
          </button>
        ) : (
          <span>{plural(post.curtidas, 'Curtida', 'Curtidas')}</span>
        )}
        <button type="button" onClick={abrirComentarios}>
          {plural(post.comentarios, 'Comentário', 'Comentários')}
        </button>
      </div>

      <div className="feed-post-acoes">
        <button
          type="button"
          className={`feed-post-acao feed-post-acao--curtir${curtido ? ' ativo' : ''}`}
          onClick={() => onAlternarCurtida(post)}
          aria-pressed={curtido}
        >
          <Icone tipo="curtir" preenchido={curtido} />
          <span>{curtido ? 'Curtido' : 'Curtir'}</span>
        </button>
        <button
          type="button"
          className="feed-post-acao feed-post-acao--combinar"
          // no post dos outros, abre direto a escolha do serviço para dar match (sem sair do Feed)
          onClick={() => (ehMeu ? navigate('/perfil') : setDarMatchAberto(true))}
          title={ehMeu ? 'Ver meu perfil' : `Escolher um serviço de ${post.nome} e dar match`}
        >
          <Icone tipo="raio" />
          <span>Combinar</span>
        </button>
        <button
          type="button"
          className={`feed-post-acao feed-post-acao--comentar${comentariosAbertos ? ' ativo' : ''}`}
          onClick={abrirComentarios}
          aria-expanded={comentariosAbertos}
        >
          <Icone tipo="comentar" />
          <span>Comentar</span>
        </button>
      </div>

      {comentariosAbertos && (
        <section className="feed-comentarios" aria-label="Comentários">
          {comentarios === null && <p className="feed-comentarios-info">Carregando comentários…</p>}
          {comentarios?.length === 0 && <p className="feed-comentarios-info">Seja a primeira pessoa a comentar.</p>}

          {comentarios?.length > 0 && (
            <ul className="feed-comentarios-lista">
              {comentarios.map((c) => (
                <li key={c.id} className="feed-comentario">
                  <Link to={`/perfil/${c.usuario.id}`} className="feed-comentario-avatar" aria-label={`Ver perfil de ${c.usuario.name}`}>
                    <img src={c.usuario.avatar_url || avatarPadrao} alt="" />
                  </Link>
                  <div className="feed-comentario-balao">
                    <Link to={`/perfil/${c.usuario.id}`} className="feed-comentario-nome">{c.usuario.name}</Link>
                    <p>{c.conteudo}</p>
                  </div>
                  {(c.usuario.id === usuario?.id || ehMeu) && (
                    <button
                      type="button"
                      className="feed-comentario-apagar"
                      onClick={() => apagarComentario(c)}
                      aria-label="Apagar comentário"
                      title="Apagar comentário"
                    >
                      <Icone tipo="fechar" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {erroComentarios && <p className="feed-comentarios-erro" role="alert">{erroComentarios}</p>}

          <form className="feed-comentario-form" onSubmit={enviarComentario}>
            <img src={usuario?.avatar_url || avatarPadrao} alt="" className="feed-comentario-avatar" />
            <input
              ref={campoRef}
              type="text"
              value={novoComentario}
              onChange={(e) => setNovoComentario(e.target.value)}
              placeholder="Escreva um comentário…"
              maxLength={500}
              aria-label="Escreva um comentário"
            />
            <button type="submit" disabled={!novoComentario.trim() || enviando} aria-label="Enviar comentário" title="Enviar">
              <Icone tipo="enviar" />
            </button>
          </form>
        </section>
      )}
    </article>
  );
}
