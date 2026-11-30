import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import EstadoVazio from '../../components/EstadoVazio/EstadoVazio';
import ConfirmarAcao from '../../components/ConfirmarAcao/ConfirmarAcao';
import FeedPost from '../../components/FeedPost/FeedPost';
import { logout } from '../../services/authService';
import {
  listarPostagens, criarPostagem, excluirPostagem,
  listarMinhasCurtidas, curtirPostagem, descurtirPostagem,
} from '../../services/postagemService';
import { TAMANHO_MAXIMO_ORIGINAL, TEXTO_TAMANHO_MAXIMO } from '../../utils/reduzirImagem';
import './Feed.css';

const INTERESSES = ['Design', 'Marketing', 'Tecnologia', 'Educação', 'Pet'];
const FILTROS = { servico: '', cidade: '', distancia: '', disponibilidade: '', interesses: [] };

function tempoRelativo(data) {
  if (!data) return '';
  const minutos = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
  if (minutos < 1) return 'Agora';
  if (minutos < 60) return `Há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Há ${horas}h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `Há ${dias}d`;
  return new Date(data).toLocaleDateString('pt-BR');
}

// Converte a postagem da API (PostagemResource) para o formato usado pelo card.
// A categoria escolhida no composer é salva em "titulo".
function paraPost(api) {
  return {
    id: api.id,
    usuarioId: api.usuario?.id ?? api.usuario_id,
    nome: api.usuario?.name ?? 'Usuário',
    profissao: api.usuario?.profession ?? '',
    avatar: api.usuario?.avatar_url ?? null,
    horario: tempoRelativo(api.data_publicacao),
    texto: api.conteudo,
    imagem: api.url_anexo || null,
    servico: INTERESSES.includes(api.titulo) ? api.titulo : '',
    curtidas: api.curtidas_count ?? 0,
    comentarios: api.comentarios_count ?? 0,
  };
}

function Icone({ tipo }) {
  const desenhos = {
    foto: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8" cy="8" r="1" /><path d="m3 17 5-5 4 4 4-6 5 7" /></>,
    video: <><rect x="2" y="5" width="14" height="14" rx="2" /><path d="m16 9 6-4v14l-6-4" /></>,
    filtro: <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />,
    direita: <path d="m9 6 6 6-6 6" />,
    pessoa: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{desenhos[tipo]}</svg>;
}

const CHAVE_FILTROS_RECOLHIDOS = 'swappify:filtros-recolhidos';

// sem escolha salva: aberto no computador (como a coluna da direita das redes sociais e os
// filtros de sites de busca) e recolhido no celular/tablet, onde empurraria os posts para baixo.
// 850px é onde os filtros saem da lateral e vão para cima dos posts (ver Feed.css)
function lerFiltrosRecolhidos() {
  try {
    const salvo = localStorage.getItem(CHAVE_FILTROS_RECOLHIDOS);
    if (salvo !== null) return salvo === '1';
  } catch {
    // sem acesso ao armazenamento: usa o padrão pelo tamanho da tela
  }
  return window.matchMedia('(max-width: 850px)').matches;
}

export default function Feed() {
  const navigate = useNavigate();
  const { usuario } = useOutletContext() ?? {};
  const [texto, setTexto] = useState('');
  const [servicoSelecionado, setServicoSelecionado] = useState('');
  const [arquivo, setArquivo] = useState(null);
  const [previa, setPrevia] = useState(null);
  const inputArquivoRef = useRef(null);

  const [posts, setPosts] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [publicando, setPublicando] = useState(false);
  const [filtros, setFiltros] = useState(FILTROS);
  const [aplicados, setAplicados] = useState(FILTROS);
  const [mais, setMais] = useState(false);
  const [aviso, setAviso] = useState('');
  const [filtrosRecolhidos, setFiltrosRecolhidos] = useState(lerFiltrosRecolhidos);

  // a escolha fica salva no navegador, como a da barra lateral
  function alternarFiltros() {
    const novo = !filtrosRecolhidos;
    setFiltrosRecolhidos(novo);
    try {
      localStorage.setItem(CHAVE_FILTROS_RECOLHIDOS, novo ? '1' : '0');
    } catch {
      // sem acesso ao armazenamento: vale só até recarregar a página
    }
  }
  const [postParaApagar, setPostParaApagar] = useState(null);
  const [minhasCurtidas, setMinhasCurtidas] = useState(() => new Set());
  const [apagandoId, setApagandoId] = useState(null);

  useEffect(() => {
    let ativo = true;
    // as curtidas são extras: se falharem, o feed aparece mesmo assim (sem marcar o botão)
    Promise.all([listarPostagens(), listarMinhasCurtidas().catch(() => [])])
      .then(([lista, curtidas]) => {
        if (!ativo) return;
        setPosts(lista.map(paraPost));
        setMinhasCurtidas(new Set(curtidas));
      })
      .catch(() => { if (ativo) setAviso('Não foi possível carregar as publicações.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  function escolherMidia() {
    inputArquivoRef.current?.click();
  }

  function escolherVideo() {
    setAviso('O envio de vídeos estará disponível em breve.');
  }

  function aoEscolherArquivo(e) {
    const escolhido = e.target.files?.[0];
    e.target.value = '';
    if (!escolhido) return;
    if (!/^image\/(jpeg|png|webp)$/.test(escolhido.type)) {
      setAviso('Escolha uma imagem JPG, PNG ou WEBP.');
      return;
    }
    if (escolhido.size > TAMANHO_MAXIMO_ORIGINAL) {
      setAviso(`A imagem deve ter no máximo ${TEXTO_TAMANHO_MAXIMO}.`);
      return;
    }
    removerArquivo();
    setArquivo(escolhido);
    setPrevia(URL.createObjectURL(escolhido));
  }

  function removerArquivo() {
    if (previa) URL.revokeObjectURL(previa);
    setArquivo(null);
    setPrevia(null);
  }

  async function publicar(e) {
    e.preventDefault();
    const conteudo = texto.trim();
    if (!conteudo || publicando) return;

    setPublicando(true);
    try {
      const criada = await criarPostagem({
        titulo: servicoSelecionado || 'Publicação',
        conteudo,
        anexo: arquivo,
      });
      setPosts(atual => [paraPost(criada), ...atual]);
      setTexto('');
      setServicoSelecionado('');
      removerArquivo();
      setAviso('Publicação adicionada com sucesso!');
    } catch (erro) {
      if (erro.status === 401 || erro.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      const primeiroErro = Object.values(erro.errors ?? {})[0]?.[0];
      setAviso(primeiroErro ?? erro.message ?? 'Não foi possível publicar. Tente novamente.');
    } finally {
      setPublicando(false);
    }
  }


  async function apagar(post) {
    setApagandoId(post.id);
    try {
      await excluirPostagem(post.id);
      setPosts(atual => atual.filter(p => p.id !== post.id));
      setAviso('Publicação apagada.');
    } catch (erro) {
      if (erro.status === 401 || erro.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setAviso(erro.status === 403 ? 'Você só pode apagar as suas publicações.' : 'Não foi possível apagar. Tente novamente.');
    } finally {
      setApagandoId(null);
    }
  }

  function sessaoExpirada() {
    navigate('/login', { replace: true });
  }

  function atualizarPost(id, mudancas) {
    setPosts(atual => atual.map(p => (p.id === id ? { ...p, ...mudancas } : p)));
  }

  // Curtir/descurtir: muda na tela na hora e confirma com o total que o servidor devolve.
  async function alternarCurtida(post) {
    const curtir = !minhasCurtidas.has(post.id);
    const marcar = (valor) => setMinhasCurtidas(atual => {
      const novo = new Set(atual);
      if (valor) novo.add(post.id); else novo.delete(post.id);
      return novo;
    });
    marcar(curtir);
    atualizarPost(post.id, { curtidas: Math.max(0, post.curtidas + (curtir ? 1 : -1)) });
    try {
      const resposta = await (curtir ? curtirPostagem(post.id) : descurtirPostagem(post.id));
      if (resposta) atualizarPost(post.id, { curtidas: resposta.curtidas_count });
    } catch (erro) {
      marcar(!curtir);
      atualizarPost(post.id, { curtidas: post.curtidas });
      if (erro.status === 401 || erro.status === 419) return sessaoExpirada();
      setAviso(erro.status === 404 ? 'Essa publicação foi apagada.' : 'Não foi possível curtir agora. Tente novamente.');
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

  const visiveis = posts.filter(post =>
    (!aplicados.servico || post.servico === aplicados.servico) &&
    (!aplicados.cidade || post.cidade === aplicados.cidade) &&
    (!aplicados.distancia || (post.distancia != null && post.distancia <= Number(aplicados.distancia))) &&
    (!aplicados.disponibilidade || post.disponibilidade === aplicados.disponibilidade) &&
    (!aplicados.interesses.length || aplicados.interesses.includes(post.servico))
  );

  const filtrosAtivos = ['servico', 'cidade', 'distancia', 'disponibilidade'].filter(campo => aplicados[campo]).length
    + aplicados.interesses.length;

  return (
    <div className="feed-page">
      <Navbar usuario={usuario} onLogout={sair} onEditProfile={() => navigate('/perfil')} />
      <ComBarraLateral>
      <div className={`feed-layout${filtrosRecolhidos ? ' feed-layout--filtros-recolhidos' : ''}`}>

        <main className="feed-main" aria-label="Publicações">
          <h1 className="feed-sr-only">Feed de serviços</h1>

          <form className="feed-composer" onSubmit={publicar}>
            <label className="feed-sr-only" htmlFor="feed-texto">Faça uma postagem</label>
            <textarea 
              id="feed-texto" 
              placeholder="No que você está pensando ou qual serviço precisa/oferece?" 
              value={texto} 
              onChange={e => setTexto(e.target.value)} 
              rows={3} 
              maxLength={3000} 
            />
                        <input
              ref={inputArquivoRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={aoEscolherArquivo}
              hidden
            />

            {previa && (
              <div className="feed-previa">
                <img src={previa} alt="Pré-visualização da imagem" />
                <button type="button" onClick={removerArquivo} aria-label="Remover imagem">✕</button>
              </div>
            )}

            <div className="feed-composer-actions">
              <div className="feed-composer-buttons">
                <button type="button" onClick={escolherMidia}><Icone tipo="foto" />Foto</button>
                <button type="button" onClick={escolherVideo}><Icone tipo="video" />Vídeo</button>
                
                <select 
                  className="feed-category-select"
                  value={servicoSelecionado} 
                  onChange={e => setServicoSelecionado(e.target.value)}
                >
                  <option value="">Categoria da troca...</option>
                  {INTERESSES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>

              {texto.trim() && (
                <button className="feed-publish" type="submit" disabled={publicando}>
                  {publicando ? 'Publicando…' : 'Publicar'}
                </button>
              )}
            </div>
          </form>

          {aviso && (
            <p className="feed-notice" role="status">
              {aviso}
              <button onClick={() => setAviso('')} aria-label="Fechar aviso">×</button>
            </p>
          )}

          <div className="feed-posts">
            {visiveis.map(post => (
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

            {carregando && <Esqueleto variante="post" quantidade={2} rotulo="Carregando publicações" />}

            {!carregando && !visiveis.length && (posts.length ? (
              <EstadoVazio
                icone="busca"
                titulo="Nenhuma publicação encontrada"
                texto="Nenhum post combina com esses filtros. Tente tirar algum deles."
              >
                <button type="button" className="estado-vazio-btn" onClick={() => { setFiltros(FILTROS); setAplicados(FILTROS); }}>
                  Limpar filtros
                </button>
              </EstadoVazio>
            ) : (
              <EstadoVazio
                icone="post"
                titulo="Ainda não há publicações"
                texto="Que tal fazer a primeira? Conte o que você oferece ou o serviço que está procurando."
              >
                <button type="button" className="estado-vazio-btn" onClick={() => document.getElementById('feed-texto')?.focus()}>
                  Escrever publicação
                </button>
              </EstadoVazio>
            ))}
          </div>
        </main>

        {filtrosRecolhidos ? (
          <aside className="feed-filters feed-filters--recolhido" aria-label="Filtros de publicações">
            <button type="button" className="feed-filtros-abrir" onClick={alternarFiltros} aria-label={`Mostrar filtros${filtrosAtivos ? ` (${filtrosAtivos} ativos)` : ''}`} aria-expanded="false">
              <Icone tipo="filtro" />
              <span className="feed-filtros-abrir-texto">Filtrar</span>
              {filtrosAtivos > 0 && <span className="feed-filtros-contador" aria-hidden="true">{filtrosAtivos}</span>}
            </button>
          </aside>
        ) : (
        <aside className="feed-filters" aria-label="Filtros de publicações">
          <div className="feed-filter-heading">
            <h2>Filtrar</h2>
            <div className="feed-filter-heading-acoes">
              <button onClick={() => { setFiltros(FILTROS); setAplicados(FILTROS); }}>Limpar</button>
              <button type="button" className="feed-filtros-recolher" onClick={alternarFiltros} aria-label="Recolher filtros" data-dica="Recolher filtros" aria-expanded="true">
                <Icone tipo="direita" />
              </button>
            </div>
          </div>
          <form onSubmit={e => { e.preventDefault(); setAplicados({ ...filtros, interesses: [...filtros.interesses] }); }}>
            {[
              ['servico', 'O que você precisa?', 'Qualquer serviço', INTERESSES],
              ['cidade', 'Localização', 'Todas as cidades', ['Fortaleza', 'São Paulo', 'Rio de Janeiro']],
              ['distancia', 'Distância', 'Qualquer distância', ['5', '15', '30', '50']],
              ['disponibilidade', 'Disponibilidade', 'Qualquer dia', ['Durante a semana', 'Fim de semana']],
            ].map(([campo, titulo, placeholder, opcoes]) => (
              <label className="feed-filter-field" key={campo} htmlFor={`feed-${campo}`}>
                {titulo}
                <select id={`feed-${campo}`} value={filtros[campo]} onChange={e => setFiltros({ ...filtros, [campo]: e.target.value })}>
                  <option value="">{placeholder}</option>
                  {opcoes.map(opcao => <option key={opcao} value={opcao}>{campo === 'distancia' ? `Até ${opcao} km` : opcao}</option>)}
                </select>
              </label>
            ))}
            <fieldset className="feed-interests">
              <legend>Interesses em comum</legend>
              {INTERESSES.slice(0, mais ? undefined : 4).map(interesse => (
                <label key={interesse}>
                  <input type="checkbox" checked={filtros.interesses.includes(interesse)} onChange={e => setFiltros({ ...filtros, interesses: e.target.checked ? [...filtros.interesses, interesse] : filtros.interesses.filter(item => item !== interesse) })} />
                  {interesse}
                </label>
              ))}
              <button type="button" onClick={() => setMais(!mais)}>{mais ? 'Ver menos' : 'Ver mais'} ⌄</button>
            </fieldset>
            <button type="submit" className="feed-apply">Aplicar filtros</button>
          </form>
        </aside>
        )}

      </div>
      </ComBarraLateral>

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
    </div>
  );
}