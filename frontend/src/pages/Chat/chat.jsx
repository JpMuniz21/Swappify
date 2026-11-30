import { Fragment, useState, useRef, useEffect } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import EstadoVazio from '../../components/EstadoVazio/EstadoVazio';
import TextoComDatas from "../../components/TextoComDatas/TextoComDatas";
import FotoAmpliada from "../../components/FotoAmpliada/FotoAmpliada";
import ConfirmarAcao from "../../components/ConfirmarAcao/ConfirmarAcao";
import Modal from "../../components/Modal/Modal";
import {
  listarConversas,
  listarMensagens,
  enviarMensagem,
  apagarMensagem,
  denunciarUsuario,
  bloquearUsuario,
} from "../../services/chatService";
import { avisarMensagensLidas } from "../../utils/mensagensNaoLidas";
import { horaCurta, rotuloDaLista, rotuloDoDia, mesmoDia, rotuloAtividade } from "../../utils/datasChat";
import { chaveDoDia } from "../../services/agendamentoService";
import { TAMANHO_MAXIMO_ORIGINAL, TEXTO_TAMANHO_MAXIMO } from "../../utils/reduzirImagem";
import "./chat.css";

const INTERVALO_ATUALIZACAO = 4000; // busca mensagens novas a cada 4 segundos
const INTERVALO_CONVERSAS = 15000; // atualiza a lista de conversas (não lidas, última mensagem) a cada 15 s

// ícones de traço fino, no mesmo estilo do resto do app (no lugar de emojis)
const ICONES_CHAT = {
  camera: (
    <>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 11h18" />
    </>
  ),
  lixeira: (
    <>
      <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  proibido: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m5.6 5.6 12.8 12.8" />
    </>
  ),
  voltar: <path d="M15 18l-6-6 6-6" />,
  troca: (
    <>
      <path d="M4 7h16l-4-4M20 17H4l4 4" />
    </>
  ),
  descer: <path d="M12 5v14M5 12l7 7 7-7" />,
  mais: <><circle cx="12" cy="5" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="19" r="1" fill="currentColor" /></>,
};

// no celular a lista e a conversa ocupam a tela toda, uma de cada vez (como no WhatsApp)
const ehCelular = () => window.matchMedia("(max-width: 700px)").matches;
// distância do fim (px) para considerar que a pessoa está lendo as mensagens mais novas
const PERTO_DO_FIM = 80;

function IconeChat({ tipo, tamanho = 18 }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONES_CHAT[tipo]}
    </svg>
  );
}

function Avatar({ nome = "?", url, tamanho = 32 }) {
  if (url) {
    return (
      <img
        className="avatar"
        src={url}
        alt={nome}
        style={{ width: tamanho, height: tamanho, objectFit: "cover" }}
      />
    );
  }
  return (
    <div
      className="avatar"
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.45 }}
    >
      {nome[0]}
    </div>
  );
}

