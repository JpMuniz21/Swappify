import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../Modal/Modal';
import FeedPost from '../FeedPost/FeedPost';
import Esqueleto from '../Esqueleto/Esqueleto';
import EstadoVazio from '../EstadoVazio/EstadoVazio';
import ConfirmarAcao from '../ConfirmarAcao/ConfirmarAcao';
import {
  listarPostagens, excluirPostagem, listarMinhasCurtidas, curtirPostagem, descurtirPostagem,
} from '../../services/postagemService';
import { paraPost } from '../../utils/postagens';
import './PublicacoesPerfil.css';

// "Ver postagens" do perfil: as publicações de uma pessoa, com o mesmo card do Feed
// (curtir, comentar e, nas minhas, apagar). Carrega 15 por vez.
export default function PublicacoesPerfil({ usuarioId, nome, usuario, proprio = false, onClose }) {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [minhasCurtidas, setMinhasCurtidas] = useState(() => new Set());
  const [postParaApagar, setPostParaApagar] = useState(null);
  const [apagandoId, setApagandoId] = useState(null);

  useEffect(() => {
    let ativo = true;
    Promise.all([listarPostagens({ usuario: usuarioId }), listarMinhasCurtidas().catch(() => [])])
      .then(([{ postagens, temMais: haMais }, curtidas]) => {
        if (!ativo) return;
        setPosts(postagens.map(paraPost));
        setTemMais(haMais);
        setMinhasCurtidas(new Set(curtidas));
      })
      .catch(() => { if (ativo) setErro('Não foi possível carregar as publicações.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [usuarioId]);

  function sessaoExpirada() {
    navigate('/login', { replace: true });
  }

  function atualizarPost(id, mudancas) {
    setPosts((atual) => atual.map((p) => (p.id === id ? { ...p, ...mudancas } : p)));
  }

  async function carregarMais() {
    setCarregandoMais(true);
    try {
      const { postagens, temMais: haMais } = await listarPostagens({ usuario: usuarioId, pagina: pagina + 1 });
      setPosts((atual) => {
        const ids = new Set(atual.map((p) => p.id));
        return [...atual, ...postagens.map(paraPost).filter((p) => !ids.has(p.id))];
      });
      setPagina(pagina + 1);
      setTemMais(haMais);
    } catch {
      setErro('Não foi possível carregar mais publicações.');
    } finally {
      setCarregandoMais(false);
    }
  }

  // mesmo comportamento do Feed: muda na hora e desfaz se a API falhar
  async function alternarCurtida(post) {
    const curtir = !minhasCurtidas.has(post.id);
    const marcar = (valor) => setMinhasCurtidas((atual) => {
      const novo = new Set(atual);
      if (valor) novo.add(post.id); else novo.delete(post.id);
      return novo;
    });
    marcar(curtir);
    atualizarPost(post.id, { curtidas: Math.max(0, post.curtidas + (curtir ? 1 : -1)) });
    try {
      const resposta = await (curtir ? curtirPostagem(post.id) : descurtirPostagem(post.id));
      if (resposta) atualizarPost(post.id, { curtidas: resposta.curtidas_count });
    } catch (falha) {
      marcar(!curtir);
      atualizarPost(post.id, { curtidas: post.curtidas });
      if (falha.status === 401 || falha.status === 419) sessaoExpirada();
    }
  }

  async function apagar(post) {
    setApagandoId(post.id);
    try {
      await excluirPostagem(post.id);
      setPosts((atual) => atual.filter((p) => p.id !== post.id));
    } catch (falha) {
      if (falha.status === 401 || falha.status === 419) return sessaoExpirada();
      setErro('Não foi possível apagar. Tente novamente.');
    } finally {
      setApagandoId(null);
    }
    return undefined;
  }

  const primeiroNome = nome?.split(' ')[0] ?? '';

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={proprio ? 'Minhas publicações' : `Publicações de ${primeiroNome}`}
      className="publicacoes-perfil-modal"
    >
      <div className="publicacoes-perfil">
        {erro && <p className="publicacoes-perfil-erro" role="alert">{erro}</p>}

        {carregando && <Esqueleto variante="post" quantidade={2} rotulo="Carregando publicações" />}

        {!carregando && !erro && posts.length === 0 && (
          <EstadoVazio
            compacto
            icone="post"
            titulo={proprio ? 'Você ainda não publicou nada' : `${primeiroNome} ainda não publicou nada`}
            texto={proprio ? 'Conte no Feed o que você oferece ou o serviço que procura.' : undefined}
          >
            {proprio && (
              <button type="button" className="estado-vazio-btn" onClick={() => navigate('/feed')}>
                Ir para o Feed
              </button>
            )}
          </EstadoVazio>
        )}

        {posts.map((post) => (
          <FeedPost
            key={post.id}
            post={post}
            usuario={usuario}
            curtido={minhasCurtidas.has(post.id)}
            onAlternarCurtida={alternarCurtida}
            onApagar={setPostParaApagar}
            apagando={apagandoId === post.id}
            onComentariosMudaram={(id, total) => { if (total != null) atualizarPost(id, { comentarios: total }); }}
            onSessaoExpirada={sessaoExpirada}
          />
        ))}

        {!carregando && temMais && (
          <button type="button" className="publicacoes-perfil-mais" onClick={carregarMais} disabled={carregandoMais}>
            {carregandoMais ? 'Carregando…' : 'Carregar mais publicações'}
          </button>
        )}
      </div>

      {postParaApagar && (
        <ConfirmarAcao
          titulo="Apagar publicação?"
          mensagem="Ela deixa de aparecer no feed para todo mundo. Essa ação não pode ser desfeita."
          rotuloConfirmar="Sim, apagar"
          perigo
          onConfirmar={() => {
            const post = postParaApagar;
            setPostParaApagar(null);
            apagar(post);
          }}
          onCancelar={() => setPostParaApagar(null)}
        />
      )}
    </Modal>
  );
}
