import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { TAMANHO_MAXIMO_ORIGINAL, TEXTO_TAMANHO_MAXIMO } from '../../utils/reduzirImagem';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import Modal from '../../components/Modal/Modal';
import ConfirmarAcao from '../../components/ConfirmarAcao/ConfirmarAcao';
import ServiceSelectModal, { IconeServico } from '../../components/ServiceSelectModal/ServiceSelectModal';
import { consultarPerfil, atualizarPerfil, logout, enviarFotoPerfil } from '../../services/authService';
import {
  listarCategorias, criarServico, excluirServico, adicionarProcurado, removerProcurado,
} from '../../services/servicoService';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import { adicionarFotoPortfolio, editarFotoPortfolio, removerFotoPortfolio } from '../../services/portfolioService';
import AvaliacoesPerfil from '../../components/Avaliacoes/AvaliacoesPerfil';
import PublicacoesPerfil from '../../components/PublicacoesPerfil/PublicacoesPerfil';
import Estrelas from '../../components/Avaliacoes/Estrelas';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import FotoAmpliada from '../../components/FotoAmpliada/FotoAmpliada';
import CompletarPerfil from '../../components/CompletarPerfil/CompletarPerfil';
import './Profile.css';

// dados iniciais do perfil
const DADOS_INICIAIS_FIGMA = {
  name: 'Usuário Exemplo',
  profession: 'Empreendedor',
  location: 'Santa Cantarina',
  bio: '', // texto inicial vazio
  trocasRealizadas: 0,
  isNovo: true,
  avatar_url: avatarPadrao,
};

// campos nulos da API viram '' para os inputs controlados
function limparNulos(objeto) {
  return Object.fromEntries(Object.entries(objeto).map(([chave, valor]) => [chave, valor ?? '']));
}

// formulario de disponibilidade comeca vazio (os exemplos ficam nos placeholders)
const DISPONIBILIDADE_VAZIA = {
  dias: '',
  horarios: '',
  atendimentos: 'Presencial',
  distancia: '',
  mensagem: '',
};

const TEXTO_SOBRE_MIM_PLACEHOLDER =
  'Conte um pouco sobre você, sua experiência e os serviços que oferece para ajudar outros usuários a conhecerem melhor seu perfil.';

// Item do catálogo do ServiceSelectModal → nome da categoria no banco (CategoriaSeeder).
const CATEGORIA_POR_CODIGO = {
  'design-grafico': 'Criatividade',
  'edicao-video': 'Criatividade',
  'marketing-conteudo': 'Criatividade',
  'educacao-aulas': 'Educação',
  'criacao-sites': 'Tecnologia',
  'personal-fitness': 'Saúde e bem-estar',
  'servicos-gerais': 'Serviços gerais',
  'produtos-saude-pets': 'Pets',
  fotografia: 'Criatividade',
  musica: 'Educação',
  idiomas: 'Educação',
  'beleza-estetica': 'Saúde e bem-estar',
  culinaria: 'Outros',
  'suporte-informatica': 'Tecnologia',
  'artesanato-costura': 'Criatividade',
  'textos-revisao': 'Educação',
  personalizado: 'Outros',
};

// Serviço da API (ServicoResource) → formato dos cards do perfil.
// "codigo" guarda o item do catálogo (salvo em "tipo") para o modal marcá-lo como selecionado.
function servicoDaApi(servico) {
  return {
    id: servico.id,
    codigo: servico.tipo,
    titulo: servico.titulo,
    descricao: servico.descricao,
    iconeTipo: servico.tipo,
  };
}

// Foto do portfólio vinda da API → formato dos cards do perfil.
function portfolioDaApi(item) {
  return { id: item.id, titulo: item.titulo, imagem: item.imagem_url };
}

const LIMITE_PORTFOLIO = 12; // mesmo limite do backend
const LIMITE_TITULO_PORTFOLIO = 80;
const PORTFOLIO_POR_PAGINA = 4; // uma fileira por página
const CARD_ADICIONAR = { id: 'adicionar' }; // o "+" ocupa uma vaga na fileira
const FORM_PORTFOLIO_INICIAL = { arquivo: null, preview: '', titulo: '' };

// Devolve a mensagem de erro ou '' se a imagem serve. O tamanho é do ORIGINAL:
// a imagem é reduzida antes do envio e chega bem abaixo do limite do backend (4 MB).
function erroImagemPortfolio(arquivo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) return 'Use uma imagem JPG, PNG ou WEBP.';
  if (arquivo.size > TAMANHO_MAXIMO_ORIGINAL) return `A imagem pode ter no máximo ${TEXTO_TAMANHO_MAXIMO}.`;
  return '';
}

// Item de "O que eu procuro" vindo da API → formato dos cards do perfil.
function procuradoDaApi(item) {
  return {
    id: item.id,
    codigo: item.codigo,
    titulo: item.titulo,
    descricao: item.descricao || '',
    iconeTipo: item.codigo,
  };
}

// Limites iguais aos da API (AccountController@update).
const LIMITE_BIO = 240;
const LIMITE_PROFISSAO = 100;
const LIMITE_LOCAL = 50;

// O texto de exemplo só é exibido na tela; nunca é enviado como bio.
function bioParaApi(texto) {
  const limpo = (texto ?? '').trim();
  return limpo && limpo !== TEXTO_SOBRE_MIM_PLACEHOLDER ? limpo : null;
}

// "Fortaleza, CE" a partir do objeto localizacao da API.
function formatarLocal(localizacao) {
  if (!localizacao) return '';
  return [localizacao.cidade, localizacao.estado].filter(Boolean).join(', ');
}

// Primeira mensagem de erro de validação do Laravel, ou a mensagem geral.
function mensagemDeErro(erro, padrao) {
  return Object.values(erro?.errors ?? {})[0]?.[0] ?? erro?.message ?? padrao;
}

// icone padrao para servicos sem icone conhecido
const ICONE_SERVICO_PADRAO = (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
    <path d="m8.5 8.5 7 7" />
  </svg>
);

// icone do card de servico no perfil: os mesmos do catalogo do ServiceSelectModal
function IconeCardServico({ tipo }) {
  return <IconeServico tipo={tipo} padrao={ICONE_SERVICO_PADRAO} />;
}