export default function Chat() {
  const { usuario } = useOutletContext() ?? {}; // pessoa logada (vem da RotaProtegida)
  const [conversas, setConversas] = useState([]); // [{ id_match, outro: {...} }]
  const [conversaAtivaId, setConversaAtivaId] = useState(null);
  const [mensagens, setMensagens] = useState([]);
  const [busca, setBusca] = useState("");
  const [fotoAberta, setFotoAberta] = useState(false); // foto de quem está na conversa, ampliada
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const fimDasMensagens = useRef(null);
  const navigate = useNavigate();
  // botão "+": menu com Foto e Marcar horário
  const [menuMais, setMenuMais] = useState(false);
  const [anexo, setAnexo] = useState(null); // foto escolhida, ainda não enviada
  const [previaAnexo, setPreviaAnexo] = useState(null);
  const [avisoEntrada, setAvisoEntrada] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [fotoDaMensagem, setFotoDaMensagem] = useState(null); // foto de uma mensagem, ampliada
  const [apagando, setApagando] = useState(null); // mensagem minha a confirmar a exclusão
  const inputFotoRef = useRef(null);
  const menuMaisRef = useRef(null);
  // rolagem: só desce sozinho se a pessoa já estiver no fim (ou ao abrir a conversa / enviar);
  // se estiver lendo mensagens antigas, aparece o botão "Novas mensagens"
  const listaRef = useRef(null);
  const pertoDoFimRef = useRef(true);
  const rolarRef = useRef(null); // "instantaneo" | "suave" | null: o que fazer na próxima atualização
  const mensagensRef = useRef(mensagens);
  const [temNovas, setTemNovas] = useState(false);
  const textoRef = useRef(null);
  const [menuSeguranca, setMenuSeguranca] = useState(false);
  const [denunciaAberta, setDenunciaAberta] = useState(false);
  const [motivoDenuncia, setMotivoDenuncia] = useState("");
  const [descricaoDenuncia, setDescricaoDenuncia] = useState("");
  const [enviandoDenuncia, setEnviandoDenuncia] = useState(false);
  const [bloqueioPendente, setBloqueioPendente] = useState(false);
  const [avisoSeguranca, setAvisoSeguranca] = useState("");
  const menuSegurancaRef = useRef(null);

  // fecha o menu do "+" ao clicar fora dele
  useEffect(() => {
    if (!menuMais) return undefined;
    function aoClicar(e) {
      if (!menuMaisRef.current?.contains(e.target)) setMenuMais(false);
    }
    document.addEventListener("mousedown", aoClicar);
    return () => document.removeEventListener("mousedown", aoClicar);
  }, [menuMais]);

  // fecha o menu de segurança ao clicar fora dele
  useEffect(() => {
    if (!menuSeguranca) return undefined;
    function aoClicar(e) {
      if (!menuSegurancaRef.current?.contains(e.target)) setMenuSeguranca(false);
    }
    document.addEventListener("mousedown", aoClicar);
    return () => document.removeEventListener("mousedown", aoClicar);
  }, [menuSeguranca]);
  // conversas atuais, para o efeito das mensagens saber se a conversa aberta tinha não lidas
  const conversasRef = useRef(conversas);
  useEffect(() => { conversasRef.current = conversas; }, [conversas]);
  useEffect(() => { mensagensRef.current = mensagens; }, [mensagens]);

  // 1) Ao abrir a tela: carrega as conversas de quem está logado
  useEffect(() => {
    async function carregarTudo() {
      try {
        const lista = await listarConversas();
        setConversas(lista);
        // abre a conversa pedida em /chat?match=ID (ex.: botão "Conversar" da agenda)
        const pedida = Number(new URLSearchParams(window.location.search).get("match"));
        // no celular a lista aparece primeiro (abrir sozinho marcaria a conversa como lida sem a pessoa ver)
        const alvo = lista.find((c) => c.id_match === pedida) ?? (ehCelular() ? null : lista[0]);
        if (alvo) setConversaAtivaId(alvo.id_match);
      } catch (e) {
        console.error(e);
        setErro(e.message);
      } finally {
        setCarregando(false);
      }
    }
    carregarTudo();
  }, []);

  // 2) Ao trocar de conversa: carrega as mensagens e atualiza a cada 4 segundos
  useEffect(() => {
    if (!conversaAtivaId) return;
    let ativo = true; // evita atualizar a tela depois de trocar de conversa

    async function buscar() {
      try {
        const nova = await listarMensagens(conversaAtivaId);
        if (!ativo) return;
        // abrir a conversa marca as mensagens como lidas no backend: zera o contador dela
        // e avisa a barra lateral (só quando tinha algo não lido, para não chamar a cada 4 s)
        if (conversasRef.current.find((c) => c.id_match === conversaAtivaId)?.nao_lidas) {
          setConversas((atual) => atual.map((c) => (c.id_match === conversaAtivaId ? { ...c, nao_lidas: 0 } : c)));
          avisarMensagensLidas();
        }
        // só atualiza se mudou (evita rolar a tela sem necessidade); conta também quantas
        // foram lidas, para o ✓✓ aparecer quando a outra pessoa ler
        const anteriores = mensagensRef.current;
        const chegouNova = nova.at(-1) && nova.at(-1).id_mensagem !== anteriores.at(-1)?.id_mensagem;
        if (anteriores.length === 0) {
          rolarRef.current = "instantaneo"; // acabou de abrir a conversa: vai direto para o fim
        } else if (chegouNova) {
          if (pertoDoFimRef.current || nova.at(-1).minha) rolarRef.current = "suave";
          else setTemNovas(true);
        }
        const lidas = (lista) => lista.filter((m) => m.lida).length;
        const apagadas = (lista) => lista.filter((m) => m.apagada).length;
        setMensagens((atual) =>
          atual.length === nova.length &&
          atual.at(-1)?.id_mensagem === nova.at(-1)?.id_mensagem &&
          lidas(atual) === lidas(nova) &&
          apagadas(atual) === apagadas(nova)
            ? atual
            : nova
        );
      } catch (e) {
        console.error("Erro ao buscar mensagens:", e.message);
      }
    }

    buscar(); // a lista anterior é limpa em abrirConversa, no clique
    const timer = setInterval(buscar, INTERVALO_ATUALIZACAO);

    return () => {
      ativo = false;
      clearInterval(timer);
    };
  }, [conversaAtivaId]);

  // 2b) A lista de conversas também se atualiza (mensagem nova em outra conversa sobe para o topo
  // com o contador). A conversa aberta fica com 0: as mensagens dela já são lidas ao chegar.
  useEffect(() => {
    if (carregando) return undefined;
    const timer = setInterval(async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const lista = await listarConversas();
        setConversas(lista.map((c) => (c.id_match === conversaAtivaId ? { ...c, nao_lidas: 0 } : c)));
      } catch {
        // mantém a lista atual; tenta de novo na próxima volta
      }
    }, INTERVALO_CONVERSAS);
    return () => clearInterval(timer);
  }, [carregando, conversaAtivaId]);

  // 3) Rola até a última mensagem só quando pedido (abrir conversa, enviar ou já estar no fim).
  // Ler mensagens antigas não é interrompido quando chega mensagem nova ou alguém lê/apaga.
  useEffect(() => {
    const modo = rolarRef.current;
    if (!modo) return;
    rolarRef.current = null;
    if (modo === "instantaneo" && listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight;
    else fimDasMensagens.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens]);

  function aoRolar() {
    const el = listaRef.current;
    if (!el) return;
    pertoDoFimRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < PERTO_DO_FIM;
    if (pertoDoFimRef.current && temNovas) setTemNovas(false);
  }

  function irParaNovas() {
    setTemNovas(false);
    fimDasMensagens.current?.scrollIntoView({ behavior: "smooth" });
  }

  // troca de conversa: limpa a lista na hora, para não mostrar as mensagens da anterior
  // enquanto as novas chegam (o efeito acima busca as da conversa nova)
  function abrirConversa(idMatch) {
    if (idMatch === conversaAtivaId) return;
    removerAnexo();
    setMensagens([]);
    setTemNovas(false);
    pertoDoFimRef.current = true;
    setConversaAtivaId(idMatch);
  }

  // celular: botão de voltar para a lista
  function fecharConversa() {
    removerAnexo();
    setMensagens([]);
    setTemNovas(false);
    setConversaAtivaId(null);
  }

  function escolherFoto(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    setMenuMais(false);
    if (!arquivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(arquivo.type)) {
      setAvisoEntrada("Escolha uma imagem JPG, PNG ou WEBP.");
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO_ORIGINAL) {
      setAvisoEntrada(`A imagem deve ter no máximo ${TEXTO_TAMANHO_MAXIMO}.`);
      return;
    }
    removerAnexo();
    setAvisoEntrada("");
    setAnexo(arquivo);
    setPreviaAnexo(URL.createObjectURL(arquivo));
  }

  function removerAnexo() {
    if (previaAnexo) URL.revokeObjectURL(previaAnexo);
    setAnexo(null);
    setPreviaAnexo(null);
  }

  // "Marcar horário": abre a agenda com o formulário de novo agendamento já nesta troca
  function marcarHorario() {
    setMenuMais(false);
    navigate(`/agendamentos?data=${chaveDoDia(new Date())}&match=${conversaAtivaId}`);
  }

  async function confirmarApagar() {
    const alvo = apagando;
    setApagando(null);
    try {
      const atualizada = await apagarMensagem(conversaAtivaId, alvo.id_mensagem);
      setMensagens((atual) => atual.map((m) => (m.id_mensagem === alvo.id_mensagem ? { ...m, ...atualizada } : m)));
    } catch (e) {
      console.error("Erro ao apagar:", e.message);
      setAvisoEntrada("Não foi possível apagar a mensagem. Tente novamente.");
    }
  }

  function abrirDenuncia() {
    setMenuSeguranca(false);
    setMotivoDenuncia("");
    setDescricaoDenuncia("");
    setAvisoSeguranca("");
    setDenunciaAberta(true);
  }

  async function enviarDenuncia() {
    if (!motivoDenuncia || !conversaAtivaId || enviandoDenuncia) return;
    setEnviandoDenuncia(true);
    try {
      await denunciarUsuario(conversaAtivaId, { motivo: motivoDenuncia, descricao: descricaoDenuncia.trim() || null });
      setDenunciaAberta(false);
      setAvisoSeguranca("Denúncia enviada. Nossa equipe vai analisar o caso.");
    } catch (e) {
      const primeiroErro = Object.values(e.errors ?? {})[0]?.[0];
      setAvisoSeguranca(primeiroErro ?? e.message ?? "Não foi possível enviar a denúncia.");
    } finally {
      setEnviandoDenuncia(false);
    }
  }

  async function confirmarBloqueio() {
    if (!conversaAtivaId) return;
    try {
      await bloquearUsuario(conversaAtivaId);
      setBloqueioPendente(false);
      setConversas((atual) => atual.filter((c) => c.id_match !== conversaAtivaId));
      fecharConversa();
      setAvisoSeguranca("Usuário bloqueado. Essa conversa não aparecerá mais para vocês.");
    } catch (e) {
      setBloqueioPendente(false);
      setAvisoSeguranca(e.message ?? "Não foi possível bloquear este usuário.");
    }
  }

  async function enviar() {
    const limpo = texto.trim();
    if ((!limpo && !anexo) || !conversaAtivaId || enviando) return;

    const fotoEnviada = anexo;
    setEnviando(true);
    setAvisoEntrada("");
    setTexto("");
    if (textoRef.current) textoRef.current.style.height = "";
    try {
      const nova = await enviarMensagem(conversaAtivaId, limpo, fotoEnviada);
      removerAnexo();
      rolarRef.current = "suave";
      setMensagens((atual) =>
        atual.some((m) => m.id_mensagem === nova.id_mensagem)
          ? atual
          : [...atual, nova]
      );
    } catch (e) {
      console.error("Erro ao enviar:", e.message);
      setTexto(limpo); // devolve o texto para tentar de novo
      setAvisoEntrada(fotoEnviada ? "Não foi possível enviar a foto. Tente novamente." : "Não foi possível enviar. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  // o campo cresce conforme a pessoa digita (até ~5 linhas, depois rola)
  function mudarTexto(e) {
    setTexto(e.target.value);
    const campo = e.target;
    campo.style.height = "auto";
    campo.style.height = `${Math.min(campo.scrollHeight, 130)}px`;
  }

  // Enter envia; Shift+Enter pula linha (como no WhatsApp Web)
  function aoTeclarNoCampo(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enviar();
    }
  }

  const conversaAtiva = conversas.find((c) => c.id_match === conversaAtivaId);
  const conversasFiltradas = conversas.filter((c) =>
    (c.outro?.nome ?? "").toLowerCase().includes(busca.toLowerCase())
  );

  return (
    <div className="pagina">
      <Navbar usuario={usuario} />
      <ComBarraLateral compacta>

      <div className={"chat" + (conversaAtiva ? " chat--conversa-aberta" : "")}>
        <aside className="lateral">
          <h2 className="lateral__titulo">Conversas</h2>
          <input
            className="lateral__busca"
            type="text"
            placeholder="Buscar por nome"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />

          {carregando && <Esqueleto variante="linha" quantidade={4} rotulo="Carregando conversas" />}

          <ul className="lateral__lista">
            {conversasFiltradas.map((c) => (
              <li key={c.id_match}>
                <button
                  className={
                    "contato" +
                    (c.id_match === conversaAtivaId ? " contato--ativo" : "")
                  }
                  onClick={() => abrirConversa(c.id_match)}
                >
                  <span className="contato__avatar">
                    <Avatar nome={c.outro?.nome} url={c.outro?.avatar_url} tamanho={30} />
                    {c.outro?.atividade === "online" && <span className="status-online" aria-label="Online agora" />}
                  </span>
                  <span className="contato__textos">
                    <span className="contato__linha">
                      <span className={"contato__nome" + (c.nao_lidas ? " contato__nome--nova" : "")}>{c.outro?.nome}</span>
                      {c.ultima_mensagem && (
                        <span className={"contato__hora" + (c.nao_lidas ? " contato__hora--nova" : "")}>
                          {rotuloDaLista(c.ultima_mensagem.data_envio)}
                        </span>
                      )}
                    </span>
                    <span className="contato__linha">
                      <span className="contato__previa">
                        {c.ultima_mensagem?.apagada ? (
                          <span className="contato__previa--apagada">Mensagem apagada</span>
                        ) : c.ultima_mensagem ? (
                          <>
                            {c.ultima_mensagem.minha ? "Você: " : ""}
                            {c.ultima_mensagem.foto && <span className="contato__previa-icone"><IconeChat tipo="camera" tamanho={13} /></span>}
                            {c.ultima_mensagem.foto ? c.ultima_mensagem.conteudo || "Foto" : c.ultima_mensagem.conteudo}
                          </>
                        ) : (
                          "Vocês deram match! Diga oi."
                        )}
                      </span>
                      {c.nao_lidas > 0 && (
                        <span className="contato__contador" aria-label={`${c.nao_lidas} não lidas`}>
                          {c.nao_lidas > 99 ? "99+" : c.nao_lidas}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="janela">
          {erro && <p style={{ padding: 24, color: "crimson" }}>{erro}</p>}
          {!carregando && !erro && !conversaAtiva && (conversas.length ? (
            <EstadoVazio
              icone="conversa"
              titulo="Escolha uma conversa"
              texto="Selecione alguém na lista ao lado para ver as mensagens."
            />
          ) : (
            <EstadoVazio
              icone="conversa"
              titulo="Você ainda não tem conversas"
              texto="Quando você e outra pessoa derem match, a conversa aparece aqui."
            >
              <Link to="/match" className="estado-vazio-btn">Encontrar pessoas</Link>
            </EstadoVazio>
          ))}

          {conversaAtiva && (
            <>
              <div className="janela__topo">
                <button type="button" className="janela__voltar" onClick={fecharConversa} aria-label="Voltar para as conversas">
                  <IconeChat tipo="voltar" tamanho={22} />
                </button>
                {conversaAtiva.outro?.avatar_url ? (
                  <button
                    type="button"
                    className="foto-clicavel janela__topo-foto"
                    onClick={() => setFotoAberta(true)}
                    aria-label={`Ampliar foto de ${conversaAtiva.outro?.nome}`}
                  >
                    <Avatar nome={conversaAtiva.outro?.nome} url={conversaAtiva.outro?.avatar_url} />
                  </button>
                ) : (
                  <Avatar nome={conversaAtiva.outro?.nome} url={conversaAtiva.outro?.avatar_url} />
                )}
                {fotoAberta && (
                  <FotoAmpliada
                    src={conversaAtiva.outro?.avatar_url}
                    alt={`Foto de ${conversaAtiva.outro?.nome}`}
                    legenda={conversaAtiva.outro?.nome}
                    onClose={() => setFotoAberta(false)}
                  />
                )}
                <div className="janela__topo-textos">
                  {conversaAtiva.outro?.id ? (
                    <Link to={`/perfil/${conversaAtiva.outro.id}`} className="janela__topo-link" data-dica="Ver perfil">
                      {/* o nome fica num span próprio: as reticências cortariam a dica se ficassem no link */}
                      <span className="janela__topo-nome">{conversaAtiva.outro?.nome}</span>
                    </Link>
                  ) : (
                    <span>{conversaAtiva.outro?.nome}</span>
                  )}
                  <span className="janela__topo-info">
                    {/* status de atividade (faixas: online, hoje, esta semana…) */}
                    {conversaAtiva.outro?.atividade && (
                      <span className={"janela__topo-status" + (conversaAtiva.outro.atividade === "online" ? " janela__topo-status--online" : "")}>
                        {conversaAtiva.outro.atividade === "online" && <span className="status-online status-online--texto" aria-hidden="true" />}
                        {rotuloAtividade(conversaAtiva.outro.atividade)}
                      </span>
                    )}
                    {/* o que vocês estão trocando */}
                    {(conversaAtiva.meu_servico || conversaAtiva.servico_do_outro) && (
                      <span className="janela__topo-troca" title="O que vocês estão trocando">
                        {conversaAtiva.meu_servico ?? "Seu serviço"}
                        <IconeChat tipo="troca" tamanho={13} />
                        {conversaAtiva.servico_do_outro ?? "Serviço da outra pessoa"}
                      </span>
                    )}
                  </span>
                </div>
                <div className="janela__seguranca" ref={menuSegurancaRef}>
                  <button
                    type="button"
                    className="janela__seguranca-botao"
                    aria-label="Opções de segurança da conversa"
                    aria-expanded={menuSeguranca}
                    onClick={() => setMenuSeguranca((aberto) => !aberto)}
                  >
                    <IconeChat tipo="mais" tamanho={22} />
                  </button>
                  {menuSeguranca && (
                    <div className="janela__seguranca-menu" role="menu">
                      <button type="button" role="menuitem" onClick={abrirDenuncia}>Denunciar usuário</button>
                      <button type="button" role="menuitem" className="janela__seguranca-bloquear" onClick={() => { setMenuSeguranca(false); setBloqueioPendente(true); }}>
                        Bloquear usuário
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {avisoSeguranca && (
                <p className="chat-aviso-seguranca" role="status">
                  {avisoSeguranca}
                  <button type="button" onClick={() => setAvisoSeguranca("")} aria-label="Fechar aviso">×</button>
                </p>
              )}

              <div className="janela__mensagens" ref={listaRef} onScroll={aoRolar}>
                {mensagens.map((m, i) => (
                  <Fragment key={m.id_mensagem}>
                    {/* separador quando muda o dia (Hoje, Ontem, segunda-feira, 12 de novembro de 2026) */}
                    {(i === 0 || !mesmoDia(mensagens[i - 1].data_envio, m.data_envio)) && (
                      <div className="janela__dia" role="separator">
                        <span>{rotuloDoDia(m.data_envio)}</span>
                      </div>
                    )}
                    <div className={"balao " + (m.minha ? "balao--minha" : "balao--outro") + (m.anexo_url ? " balao--foto" : "") + (m.apagada ? " balao--apagada" : "")}>
                      {/* apagar: só nas minhas (aparece ao passar o mouse; no celular fica sempre visível) */}
                      {m.minha && !m.apagada && (
                        <button
                          type="button"
                          className="balao__apagar"
                          onClick={() => setApagando(m)}
                          aria-label="Apagar mensagem"
                          title="Apagar mensagem"
                        >
                          <IconeChat tipo="lixeira" tamanho={15} />
                        </button>
                      )}
                      {m.apagada && (
                        <span className="balao__apagada-texto">
                          <IconeChat tipo="proibido" tamanho={14} />
                          {m.minha ? "Você apagou esta mensagem" : "Mensagem apagada"}
                        </span>
                      )}
                      {m.anexo_url && (
                        <button
                          type="button"
                          className="foto-clicavel balao__foto-botao"
                          onClick={() => setFotoDaMensagem(m.anexo_url)}
                          aria-label="Ampliar foto"
                        >
                          <img src={m.anexo_url} alt="Foto enviada na conversa" className="balao__foto" loading="lazy" />
                        </button>
                      )}
                      {m.conteudo && (
                        <TextoComDatas
                          texto={m.conteudo}
                          matchId={conversaAtivaId}
                          enviadaEm={m.data_envio}
                        />
                      )}
                      <span className="balao__hora">
                        {horaCurta(m.data_envio)}
                        {/* nas minhas: ✓ enviada, ✓✓ lida */}
                        {m.minha && (
                          <span
                            className={"balao__visto" + (m.lida ? " balao__visto--lida" : "")}
                            aria-label={m.lida ? "Lida" : "Enviada"}
                            title={m.lida ? "Lida" : "Enviada"}
                          >
                            {m.lida ? "✓✓" : "✓"}
                          </span>
                        )}
                      </span>
                    </div>
                  </Fragment>
                ))}
                <div ref={fimDasMensagens} />
              </div>

              {temNovas && (
                <button type="button" className="janela__novas" onClick={irParaNovas}>
                  <IconeChat tipo="descer" tamanho={15} /> Novas mensagens
                </button>
              )}

              {previaAnexo && (
                <div className="entrada__previa">
                  <img src={previaAnexo} alt="Foto escolhida" />
                  <span>Foto pronta para enviar. Escreva uma legenda se quiser.</span>
                  <button type="button" onClick={removerAnexo} aria-label="Remover foto">✕</button>
                </div>
              )}
              {avisoEntrada && <p className="entrada__aviso" role="alert">{avisoEntrada}</p>}

              {apagando && (
                <ConfirmarAcao
                  titulo="Apagar mensagem?"
                  mensagem={apagando.anexo_url
                    ? "A mensagem e a foto somem para vocês dois. No lugar fica o aviso de mensagem apagada."
                    : "A mensagem some para vocês dois. No lugar fica o aviso de mensagem apagada."}
                  rotuloConfirmar="Apagar"
                  perigo
                  onConfirmar={confirmarApagar}
                  onCancelar={() => setApagando(null)}
                />
              )}

              <Modal isOpen={denunciaAberta} onClose={() => setDenunciaAberta(false)} title="Denunciar usuário" className="modal-denuncia">
                <p className="denuncia-texto">Conte o que aconteceu. A denúncia será enviada para análise da equipe.</p>
                <label className="denuncia-campo">
                  Motivo
                  <select value={motivoDenuncia} onChange={(e) => setMotivoDenuncia(e.target.value)}>
                    <option value="">Selecione um motivo</option>
                    <option value="desrespeito">Desrespeito ou ofensa</option>
                    <option value="assedio">Assédio</option>
                    <option value="spam">Spam ou golpe</option>
                    <option value="conteudo_inadequado">Conteúdo inadequado</option>
                    <option value="outro">Outro</option>
                  </select>
                </label>
                <label className="denuncia-campo">
                  Explique o ocorrido {motivoDenuncia === "outro" ? "(obrigatório)" : "(opcional)"}
                  <textarea value={descricaoDenuncia} onChange={(e) => setDescricaoDenuncia(e.target.value)} maxLength={1500} rows={5} placeholder="Descreva a situação para a equipe analisar." />
                </label>
                <div className="modal-footer">
                  <button type="button" className="modal-btn-cancel" onClick={() => setDenunciaAberta(false)}>Cancelar</button>
                  <button type="button" className="denuncia-enviar" onClick={enviarDenuncia} disabled={!motivoDenuncia || enviandoDenuncia}>
                    {enviandoDenuncia ? "Enviando…" : "Enviar denúncia"}
                  </button>
                </div>
              </Modal>

              {bloqueioPendente && (
                <ConfirmarAcao
                  titulo={`Bloquear ${conversaAtiva.outro?.nome}?`}
                  mensagem="Vocês não poderão mais enviar mensagens um ao outro e a conversa será removida da lista. Esta ação não apaga o histórico."
                  rotuloConfirmar="Bloquear"
                  perigo
                  onConfirmar={confirmarBloqueio}
                  onCancelar={() => setBloqueioPendente(false)}
                />
              )}

              {fotoDaMensagem && (
                <FotoAmpliada src={fotoDaMensagem} alt="Foto enviada na conversa" onClose={() => setFotoDaMensagem(null)} />
              )}

              <div className="janela__entrada">
                <div className="entrada__mais-area" ref={menuMaisRef}>
                  <button
                    type="button"
                    className={"entrada__mais" + (menuMais ? " entrada__mais--aberto" : "")}
                    aria-label="Mais opções"
                    aria-expanded={menuMais}
                    aria-haspopup="menu"
                    onClick={() => setMenuMais((aberto) => !aberto)}
                  >
                    +
                  </button>
                  {menuMais && (
                    <div className="entrada__menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => inputFotoRef.current?.click()}>
                        <span className="entrada__menu-icone"><IconeChat tipo="camera" /></span> Foto
                      </button>
                      <button type="button" role="menuitem" onClick={marcarHorario}>
                        <span className="entrada__menu-icone"><IconeChat tipo="agenda" /></span> Marcar horário
                      </button>
                    </div>
                  )}
                  <input ref={inputFotoRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={escolherFoto} hidden />
                </div>
                <textarea
                  ref={textoRef}
                  rows={1}
                  className="entrada__texto"
                  placeholder="Digite aqui sua mensagem..."
                  aria-label="Mensagem"
                  value={texto}
                  onChange={mudarTexto}
                  onKeyDown={aoTeclarNoCampo}
                />
                <button className="entrada__enviar" onClick={enviar} aria-label="Enviar mensagem" disabled={enviando}>
                  ➤
                </button>
              </div>
            </>
          )}
        </section>
      </div>
      </ComBarraLateral>
    </div>
  );
}