export default function Profile() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(DADOS_INICIAIS_FIGMA);

  // servicos selecionados
  const [servicosOferecidos, setServicosOferecidos] = useState([]);
  const [servicosProcurados, setServicosProcurados] = useState([]);
  const [categorias, setCategorias] = useState({}); // { 'Tecnologia': 2, ... }
  const [salvandoServico, setSalvandoServico] = useState(false);
  const [erroServicos, setErroServicos] = useState('');
  const [salvandoProcurado, setSalvandoProcurado] = useState(false);
  const [erroProcurados, setErroProcurados] = useState('');

  // controle dos modais
  const [modalOferecoAberto, setModalOferecoAberto] = useState(false);
  const [modalProcuroAberto, setModalProcuroAberto] = useState(false);
  const [modalEditarPerfilAberto, setModalEditarPerfilAberto] = useState(false);
  const [modalVerTudoTipo, setModalVerTudoTipo] = useState(null); // 'ofereço' ou 'procuro'

  // texto e edicao da bio
  const [bio, setBio] = useState(TEXTO_SOBRE_MIM_PLACEHOLDER);
  const [editandoBio, setEditandoBio] = useState(false);
  const [bioInput, setBioInput] = useState(TEXTO_SOBRE_MIM_PLACEHOLDER);

  // portfolio
  const [portfolio, setPortfolio] = useState([]);
  const [modalPortfolioAberto, setModalPortfolioAberto] = useState(false);
  const [itemAmpliado, setItemAmpliado] = useState(null); // item do portfólio aberto em tamanho grande
  const [modalNovaFotoAberto, setModalNovaFotoAberto] = useState(false);
  const [paginaPortfolio, setPaginaPortfolio] = useState(1);
  const [direcaoPortfolio, setDirecaoPortfolio] = useState('proxima'); // lado da animação ao trocar de página
  const [menuPortfolioId, setMenuPortfolioId] = useState(null); // card com o menu "⋯" aberto (telas de toque)
  const [edicaoPortfolio, setEdicaoPortfolio] = useState(null); // { id, titulo } da foto sendo editada
  const [salvandoEdicaoPortfolio, setSalvandoEdicaoPortfolio] = useState(false);
  const [erroEdicaoPortfolio, setErroEdicaoPortfolio] = useState('');
  const [exclusaoPortfolio, setExclusaoPortfolio] = useState(null); // item aguardando confirmação para excluir
  const [exclusaoServico, setExclusaoServico] = useState(null); // serviço oferecido aguardando confirmação
  const [formPortfolio, setFormPortfolio] = useState(FORM_PORTFOLIO_INICIAL);
  const [enviandoPortfolio, setEnviandoPortfolio] = useState(false);
  const [erroPortfolio, setErroPortfolio] = useState('');

  // resumo das avaliações recebidas ({ media, total }), vindo da seção de avaliações
  const [resumoAvaliacoes, setResumoAvaliacoes] = useState(null);
  const [publicacoesAbertas, setPublicacoesAbertas] = useState(false);

  // disponibilidade e modo de edicao
  const [disponibilidadePreenchida, setDisponibilidadePreenchida] = useState(false);
  const [modoEdicaoDisponibilidade, setModoEdicaoDisponibilidade] = useState(false);
  const [disponibilidade, setDisponibilidade] = useState(DISPONIBILIDADE_VAZIA);
  const [formDisponibilidade, setFormDisponibilidade] = useState(DISPONIBILIDADE_VAZIA);
  const [salvandoDisponibilidade, setSalvandoDisponibilidade] = useState(false);
  const [erroDisponibilidade, setErroDisponibilidade] = useState('');
  const [destacandoDisponibilidade, setDestacandoDisponibilidade] = useState(false);
  const disponibilidadeRef = useRef(null);

   const [formPerfil, setFormPerfil] = useState({
    name: DADOS_INICIAIS_FIGMA.name,
    profession: DADOS_INICIAIS_FIGMA.profession,
    cidade: '',
    estado: '',
    bairro: '',
    bio: '',
  });

  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState('');
  const [erroBio, setErroBio] = useState('');

  // foto de perfil
  const inputFotoRef = useRef(null);
  const [avatarAmpliado, setAvatarAmpliado] = useState(false);
  const temFotoPropria = Boolean(usuario.avatar_url) && usuario.avatar_url !== avatarPadrao;
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState('');

  async function handleEscolherFoto(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      setErroFoto('Use uma imagem JPG, PNG ou WEBP.');
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_ORIGINAL) {
      setErroFoto(`A imagem pode ter no máximo ${TEXTO_TAMANHO_MAXIMO}.`);
      return;
    }
    setErroFoto('');
    setEnviandoFoto(true);
    try {
      const resposta = await enviarFotoPerfil(arquivo);
      setUsuario((prev) => ({ ...prev, avatar_url: resposta.data.avatar_url || prev.avatar_url }));
    } catch (erro) {
      setErroFoto(mensagemDeErro(erro, 'Não foi possível enviar a foto.'));
    } finally {
      setEnviandoFoto(false);
    }
  }

  // enquanto os dados chegam, o esqueleto aparece no lugar dos dados de exemplo ("Usuário Exemplo"…)
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  // navbar e barra lateral: enquanto o perfil carrega, usam o usuário já carregado no login
  // (o estado do perfil começa com dados de exemplo)
  const { usuario: usuarioDoLogin } = useOutletContext() ?? {};

  useEffect(() => {
    let ativo = true;

    consultarPerfil()
      .then((resposta) => {
        if (!ativo) return;
        const dadosApi = resposta?.data;
        if (dadosApi) {
          const bioApi = dadosApi.bio || TEXTO_SOBRE_MIM_PLACEHOLDER;
          setUsuario((antigo) => ({
            ...antigo,
            ...dadosApi,
            name: dadosApi.name || antigo.name,
            profession: dadosApi.profession || antigo.profession,
            bio: bioApi,
            location: formatarLocal(dadosApi.localizacao),
            avatar_url: dadosApi.avatar_url || antigo.avatar_url,
            // agendamentos concluídos (calculado no backend)
            trocasRealizadas: dadosApi.trocas_realizadas ?? antigo.trocasRealizadas,
          }));

          setBio(bioApi);
          setBioInput(dadosApi.bio || '');

          setFormPerfil({
            name: dadosApi.name || DADOS_INICIAIS_FIGMA.name,
            profession: dadosApi.profession || '',
            cidade: dadosApi.localizacao?.cidade || '',
            estado: dadosApi.localizacao?.estado || '',
            bairro: dadosApi.localizacao?.bairro || '',
            bio: dadosApi.bio || '',
          });

          // servicos cadastrados do usuario
          if (Array.isArray(dadosApi.servicos)) {
            setServicosOferecidos(dadosApi.servicos.map(servicoDaApi));
          }
          if (Array.isArray(dadosApi.servicos_procurados)) {
            setServicosProcurados(dadosApi.servicos_procurados.map(procuradoDaApi));
          }
          if (dadosApi.disponibilidade) {
            setDisponibilidade({ ...DISPONIBILIDADE_VAZIA, ...limparNulos(dadosApi.disponibilidade) });
            setDisponibilidadePreenchida(true);
          }
          if (Array.isArray(dadosApi.portfolio)) {
            setPortfolio(dadosApi.portfolio.map(portfolioDaApi));
          }
        }
      })
      .catch(() => {
        // fallback offline
      })
      .finally(() => {
        if (ativo) setCarregandoPerfil(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  // categorias para cadastrar os serviços oferecidos com o categoria_id certo
  useEffect(() => {
    let ativo = true;
    listarCategorias()
      .then((lista) => {
        if (ativo) setCategorias(Object.fromEntries(lista.map((c) => [c.nome, c.id])));
      })
      .catch(() => { /* o erro aparece ao tentar salvar um serviço */ });
    return () => { ativo = false; };
  }, []);

  // logout do usuario
  async function handleLogout() {
    try {
      await logout();
    } catch {
      // ignora falhas de rede no logout
    } finally {
      navigate('/login', { replace: true });
    }
  }

  // alteracao do texto sobre mim
  function handleCliqueAlterarBio() {
    // Começa vazio quando ainda não há bio (o texto de exemplo fica só como placeholder).
    setBioInput(bio === TEXTO_SOBRE_MIM_PLACEHOLDER ? '' : bio);
    setErroBio('');
    setEditandoBio(true);
  }

  function handleCancelarEdicaoBio() {
    setErroBio('');
    setEditandoBio(false);
  }

  // Aplica na tela os dados que a API confirmou.
  function aplicarPerfilSalvo(dados) {
    const bioSalva = dados.bio || TEXTO_SOBRE_MIM_PLACEHOLDER;
    setUsuario((prev) => ({
      ...prev,
      name: dados.name,
      profession: dados.profession || '',
      location: formatarLocal(dados.localizacao),
      bio: bioSalva,
    }));
    setBio(bioSalva);
    setBioInput(dados.bio || '');
    setFormPerfil({
      name: dados.name,
      profession: dados.profession || '',
      cidade: dados.localizacao?.cidade || '',
      estado: dados.localizacao?.estado || '',
      bairro: dados.localizacao?.bairro || '',
      bio: dados.bio || '',
    });
  }

  async function handleSalvarBio() {
    setErroBio('');
    try {
      const resposta = await atualizarPerfil({ bio: bioParaApi(bioInput) });
      aplicarPerfilSalvo(resposta.data);
      setEditandoBio(false);
    } catch (erro) {
      setErroBio(mensagemDeErro(erro, 'Não foi possível salvar. Tente novamente.'));
    }
  }

  function abrirEdicaoPerfil() {
    setErroPerfil('');
    setModalEditarPerfilAberto(true);
  }

  // edicao do perfil geral
  async function handleSalvarPerfil(e) {
    e.preventDefault();
    setErroPerfil('');

    const { cidade, estado, bairro } = formPerfil;
    const camposLocal = [cidade, estado, bairro].map((v) => v.trim());
    const algumLocal = camposLocal.some(Boolean);
    if (algumLocal && !camposLocal.every(Boolean)) {
      setErroPerfil('Para salvar a localização, preencha cidade, estado e bairro (ou deixe os três em branco).');
      return;
    }

    setSalvandoPerfil(true);
    try {
      const resposta = await atualizarPerfil({
        name: formPerfil.name.trim(),
        profession: formPerfil.profession.trim() || null,
        bio: bioParaApi(formPerfil.bio),
        localizacao: algumLocal
          ? { cidade: camposLocal[0], estado: camposLocal[1], bairro: camposLocal[2] }
          : null,
      });
      aplicarPerfilSalvo(resposta.data);
      setModalEditarPerfilAberto(false);
    } catch (erro) {
      setErroPerfil(mensagemDeErro(erro, 'Não foi possível salvar o perfil. Tente novamente.'));
    } finally {
      setSalvandoPerfil(false);
    }
  }

  // fotos do portfolio
  function fecharNovaFoto() {
    if (formPortfolio.preview) URL.revokeObjectURL(formPortfolio.preview);
    setFormPortfolio(FORM_PORTFOLIO_INICIAL);
    setErroPortfolio('');
    setModalNovaFotoAberto(false);
  }

  function handleAdicionarFotoPortfolio() {
    if (portfolio.length >= LIMITE_PORTFOLIO) {
      setErroPortfolio(`Seu portfólio pode ter no máximo ${LIMITE_PORTFOLIO} itens.`);
      setModalPortfolioAberto(true);
      return;
    }
    setErroPortfolio('');
    setModalNovaFotoAberto(true);
  }

  function handleEscolherFotoPortfolio(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    const erro = erroImagemPortfolio(arquivo);
    setErroPortfolio(erro);
    if (erro) return;
    setFormPortfolio((prev) => {
      if (prev.preview) URL.revokeObjectURL(prev.preview);
      return { ...prev, arquivo, preview: URL.createObjectURL(arquivo) };
    });
  }

  async function handleSalvarFotoPortfolio(e) {
    e.preventDefault();
    const titulo = formPortfolio.titulo.trim();
    if (!formPortfolio.arquivo || !titulo) {
      setErroPortfolio('Escolha uma imagem e dê um título.');
      return;
    }
    setEnviandoPortfolio(true);
    try {
      const resposta = await adicionarFotoPortfolio(formPortfolio.arquivo, titulo);
      setPortfolio((prev) => [...prev, portfolioDaApi(resposta.data)]);
      setDirecaoPortfolio('proxima');
      setPaginaPortfolio(Infinity); // vai para a última página, onde a foto nova aparece
      fecharNovaFoto();
    } catch (erro) {
      setErroPortfolio(mensagemDeErro(erro, 'Não foi possível adicionar o item.'));
    } finally {
      setEnviandoPortfolio(false);
    }
  }

  function handleAbrirEdicaoPortfolio(item) {
    setMenuPortfolioId(null);
    setErroEdicaoPortfolio('');
    // arquivo/preview só existem se a pessoa escolher uma imagem nova
    setEdicaoPortfolio({ id: item.id, titulo: item.titulo, imagemAtual: item.imagem, arquivo: null, preview: '' });
  }

  function fecharEdicaoPortfolio() {
    if (edicaoPortfolio?.preview) URL.revokeObjectURL(edicaoPortfolio.preview);
    setEdicaoPortfolio(null);
  }

  function handleTrocarImagemEdicao(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    const erro = erroImagemPortfolio(arquivo);
    setErroEdicaoPortfolio(erro);
    if (erro) return;
    setEdicaoPortfolio((prev) => {
      if (prev.preview) URL.revokeObjectURL(prev.preview);
      return { ...prev, arquivo, preview: URL.createObjectURL(arquivo) };
    });
  }

  async function handleSalvarEdicaoPortfolio(e) {
    e.preventDefault();
    const titulo = edicaoPortfolio.titulo.trim();
    if (!titulo) {
      setErroEdicaoPortfolio('Dê um título para o item.');
      return;
    }
    setSalvandoEdicaoPortfolio(true);
    try {
      const resposta = await editarFotoPortfolio(edicaoPortfolio.id, titulo, edicaoPortfolio.arquivo);
      const atualizado = portfolioDaApi(resposta.data);
      setPortfolio((prev) => prev.map((p) => (p.id === atualizado.id ? atualizado : p)));
      fecharEdicaoPortfolio();
    } catch (erro) {
      setErroEdicaoPortfolio(mensagemDeErro(erro, 'Não foi possível salvar as alterações.'));
    } finally {
      setSalvandoEdicaoPortfolio(false);
    }
  }

  // pede confirmação na janela do próprio site (ConfirmarAcao), não no window.confirm
  function handleRemoverFotoPortfolio(item) {
    setMenuPortfolioId(null);
    setExclusaoPortfolio(item);
  }

  async function confirmarRemocaoPortfolio() {
    const { id } = exclusaoPortfolio;
    setExclusaoPortfolio(null);
    setErroPortfolio('');
    try {
      await removerFotoPortfolio(id);
      setPortfolio((prev) => prev.filter((p) => p.id !== id));
    } catch (erro) {
      setErroPortfolio(mensagemDeErro(erro, 'Não foi possível excluir o item.'));
    }
  }

  // controle de disponibilidade
  function handleAbrirEdicaoDisponibilidade() {
    setFormDisponibilidade({ ...disponibilidade });
    setErroDisponibilidade('');
    setModoEdicaoDisponibilidade(true);
  }

  // A disponibilidade fica mais abaixo no perfil. O atalho do cartão leva a pessoa
  // até o formulário e dá um destaque visual para deixar claro que ele foi aberto.
  function abrirDisponibilidadePeloCartao() {
    handleAbrirEdicaoDisponibilidade();
    disponibilidadeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setDestacandoDisponibilidade(true);
    window.setTimeout(() => setDestacandoDisponibilidade(false), 1200);
  }

  function handleCancelarEdicaoDisponibilidade() {
    setFormDisponibilidade({ ...disponibilidade });
    setModoEdicaoDisponibilidade(false);
  }

  // salva na API (PATCH /me { disponibilidade }); distância e mensagem são opcionais
  async function handleSalvarDisponibilidade() {
    const dados = {
      dias: formDisponibilidade.dias.trim(),
      horarios: formDisponibilidade.horarios.trim(),
      atendimentos: formDisponibilidade.atendimentos,
      distancia: formDisponibilidade.distancia.trim() || null,
      mensagem: formDisponibilidade.mensagem.trim() || null,
    };
    if (!dados.dias || !dados.horarios) {
      setErroDisponibilidade('Preencha os dias e os horários disponíveis.');
      return;
    }
    setErroDisponibilidade('');
    setSalvandoDisponibilidade(true);
    try {
      const resposta = await atualizarPerfil({ disponibilidade: dados });
      setDisponibilidade({ ...DISPONIBILIDADE_VAZIA, ...limparNulos(resposta?.data?.disponibilidade ?? dados) });
      setDisponibilidadePreenchida(true);
      setModoEdicaoDisponibilidade(false);
    } catch (erro) {
      setErroDisponibilidade(mensagemDeErro(erro, 'Não foi possível salvar a disponibilidade.'));
    } finally {
      setSalvandoDisponibilidade(false);
    }
  }

  // Serviços oferecidos são salvos na API (POST/DELETE /servicos): é com eles que
  // as outras pessoas dão "curtir" na tela de Match.
  async function salvarServicoOferecido(servico) {
    if (salvandoServico) return;
    if (servicosOferecidos.length >= 5) {
      setErroServicos('Você pode oferecer no máximo 5 serviços.');
      return;
    }
    const codigo = servico.acaoEspecial ? 'personalizado' : (servico.codigo ?? servico.id);
    const categoriaId = categorias[CATEGORIA_POR_CODIGO[codigo] ?? 'Outros'] ?? categorias.Outros;
    if (!categoriaId) {
      setErroServicos('Não foi possível carregar as categorias. Recarregue a página e tente de novo.');
      return;
    }

    setSalvandoServico(true);
    setErroServicos('');
    try {
      const criado = await criarServico({
        titulo: servico.titulo.trim().slice(0, 50),
        descricao: (servico.descricao || servico.titulo).trim().slice(0, 150),
        tipo: String(codigo).startsWith('custom-') ? 'personalizado' : codigo,
        categoria_id: categoriaId,
      });
      setServicosOferecidos((prev) => [...prev, servicoDaApi(criado)]);
    } catch (erro) {
      setErroServicos(mensagemDeErro(erro, 'Não foi possível salvar o serviço.'));
    } finally {
      setSalvandoServico(false);
    }
  }

  // pede confirmação na janela do site; a exclusão de fato fica em confirmarRemocaoServico
  function removerServicoOferecido(existente) {
    if (salvandoServico) return;
    setExclusaoServico(existente);
  }

  async function confirmarRemocaoServico() {
    const existente = exclusaoServico;
    setExclusaoServico(null);
    setSalvandoServico(true);
    setErroServicos('');
    try {
      await excluirServico(existente.id);
      setServicosOferecidos((prev) => prev.filter((s) => s.id !== existente.id));
    } catch (erro) {
      setErroServicos(mensagemDeErro(erro, 'Não foi possível remover o serviço.'));
    } finally {
      setSalvandoServico(false);
    }
  }

  // selecao de servicos oferecidos (vem do catálogo do modal ou de um card já salvo)
  function handleToggleOferecido(servico) {
    const existente = servicosOferecidos.find(
      (s) => s.id === servico.id || (s.codigo && s.codigo === servico.id)
    );
    if (existente) {
      removerServicoOferecido(existente);
    } else {
      salvarServicoOferecido(servico);
    }
  }

  // selecao de servicos procurados
  // "O que eu procuro" é salvo na API (/me/procurados), igual ao "O que ofereço".
  async function salvarProcurado(servico) {
    if (salvandoProcurado) return;
    if (servicosProcurados.length >= 5) {
      setErroProcurados('Você pode procurar no máximo 5 serviços.');
      return;
    }
    const codigoBruto = servico.codigo ?? servico.id;
    const codigo = String(codigoBruto).startsWith('custom-') ? 'personalizado' : codigoBruto;

    setSalvandoProcurado(true);
    setErroProcurados('');
    try {
      const criado = await adicionarProcurado({
        titulo: servico.titulo.trim().slice(0, 50),
        descricao: (servico.descricao || '').trim().slice(0, 150) || null,
        codigo,
      });
      setServicosProcurados((prev) => [...prev, procuradoDaApi(criado)]);
    } catch (erro) {
      setErroProcurados(mensagemDeErro(erro, 'Não foi possível salvar.'));
    } finally {
      setSalvandoProcurado(false);
    }
  }

  async function excluirProcurado(existente) {
    if (salvandoProcurado) return;
    setSalvandoProcurado(true);
    setErroProcurados('');
    try {
      await removerProcurado(existente.id);
      setServicosProcurados((prev) => prev.filter((s) => s.id !== existente.id));
    } catch (erro) {
      setErroProcurados(mensagemDeErro(erro, 'Não foi possível remover.'));
    } finally {
      setSalvandoProcurado(false);
    }
  }

  // vem do catálogo do modal (id = código do catálogo) ou de um card já salvo (id do banco)
  function handleToggleProcurado(servico) {
    const existente = servicosProcurados.find(
      (s) => s.id === servico.id || (s.codigo && s.codigo !== 'personalizado' && s.codigo === servico.id)
    );
    if (existente) {
      excluirProcurado(existente);
    } else {
      salvarProcurado(servico);
    }
  }

  function handleAdicionarPersonalizadoOferecido(novoServico) {
    salvarServicoOferecido({ ...novoServico, codigo: 'personalizado' });
  }

  function handleAdicionarPersonalizadoProcurado(novoServico) {
    salvarProcurado({ ...novoServico, codigo: 'personalizado' });
  }

  // menu "⋯" do card fecha ao tocar fora dele (os cliques dentro param no próprio card)
  useEffect(() => {
    if (menuPortfolioId === null) return undefined;
    const fechar = () => setMenuPortfolioId(null);
    document.addEventListener('click', fechar);
    return () => document.removeEventListener('click', fechar);
  }, [menuPortfolioId]);

  // paginacao do portfolio: 4 cards por pagina, contando o "+" enquanto houver vaga
  const cardsPortfolio = portfolio.length < LIMITE_PORTFOLIO ? [...portfolio, CARD_ADICIONAR] : portfolio;
  const totalPaginasPortfolio = Math.max(1, Math.ceil(cardsPortfolio.length / PORTFOLIO_POR_PAGINA));
  // limita aqui (e não no estado) para a página continuar válida depois de excluir fotos
  const paginaAtualPortfolio = Math.min(paginaPortfolio, totalPaginasPortfolio);
  const cardsPaginaPortfolio = cardsPortfolio.slice(
    (paginaAtualPortfolio - 1) * PORTFOLIO_POR_PAGINA,
    paginaAtualPortfolio * PORTFOLIO_POR_PAGINA,
  );

  function irParaPaginaPortfolio(numero) {
    if (numero === paginaAtualPortfolio) return;
    setMenuPortfolioId(null);
    setDirecaoPortfolio(numero > paginaAtualPortfolio ? 'proxima' : 'anterior');
    setPaginaPortfolio(numero);
  }

  return (
    <div className="perfil-pagina">
      {/* barra de navegacao superior */}
      <Navbar
        usuario={carregandoPerfil ? usuarioDoLogin : usuario}
        onLogout={handleLogout}
        onEditProfile={abrirEdicaoPerfil}
      />
      <ComBarraLateral usuario={carregandoPerfil ? usuarioDoLogin : usuario}>

      {/* conteudo principal */}
      <main className="perfil-main">
        <div className="perfil-conteudo">
          {/* só depois de carregar: antes ele calculava o progresso com os dados de exemplo (0/4) */}
          {!carregandoPerfil && (
            <CompletarPerfil
              usuario={{
                ...usuario,
                servicos: servicosOferecidos,
                disponibilidade: disponibilidadePreenchida ? disponibilidade : null,
                localizacao: { cidade: formPerfil.cidade },
              }}
              fotoPreenchida={temFotoPropria}
              onCompletar={{
                foto: () => inputFotoRef.current?.click(),
                servico: () => setModalOferecoAberto(true),
                disponibilidade: abrirDisponibilidadePeloCartao,
                cidade: abrirEdicaoPerfil,
              }}
            />
          )}
        <section className="perfil-card-container" aria-label="Perfil do Usuário">
          {carregandoPerfil && <Esqueleto variante="perfil" quantidade={1} rotulo="Carregando seu perfil" />}
          <div className="perfil-dados" hidden={carregandoPerfil}>
          {/* cabecalho do perfil */}
          <div className="perfil-topo">
            {/* coluna do usuario */}
            <div className="perfil-usuario-col">
              <div className="perfil-avatar-wrapper">
                {usuario.isNovo && <span className="perfil-badge-novo">Novo</span>}
                {/* com foto: clicar amplia (a câmera troca); sem foto: clicar já escolhe uma */}
                <button
                  type="button"
                  className={`perfil-avatar-botao${temFotoPropria ? ' perfil-avatar-botao--ampliar' : ''}`}
                  onClick={() => (temFotoPropria ? setAvatarAmpliado(true) : inputFotoRef.current?.click())}
                  disabled={enviandoFoto}
                  aria-label={temFotoPropria ? 'Ampliar foto de perfil' : 'Adicionar foto de perfil'}
                >
                  <img
                    src={usuario.avatar_url || avatarPadrao}
                    alt={`Foto de ${usuario.name}`}
                    className="perfil-avatar-foto"
                  />
                  {(!temFotoPropria || enviandoFoto) && (
                    <span className="perfil-avatar-trocar">
                      {enviandoFoto ? 'Enviando...' : 'Adicionar foto'}
                    </span>
                  )}
                </button>
                {temFotoPropria && (
                  <button
                    type="button"
                    className="perfil-avatar-camera"
                    onClick={() => inputFotoRef.current?.click()}
                    disabled={enviandoFoto}
                    aria-label="Trocar foto de perfil"
                    title="Trocar foto"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                  </button>
                )}
                {avatarAmpliado && (
                  <FotoAmpliada
                    src={usuario.avatar_url}
                    alt={`Foto de ${usuario.name}`}
                    legenda={usuario.name}
                    onClose={() => setAvatarAmpliado(false)}
                  />
                )}
                <input
                  ref={inputFotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleEscolherFoto}
                  hidden
                />
                            </div>
              {erroFoto && <p className="perfil-erro" role="alert">{erroFoto}</p>}

              <h1 className="perfil-nome-usuario">{usuario.name}</h1>
              <p className="perfil-subtitulo">
                {[usuario.profession, usuario.location].filter(Boolean).join(' | ')}
              </p>

              {/* estrelas de avaliacao (média das avaliações recebidas) */}
              <div className="perfil-avaliacao-estrelas">
                <Estrelas nota={resumoAvaliacoes?.media ?? 0} tamanho={18} />
                <span className="perfil-nota-texto">
                  {resumoAvaliacoes?.total
                    ? resumoAvaliacoes.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })
                    : 'Sem avaliações'}
                </span>
              </div>

              <button
                type="button"
                className="perfil-btn-editar-perfil"
                onClick={abrirEdicaoPerfil}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Editar perfil
              </button>
              <button
                type="button"
                className="perfil-btn-publicacoes"
                onClick={() => setPublicacoesAbertas(true)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M7 8h10M7 12h10M7 16h6" />
                </svg>
                Ver minhas publicações
              </button>
            </div>

            {/* metricas e sobre mim */}
            <div className="perfil-detalhes-col">
              {/* metricas gerais */}
              <div className="perfil-metricas-card">
                <div className="perfil-metrica-item">
                  <div className="perfil-metrica-valor-wrapper">
                    <span className="perfil-metrica-estrela-amarela" aria-hidden="true">★</span>
                    <span className="perfil-metrica-valor">
                      {resumoAvaliacoes?.total
                        ? resumoAvaliacoes.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })
                        : '–'}
                    </span>
                  </div>
                  <span className="perfil-metrica-rotulo">
                    ({resumoAvaliacoes?.total ?? 0} {resumoAvaliacoes?.total === 1 ? 'avaliação' : 'avaliações'})
                  </span>
                </div>

                <div className="perfil-metrica-item">
                  <span className="perfil-metrica-valor">{usuario.trocasRealizadas}</span>
                  <span className="perfil-metrica-rotulo">Trocas realizadas</span>
                </div>

                <div className="perfil-metrica-item">
                  {/* dos encontros que terminaram, % concluídos (– enquanto não houver nenhum) */}
                  <span className="perfil-metrica-valor">{usuario.taxa_conclusao != null ? `${usuario.taxa_conclusao}%` : '–'}</span>
                  <span className="perfil-metrica-rotulo">Taxa de conclusão</span>
                </div>
              </div>

              {/* sobre mim */}
              <div className="perfil-sobre-card">
                <div className="perfil-sobre-card-header">
                  <h2 className="perfil-sobre-titulo">Sobre mim</h2>
                  {!editandoBio && (
                    <button
                      type="button"
                      className="perfil-sobre-alterar-btn"
                      onClick={handleCliqueAlterarBio}
                      title="Alterar texto Sobre mim"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                      Alterar
                    </button>
                  )}
                </div>

                {editandoBio ? (
                  <div className="perfil-sobre-edicao-wrapper">
                    <textarea
                      className="perfil-sobre-textarea"
                      value={bioInput}
                      onChange={(e) => setBioInput(e.target.value)}
                      placeholder={TEXTO_SOBRE_MIM_PLACEHOLDER}
                      rows={4}
                      maxLength={LIMITE_BIO}
                      autoFocus
                    />
                    <p className="perfil-contador-caracteres">{bioInput.length}/{LIMITE_BIO}</p>
                    {erroBio && <p className="perfil-erro" role="alert">{erroBio}</p>}
                    <div className="perfil-sobre-acoes-edicao">
                      <button
                        type="button"
                        className="perfil-sobre-btn-cancelar"
                        onClick={handleCancelarEdicaoBio}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="perfil-sobre-btn-salvar"
                        onClick={handleSalvarBio}
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                ) : (
                  <p
                    className={`perfil-sobre-texto ${bio === TEXTO_SOBRE_MIM_PLACEHOLDER ? 'placeholder' : ''}`}
                    onClick={handleCliqueAlterarBio}
                    style={{ cursor: 'pointer' }}
                    title="Clique para alterar"
                  >
                    {bio}
                  </p>
                )}
              </div>

            </div>
          </div>

          {/* secao o que ofereco */}
          <section className="perfil-oferecimento-secao" aria-label="O que ofereço">
            <div className="perfil-oferecimento-header">
              <h2
                className="perfil-oferecimento-titulo"
                style={{ cursor: 'pointer' }}
                onClick={() => setModalOferecoAberto(true)}
              >
                O que ofereço
              </h2>
              <button
                type="button"
                className="perfil-oferecimento-ver-tudo"
                onClick={() => setModalVerTudoTipo('ofereço')}
              >
                Ver tudo
              </button>
            </div>

            {erroServicos && <p className="perfil-erro" role="alert">{erroServicos}</p>}
            {salvandoServico && <p className="perfil-contador-caracteres" role="status">Salvando…</p>}

            {servicosOferecidos.length === 0 ? (
              /* estado vazio */
              <div
                className="perfil-secao-vazia"
                onClick={() => setModalOferecoAberto(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setModalOferecoAberto(true)}
                title="Clique para selecionar o que você oferece"
              >
                <div className="perfil-vazia-btn-plus" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <p className="perfil-vazia-texto">
                  Adicione aqui os serviços, habilidades ou conhecimentos que você pode oferecer em troca para outros usuários.
                </p>
              </div>
            ) : (
              /* grade de servicos selecionados */
              <div className="perfil-servicos-grade">
                {servicosOferecidos.map((servico) => (
                  <div
                    key={servico.id}
                    className="servico-card"
                    onClick={() => setModalOferecoAberto(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setModalOferecoAberto(true)}
                    title={`${servico.titulo} - Clique para alterar`}
                  >
                    <div className="servico-card-icone-wrapper">
                      <IconeCardServico tipo={servico.iconeTipo || servico.id} />
                    </div>
                    <p className="servico-card-texto">{servico.titulo}</p>
                  </div>
                ))}

                <button
                  type="button"
                  className="servico-card-adicionar"
                  onClick={() => setModalOferecoAberto(true)}
                  aria-label="Adicionar mais serviços oferecidos"
                  title="Adicionar serviço"
                >
                  <div className="servico-adicionar-circulo">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </div>
                </button>
              </div>
            )}
          </section>

          {/* secao o que procuro */}
          <section className="perfil-oferecimento-secao perfil-secao-divisor" aria-label="O que procuro">
            <div className="perfil-oferecimento-header">
              <h2
                className="perfil-oferecimento-titulo"
                style={{ cursor: 'pointer' }}
                onClick={() => setModalProcuroAberto(true)}
              >
                O que procuro
              </h2>
              <button
                type="button"
                className="perfil-oferecimento-ver-tudo"
                onClick={() => setModalVerTudoTipo('procuro')}
              >
                Ver tudo
              </button>
            </div>

            {erroProcurados && <p className="perfil-erro" role="alert">{erroProcurados}</p>}
            {salvandoProcurado && <p className="perfil-contador-caracteres" role="status">Salvando…</p>}

            {servicosProcurados.length === 0 ? (
              /* estado vazio */
              <div
                className="perfil-secao-vazia"
                onClick={() => setModalProcuroAberto(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setModalProcuroAberto(true)}
                title="Clique para selecionar o que você procura"
              >
                <div className="perfil-vazia-btn-plus" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </div>
                <p className="perfil-vazia-texto">
                  Adicione aqui os serviços, habilidades ou conhecimentos que você procura ou tem interesse em receber em troca.
                </p>
              </div>
            ) : (
              /* grade de servicos selecionados */
              <div className="perfil-servicos-grade">
                {servicosProcurados.map((servico) => (
                  <div
                    key={servico.id}
                    className="servico-card"
                    onClick={() => setModalProcuroAberto(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && setModalProcuroAberto(true)}
                    title={`${servico.titulo} - Clique para alterar`}
                  >
                    <div className="servico-card-icone-wrapper">
                      <IconeCardServico tipo={servico.iconeTipo || servico.id} />
                    </div>
                    <p className="servico-card-texto">{servico.titulo}</p>
                  </div>
                ))}

                <button
                  type="button"
                  className="servico-card-adicionar"
                  onClick={() => setModalProcuroAberto(true)}
                  aria-label="Adicionar mais serviços procurados"
                  title="Adicionar serviço"
                >
                  <div className="servico-adicionar-circulo">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </div>
                </button>
              </div>
            )}
          </section>

          {/* secao portfolio */}
          <section className="perfil-portfolio-secao" aria-label="Portfólio">
            <div className="perfil-portfolio-header">
              <h2 className="perfil-portfolio-titulo">Portfólio</h2>
              <button
                type="button"
                className="perfil-portfolio-ver-tudo"
                onClick={() => setModalPortfolioAberto(true)}
              >
                Ver tudo
              </button>
            </div>

            {portfolio.length === 0 ? (
              /* estado vazio */
              <div className="perfil-portfolio-conteudo">
                <button
                  type="button"
                  className="perfil-portfolio-card-vazio"
                  onClick={handleAdicionarFotoPortfolio}
                  title="Clique para adicionar um item ao portfólio"
                  aria-label="Adicionar item ao portfólio"
                >
                  <div className="perfil-portfolio-circulo-plus">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </div>
                </button>
                <p className="perfil-portfolio-texto-ajuda">
                  Adicione aqui fotos, projetos ou trabalhos realizados para mostrar sua experiência e transmitir mais confiança no seu perfil.
                </p>
              </div>
            ) : (
              /* fotos do portfolio */
              <>
                {/* key muda a cada página: o React recria a fileira e a animação roda de novo */}
                <div
                  key={paginaAtualPortfolio}
                  className={`perfil-portfolio-grade perfil-portfolio-entrando-${direcaoPortfolio}`}
                >
                  {cardsPaginaPortfolio.map((item) => (item === CARD_ADICIONAR ? (
                    <button
                      key={item.id}
                      type="button"
                      className="perfil-portfolio-card-vazio"
                      onClick={handleAdicionarFotoPortfolio}
                      title="Adicionar mais itens ao portfólio"
                      aria-label="Adicionar mais itens ao portfólio"
                    >
                      <div className="perfil-portfolio-circulo-plus">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                      </div>
                    </button>
                  ) : (
                    <div
                      key={item.id}
                      className="portfolio-foto-card"
                      onClick={() => setItemAmpliado(item)}
                      title={item.titulo}
                    >
                      <img src={item.imagem} alt={item.titulo} className="portfolio-foto-img" />
                      <div className="portfolio-foto-overlay">
                        <span>{item.titulo}</span>
                      </div>

                      {/* ações: no PC aparecem no hover; em telas de toque viram um menu "⋯" */}
                      <div className="portfolio-foto-acoes" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="portfolio-acao portfolio-acao-mouse"
                          onClick={() => handleAbrirEdicaoPortfolio(item)}
                          title="Editar item"
                          aria-label={`Editar ${item.titulo}`}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="portfolio-acao portfolio-acao-mouse portfolio-acao-excluir"
                          onClick={() => handleRemoverFotoPortfolio(item)}
                          title="Excluir item"
                          aria-label={`Excluir ${item.titulo}`}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="M19 6l-1 14H6L5 6" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="portfolio-acao portfolio-acao-toque"
                          onClick={() => setMenuPortfolioId((atual) => (atual === item.id ? null : item.id))}
                          aria-label={`Opções de ${item.titulo}`}
                          aria-haspopup="menu"
                          aria-expanded={menuPortfolioId === item.id}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <circle cx="5" cy="12" r="2" />
                            <circle cx="12" cy="12" r="2" />
                            <circle cx="19" cy="12" r="2" />
                          </svg>
                        </button>
                        {menuPortfolioId === item.id && (
                          <div className="portfolio-menu" role="menu">
                            <button type="button" role="menuitem" onClick={() => handleAbrirEdicaoPortfolio(item)}>
                              Editar
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="portfolio-menu-excluir"
                              onClick={() => handleRemoverFotoPortfolio(item)}
                            >
                              Excluir
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )))}
                </div>

                {totalPaginasPortfolio > 1 && (
                  <nav className="perfil-portfolio-paginacao" aria-label="Páginas do portfólio">
                    <button
                      type="button"
                      className="perfil-portfolio-pagina-seta"
                      onClick={() => irParaPaginaPortfolio(paginaAtualPortfolio - 1)}
                      disabled={paginaAtualPortfolio === 1}
                      aria-label="Página anterior"
                    >
                      &lt;
                    </button>
                    {Array.from({ length: totalPaginasPortfolio }, (_, i) => i + 1).map((numero) => (
                      <button
                        key={numero}
                        type="button"
                        className={`perfil-portfolio-pagina${numero === paginaAtualPortfolio ? ' ativa' : ''}`}
                        onClick={() => irParaPaginaPortfolio(numero)}
                        aria-current={numero === paginaAtualPortfolio ? 'page' : undefined}
                        aria-label={`Página ${numero}`}
                      >
                        {numero}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="perfil-portfolio-pagina-seta"
                      onClick={() => irParaPaginaPortfolio(paginaAtualPortfolio + 1)}
                      disabled={paginaAtualPortfolio === totalPaginasPortfolio}
                      aria-label="Próxima página"
                    >
                      &gt;
                    </button>
                  </nav>
                )}
              </>
            )}
            {erroPortfolio && !modalNovaFotoAberto && !modalPortfolioAberto && (
              <p className="perfil-erro" role="alert">{erroPortfolio}</p>
            )}
          </section>

          {/* layout do Figma: avaliações à esquerda, disponibilidade à direita */}
          <div className="perfil-grade-avaliacoes">
            <div className="perfil-grade-coluna">
              <AvaliacoesPerfil usuarioId={usuario.id} proprio onResumo={setResumoAvaliacoes} previa />
            </div>
            <div className="perfil-grade-coluna">
              {/* secao disponibilidade */}
              <section
                ref={disponibilidadeRef}
                className={`perfil-disponibilidade-secao${destacandoDisponibilidade ? ' perfil-disponibilidade-secao--destaque' : ''}`}
                aria-label="Disponibilidade"
              >
                <h2 className="perfil-disponibilidade-titulo-central">Disponibilidade</h2>

                {!disponibilidadePreenchida && !modoEdicaoDisponibilidade ? (
                  /* estado vazio inicial */
                  <>
                    <div
                      className="perfil-disponibilidade-card-vazio"
                      onClick={handleAbrirEdicaoDisponibilidade}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && handleAbrirEdicaoDisponibilidade()}
                      title="Clique para inserir sua disponibilidade"
                    >
                      <p className="perfil-disponibilidade-vazio-texto">
                        Informe aqui seus dias, horários disponíveis e se o atendimento será online, presencial ou ambos.
                      </p>
                    </div>
                    {/* abre o formulário (o "Salvar" de verdade fica dentro dele) */}
                    <button
                      type="button"
                      className="perfil-disponibilidade-btn-salvar"
                      onClick={handleAbrirEdicaoDisponibilidade}
                    >
                      Preencher disponibilidade
                    </button>
                  </>
                ) : modoEdicaoDisponibilidade ? (
                  /* formulario de insercao de disponibilidade */
                  <>
                    <div className="perfil-disponibilidade-card-preenchido perfil-disponibilidade-card-editando">
                      <div className="disponibilidade-card-edit-header">
                        <span className="disponibilidade-edit-badge">Inserir disponibilidade</span>
                        {disponibilidadePreenchida && (
                          <button
                            type="button"
                            className="disponibilidade-btn-cancelar-topo"
                            onClick={handleCancelarEdicaoDisponibilidade}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>

                      {/* dias disponiveis */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                            <line x1="8" y1="14" x2="8.01" y2="14" strokeWidth="3" />
                            <line x1="12" y1="14" x2="12.01" y2="14" strokeWidth="3" />
                            <line x1="16" y1="14" x2="16.01" y2="14" strokeWidth="3" />
                            <line x1="8" y1="18" x2="8.01" y2="18" strokeWidth="3" />
                            <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="3" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos disponibilidade-campo-editavel">
                          <label htmlFor="disp-dias-input" className="disponibilidade-item-titulo">Dias disponíveis</label>
                          <input
                            id="disp-dias-input"
                            type="text"
                            className="disponibilidade-item-input"
                            value={formDisponibilidade.dias}
                            onChange={(e) => setFormDisponibilidade({ ...formDisponibilidade, dias: e.target.value })}
                            placeholder="Ex: Segunda a Sexta"
                            maxLength={100}
                            required
                          />
                        </div>
                      </div>

                      {/* horarios */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="13" r="8" />
                            <polyline points="12 9 12 13 15 15" />
                            <line x1="5" y1="3" x2="2" y2="6" />
                            <line x1="19" y1="3" x2="22" y2="6" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos disponibilidade-campo-editavel">
                          <label htmlFor="disp-horarios-input" className="disponibilidade-item-titulo">Horários</label>
                          <input
                            id="disp-horarios-input"
                            type="text"
                            className="disponibilidade-item-input"
                            value={formDisponibilidade.horarios}
                            onChange={(e) => setFormDisponibilidade({ ...formDisponibilidade, horarios: e.target.value })}
                            placeholder="Ex: 09:00 hrs às 12:00hrs | 14:00hrs às 17:00 hrs"
                            maxLength={150}
                            required
                          />
                        </div>
                      </div>

                      {/* atendimentos */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="4" width="18" height="12" rx="2" />
                            <line x1="2" y1="20" x2="22" y2="20" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos disponibilidade-campo-editavel">
                          <label htmlFor="disp-atendimentos-select" className="disponibilidade-item-titulo">Atendimentos</label>
                          <select
                            id="disp-atendimentos-select"
                            className="disponibilidade-item-select"
                            value={formDisponibilidade.atendimentos}
                            onChange={(e) => setFormDisponibilidade({ ...formDisponibilidade, atendimentos: e.target.value })}
                          >
                            <option value="Presencial">Presencial</option>
                            <option value="Online">Online</option>
                            <option value="Online e Presencial">Online e Presencial</option>
                          </select>
                        </div>
                      </div>

                      {/* distancia maxima */}
                      <div className="disponibilidade-linha-item" style={{ borderBottom: 'none' }}>
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos disponibilidade-campo-editavel">
                          <label htmlFor="disp-distancia-input" className="disponibilidade-item-titulo">Distância Máxima</label>
                          <input
                            id="disp-distancia-input"
                            type="text"
                            className="disponibilidade-item-input"
                            value={formDisponibilidade.distancia}
                            onChange={(e) => setFormDisponibilidade({ ...formDisponibilidade, distancia: e.target.value })}
                            placeholder="Ex: Fortaleza e região"
                            maxLength={100}
                          />
                        </div>
                      </div>

                      {/* mensagem de flexibilidade */}
                      <div className="disponibilidade-bloco-destaque disponibilidade-bloco-destaque-editavel">
                        <label htmlFor="disp-mensagem-textarea" className="disponibilidade-destaque-rotulo">
                          Mensagem sobre flexibilidade
                        </label>
                        <textarea
                          id="disp-mensagem-textarea"
                          className="disponibilidade-textarea-destaque"
                          value={formDisponibilidade.mensagem}
                          onChange={(e) => setFormDisponibilidade({ ...formDisponibilidade, mensagem: e.target.value })}
                          placeholder="Gosto de trabalhar com flexibilidade de horários. Vamos combinar?"
                          maxLength={240}
                          rows={2}
                        />
                      </div>
                    </div>

                    {erroDisponibilidade && <p className="perfil-erro" role="alert">{erroDisponibilidade}</p>}

                    {/* acoes de salvar e cancelar */}
                    <div className="disponibilidade-acoes-botoes">
                      {disponibilidadePreenchida && (
                        <button
                          type="button"
                          className="perfil-disponibilidade-btn-cancelar"
                          onClick={handleCancelarEdicaoDisponibilidade}
                          disabled={salvandoDisponibilidade}
                        >
                          Cancelar
                        </button>
                      )}
                      <button
                        type="button"
                        className="perfil-disponibilidade-btn-salvar"
                        onClick={handleSalvarDisponibilidade}
                        disabled={salvandoDisponibilidade}
                      >
                        {salvandoDisponibilidade ? 'Salvando...' : 'Salvar'}
                      </button>
                    </div>
                  </>
                ) : (
                  /* estado preenchido salvo */
                  <>
                    <div className="perfil-disponibilidade-card-preenchido">
                      <div className="disponibilidade-card-topo-acoes">
                        <button
                          type="button"
                          className="perfil-disponibilidade-alterar-btn"
                          onClick={handleAbrirEdicaoDisponibilidade}
                          title="Alterar disponibilidade"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Alterar
                        </button>
                      </div>

                      {/* dias disponiveis */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                            <line x1="8" y1="14" x2="8.01" y2="14" strokeWidth="3" />
                            <line x1="12" y1="14" x2="12.01" y2="14" strokeWidth="3" />
                            <line x1="16" y1="14" x2="16.01" y2="14" strokeWidth="3" />
                            <line x1="8" y1="18" x2="8.01" y2="18" strokeWidth="3" />
                            <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="3" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos">
                          <h3 className="disponibilidade-item-titulo">Dias disponíveis</h3>
                          <p className="disponibilidade-item-subtitulo">{disponibilidade.dias}</p>
                        </div>
                      </div>

                      {/* horarios */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="13" r="8" />
                            <polyline points="12 9 12 13 15 15" />
                            <line x1="5" y1="3" x2="2" y2="6" />
                            <line x1="19" y1="3" x2="22" y2="6" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos">
                          <h3 className="disponibilidade-item-titulo">Horários</h3>
                          <p className="disponibilidade-item-subtitulo">{disponibilidade.horarios}</p>
                        </div>
                      </div>

                      {/* atendimentos */}
                      <div className="disponibilidade-linha-item">
                        <div className="disponibilidade-icone-wrapper">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="4" width="18" height="12" rx="2" />
                            <line x1="2" y1="20" x2="22" y2="20" />
                          </svg>
                        </div>
                        <div className="disponibilidade-textos">
                          <h3 className="disponibilidade-item-titulo">Atendimentos</h3>
                          <p className="disponibilidade-item-subtitulo">{disponibilidade.atendimentos}</p>
                        </div>
                      </div>

                      {/* distancia maxima (opcional) */}
                      {disponibilidade.distancia && (
                        <div className="disponibilidade-linha-item" style={{ borderBottom: 'none' }}>
                          <div className="disponibilidade-icone-wrapper">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          </div>
                          <div className="disponibilidade-textos">
                            <h3 className="disponibilidade-item-titulo">Distância Máxima</h3>
                            <p className="disponibilidade-item-subtitulo">{disponibilidade.distancia}</p>
                          </div>
                        </div>
                      )}

                      {/* mensagem de flexibilidade (opcional) */}
                      {disponibilidade.mensagem && (
                        <div className="disponibilidade-bloco-destaque">
                          <p>{disponibilidade.mensagem}</p>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          </div>

          {publicacoesAbertas && (
            <PublicacoesPerfil
              usuarioId={usuario.id}
              nome={usuario.name}
              usuario={usuario}
              proprio
              onClose={() => setPublicacoesAbertas(false)}
            />
          )}
          </div>
        </section>
        </div>
      </main>

      {/* modal de servicos oferecidos */}
      <ServiceSelectModal
        isOpen={modalOferecoAberto}
        onClose={() => setModalOferecoAberto(false)}
        tipo="ofereço"
        servicosSelecionados={servicosOferecidos}
        onToggleServico={handleToggleOferecido}
        onAdicionarPersonalizado={handleAdicionarPersonalizadoOferecido}
      />

      {/* modal de servicos procurados */}
      <ServiceSelectModal
        isOpen={modalProcuroAberto}
        onClose={() => setModalProcuroAberto(false)}
        tipo="procuro"
        servicosSelecionados={servicosProcurados}
        onToggleServico={handleToggleProcurado}
        onAdicionarPersonalizado={handleAdicionarPersonalizadoProcurado}
      />

      {/* modal de edicao do perfil */}
      <Modal
        isOpen={modalEditarPerfilAberto}
        onClose={() => setModalEditarPerfilAberto(false)}
        title="Editar Meu Perfil"
      >
        <form onSubmit={handleSalvarPerfil} className="modal-body">
          <div className="modal-form-grupo">
            <label htmlFor="perfil-nome" className="modal-label">
              Nome completo
            </label>
            <input
              id="perfil-nome"
              type="text"
              required
              maxLength={255}
              className="modal-input"
              value={formPerfil.name}
              onChange={(e) => setFormPerfil({ ...formPerfil, name: e.target.value })}
            />
          </div>

          <div className="modal-form-grupo">
            <label htmlFor="perfil-profissao" className="modal-label">
              Profissão / Atuação
            </label>
            <input
              id="perfil-profissao"
              type="text"
              className="modal-input"
              placeholder="Ex: Empreendedor, Fotógrafo, Designer..."
              maxLength={LIMITE_PROFISSAO}
              value={formPerfil.profession}
              onChange={(e) => setFormPerfil({ ...formPerfil, profession: e.target.value })}
            />
          </div>

          <fieldset className="modal-form-grupo perfil-local-grupo">
            <legend className="modal-label">Localização (preencha os três ou deixe em branco)</legend>
            <div className="perfil-local-campos">
              {[
                ['cidade', 'Cidade', 'Ex: Fortaleza'],
                ['estado', 'Estado', 'Ex: CE'],
                ['bairro', 'Bairro', 'Ex: Aldeota'],
              ].map(([campo, rotulo, exemplo]) => (
                <label key={campo} className="perfil-local-campo" htmlFor={`perfil-${campo}`}>
                  <span>{rotulo}</span>
                  <input
                    id={`perfil-${campo}`}
                    type="text"
                    className="modal-input"
                    placeholder={exemplo}
                    maxLength={LIMITE_LOCAL}
                    value={formPerfil[campo]}
                    onChange={(e) => setFormPerfil({ ...formPerfil, [campo]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <div className="modal-form-grupo">
            <label htmlFor="perfil-bio" className="modal-label">
              Sobre mim
            </label>
            <textarea
              id="perfil-bio"
              className="modal-textarea"
              placeholder={TEXTO_SOBRE_MIM_PLACEHOLDER}
              maxLength={LIMITE_BIO}
              value={formPerfil.bio}
              onChange={(e) => setFormPerfil({ ...formPerfil, bio: e.target.value })}
            />
            <p className="perfil-contador-caracteres">{formPerfil.bio.length}/{LIMITE_BIO}</p>
          </div>

          {erroPerfil && <p className="perfil-erro" role="alert">{erroPerfil}</p>}

          <div className="modal-footer">
            <button
              type="button"
              className="modal-btn-cancel"
              onClick={() => setModalEditarPerfilAberto(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="modal-btn-submit"
              disabled={salvandoPerfil}
            >
              {salvandoPerfil ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </Modal>

      {/* modal para ver todos os servicos */}
      <Modal
        isOpen={Boolean(modalVerTudoTipo)}
        onClose={() => setModalVerTudoTipo(null)}
        title={modalVerTudoTipo === 'ofereço' ? 'Serviços que Ofereço' : 'Serviços que Procuro'}
      >
        <div className="modal-body">
          {(() => {
            const lista = modalVerTudoTipo === 'ofereço' ? servicosOferecidos : servicosProcurados;
            const toggleFn = modalVerTudoTipo === 'ofereço' ? handleToggleOferecido : handleToggleProcurado;
            const openModalFn = modalVerTudoTipo === 'ofereço' ? () => setModalOferecoAberto(true) : () => setModalProcuroAberto(true);

            if (lista.length === 0) {
              return (
                <div style={{ textAlign: 'center', padding: '24px 10px' }}>
                  <p style={{ color: '#686173', marginBottom: '16px' }}>
                    Nenhum serviço selecionado ainda.
                  </p>
                  <button
                    type="button"
                    className="modal-btn-submit"
                    onClick={() => {
                      setModalVerTudoTipo(null);
                      openModalFn();
                    }}
                  >
                    + Selecionar Serviços
                  </button>
                </div>
              );
            }

            return (
              <>
                {lista.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: '14px 18px',
                      backgroundColor: '#f7f4fb',
                      borderRadius: '14px',
                      border: '1px solid #e7dff1',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ margin: '0 0 4px 0', fontSize: '1rem', color: '#2c2336' }}>
                        {s.titulo}
                      </h3>
                      <button
                        type="button"
                        onClick={() => toggleFn(s)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#a52d21',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                        }}
                      >
                        Remover
                      </button>
                    </div>
                    {s.descricao && <p className="servico-detalhes-descricao">{s.descricao}</p>}
                  </div>
                ))}

                <div className="modal-footer">
                  <button
                    type="button"
                    className="modal-btn-submit"
                    onClick={() => {
                      setModalVerTudoTipo(null);
                      openModalFn();
                    }}
                  >
                    Gerenciar no Catálogo
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      </Modal>

      {/* modal do portfolio */}
      <Modal
        isOpen={modalPortfolioAberto}
        onClose={() => setModalPortfolioAberto(false)}
        title="Meu Portfólio"
        className="modal-portfolio"
      >
        <div className="modal-body">
          {portfolio.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 10px' }}>
              <p style={{ color: '#686173', marginBottom: '16px' }}>
                Nenhum projeto ou trabalho adicionado ainda ao seu portfólio.
              </p>
              <button
                type="button"
                className="modal-btn-submit"
                onClick={() => {
                  handleAdicionarFotoPortfolio();
                  setModalPortfolioAberto(false);
                }}
              >
                + Adicionar item ao portfólio
              </button>
            </div>
          ) : (
            <div className="modal-portfolio-grade">
              {portfolio.map((item) => (
                <div key={item.id} className="modal-portfolio-item">
                  <img src={item.imagem} alt={item.titulo} className="modal-portfolio-img" />
                  <div className="modal-portfolio-rodape">
                    <h3 className="modal-portfolio-titulo" title={item.titulo}>{item.titulo}</h3>
                    <button
                      type="button"
                      className="modal-portfolio-editar"
                      onClick={() => handleAbrirEdicaoPortfolio(item)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="modal-portfolio-excluir"
                      onClick={() => handleRemoverFotoPortfolio(item)}
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {erroPortfolio && !modalNovaFotoAberto && (
            <p className="perfil-erro" role="alert">{erroPortfolio}</p>
          )}
        </div>
      </Modal>

      {/* modal para editar uma foto do portfolio (titulo e, opcionalmente, a imagem) */}
      <Modal
        isOpen={Boolean(edicaoPortfolio)}
        onClose={fecharEdicaoPortfolio}
        title="Editar item"
      >
        {edicaoPortfolio && (
          <form onSubmit={handleSalvarEdicaoPortfolio} className="modal-body">
            <div className="modal-form-grupo">
              <span className="modal-label">Imagem</span>
              <img
                src={edicaoPortfolio.preview || edicaoPortfolio.imagemAtual}
                alt={edicaoPortfolio.preview ? 'Pré-visualização da nova imagem' : `Imagem atual de ${edicaoPortfolio.titulo}`}
                className="portfolio-edicao-img"
              />
              <label className="portfolio-edicao-trocar">
                {edicaoPortfolio.preview ? 'Escolher outra imagem' : 'Trocar imagem'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleTrocarImagemEdicao}
                  className="portfolio-edicao-input"
                />
              </label>
              <p className="portfolio-edicao-dica">JPG, PNG ou WEBP, até {TEXTO_TAMANHO_MAXIMO}.</p>
            </div>

            <div className="modal-form-grupo">
              <label htmlFor="portfolio-editar-titulo" className="modal-label">
                Título
              </label>
              <input
                id="portfolio-editar-titulo"
                type="text"
                required
                autoFocus
                className="modal-input"
                maxLength={LIMITE_TITULO_PORTFOLIO}
                value={edicaoPortfolio.titulo}
                onChange={(e) => setEdicaoPortfolio({ ...edicaoPortfolio, titulo: e.target.value })}
              />
            </div>

            {erroEdicaoPortfolio && <p className="perfil-erro" role="alert">{erroEdicaoPortfolio}</p>}

            <div className="modal-footer">
              <button type="button" className="modal-btn-cancel" onClick={fecharEdicaoPortfolio}>
                Cancelar
              </button>
              <button type="submit" className="modal-btn-submit" disabled={salvandoEdicaoPortfolio}>
                {salvandoEdicaoPortfolio ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* modal para adicionar foto ao portfolio */}
      <Modal
        isOpen={modalNovaFotoAberto}
        onClose={fecharNovaFoto}
        title="Adicionar ao Portfólio"
      >
        <form onSubmit={handleSalvarFotoPortfolio} className="modal-body">
          <div className="modal-form-grupo">
            <label htmlFor="portfolio-imagem" className="modal-label">
              Foto do trabalho (JPG, PNG ou WEBP, até {TEXTO_TAMANHO_MAXIMO})
            </label>
            {formPortfolio.preview && (
              <img
                src={formPortfolio.preview}
                alt="Pré-visualização"
                style={{ width: '100%', maxHeight: '260px', objectFit: 'cover', borderRadius: '12px' }}
              />
            )}
            <input
              id="portfolio-imagem"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="modal-input"
              onChange={handleEscolherFotoPortfolio}
            />
          </div>

          <div className="modal-form-grupo">
            <label htmlFor="portfolio-titulo" className="modal-label">
              Título
            </label>
            <input
              id="portfolio-titulo"
              type="text"
              required
              className="modal-input"
              placeholder="Ex: Reforma de cozinha, Ensaio fotográfico..."
              maxLength={LIMITE_TITULO_PORTFOLIO}
              value={formPortfolio.titulo}
              onChange={(e) => setFormPortfolio({ ...formPortfolio, titulo: e.target.value })}
            />
          </div>

          {erroPortfolio && <p className="perfil-erro" role="alert">{erroPortfolio}</p>}

          <div className="modal-footer">
            <button type="button" className="modal-btn-cancel" onClick={fecharNovaFoto}>
              Cancelar
            </button>
            <button type="submit" className="modal-btn-submit" disabled={enviandoPortfolio}>
              {enviandoPortfolio ? 'Enviando...' : 'Adicionar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* item do portfolio ampliado (clique no card) */}
      <Modal
        isOpen={Boolean(itemAmpliado)}
        onClose={() => setItemAmpliado(null)}
        title={itemAmpliado?.titulo ?? ''}
        className="modal-portfolio-ampliado"
      >
        {itemAmpliado && (
          <div className="modal-body">
            <img src={itemAmpliado.imagem} alt={itemAmpliado.titulo} className="portfolio-ampliado-img" />
            <div className="modal-footer">
              <button
                type="button"
                className="modal-btn-cancel"
                onClick={() => {
                  const item = itemAmpliado;
                  setItemAmpliado(null);
                  handleRemoverFotoPortfolio(item);
                }}
              >
                Excluir
              </button>
              <button
                type="button"
                className="modal-btn-submit"
                onClick={() => {
                  const item = itemAmpliado;
                  setItemAmpliado(null);
                  handleAbrirEdicaoPortfolio(item);
                }}
              >
                Editar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* confirmacao de exclusao de foto do portfolio */}
      {exclusaoPortfolio && (
        <ConfirmarAcao
          titulo="Excluir item do portfólio?"
          mensagem={`"${exclusaoPortfolio.titulo}" será removido do seu portfólio, com imagem e título. Essa ação não pode ser desfeita.`}
          rotuloConfirmar="Sim, excluir"
          perigo
          onConfirmar={confirmarRemocaoPortfolio}
          onCancelar={() => setExclusaoPortfolio(null)}
        />
      )}

      {/* confirmacao de remocao de servico oferecido */}
      {exclusaoServico && (
        <ConfirmarAcao
          titulo="Remover serviço?"
          mensagem={`"${exclusaoServico.titulo}" sairá dos serviços que você oferece. Favoritos, matches e conversas ligados a este serviço também serão apagados.`}
          rotuloConfirmar="Sim, remover"
          perigo
          onConfirmar={confirmarRemocaoServico}
          onCancelar={() => setExclusaoServico(null)}
        />
      )}

      </ComBarraLateral>
    </div>
  );
}
