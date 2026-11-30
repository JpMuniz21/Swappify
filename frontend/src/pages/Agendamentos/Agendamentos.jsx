import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import Esqueleto from '../../components/Esqueleto/Esqueleto';
import EstadoVazio from '../../components/EstadoVazio/EstadoVazio';
import Calendario from '../../components/Calendario/Calendario';
import AgendamentoForm from '../../components/AgendamentoForm/AgendamentoForm';
import ConfirmarAcao from '../../components/ConfirmarAcao/ConfirmarAcao';
import { logout } from '../../services/authService';
import {
  listarAgendamentos,
  listarTrocasAtivas,
  criarAgendamento,
  atualizarAgendamento,
  chaveDoDia,
  STATUS,
} from '../../services/agendamentoService';
import './Agendamentos.css';

function hora(iso) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function mensagemDeErro(err) {
  const primeiro = Object.values(err.errors ?? {})[0]?.[0];
  return primeiro ?? err.message ?? 'Não foi possível concluir a ação.';
}

function CartaoAgendamento({ agendamento, mostrarData = false, onClick }) {
  const { inicio, parceiro, ofereco, recebo, status } = agendamento;
  const info = STATUS[status];
  const data = new Date(inicio);
  const quando = mostrarData
    ? `${data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')} · ${hora(inicio)}`
    : hora(inicio);

  const conteudo = (
    <>
      <span className="agenda-hora">{quando}</span>
      <span className="agenda-info">
        <strong>{parceiro.nome}</strong>
        <small>{ofereco} ⇄ {recebo}</small>
      </span>
      <span className="agenda-status" style={{ '--cor-status': info?.cor }}>
        {info?.rotulo ?? status}
      </span>
    </>
  );

  return onClick ? (
    <button type="button" className="agenda-cartao agenda-cartao--botao" onClick={onClick}>
      {conteudo}
    </button>
  ) : (
    <div className="agenda-cartao">{conteudo}</div>
  );
}

// Botões de cada agendamento. Quem propôs o horário não confirma o próprio horário:
// a confirmação é sempre da outra pessoa.
function Acoes({ agendamento, onRemarcar, onStatus, onConversar, ocupado }) {
  const { status, criado_por_mim: souEu, parceiro } = agendamento;
  if (status === 'concluida' || status === 'cancelada') return null;

  const recusando = status === 'pendente' && !souEu;

  return (
    <div className="agenda-acoes">
      {status === 'pendente' && souEu && (
        <p className="agenda-espera">Aguardando {parceiro.nome} confirmar.</p>
      )}

      {recusando && (
        <button type="button" className="agenda-acao agenda-acao--principal" disabled={ocupado} onClick={() => onStatus(agendamento, 'confirmada')}>
          Confirmar
        </button>
      )}

      {status === 'confirmada' && (
        <button type="button" className="agenda-acao agenda-acao--principal" disabled={ocupado} onClick={() => onStatus(agendamento, 'concluida')}>
          Marcar como concluída
        </button>
      )}

      <button type="button" className="agenda-acao" disabled={ocupado} onClick={() => onRemarcar(agendamento)}>
        Remarcar
      </button>

      <button type="button" className="agenda-acao" onClick={onConversar} aria-label={`Conversar com ${parceiro.nome} no chat`}>
        Conversar
      </button>

      <button
        type="button"
        className="agenda-acao agenda-acao--perigo"
        disabled={ocupado}
        onClick={() =>
          onStatus(
            agendamento,
            'cancelada',
            recusando
              ? {
                  titulo: 'Recusar este horário?',
                  mensagem: `${parceiro.nome} será avisado de que o horário foi recusado.`,
                  rotulo: 'Sim, recusar',
                }
              : {
                  titulo: 'Cancelar este agendamento?',
                  mensagem: 'Essa ação não pode ser desfeita.',
                  rotulo: 'Sim, cancelar',
                },
          )
        }
      >
        {recusando ? 'Recusar' : 'Cancelar'}
      </button>
    </div>
  );
}

export default function Agendamentos() {
  const navigate = useNavigate();
  const { usuario } = useOutletContext() ?? {};

  const [agora] = useState(() => new Date());
  const [mes, setMes] = useState(() => new Date(agora.getFullYear(), agora.getMonth(), 1));
  const [selecionado, setSelecionado] = useState(agora);
  const [agendamentos, setAgendamentos] = useState([]);
  const [trocas, setTrocas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  // formulario: null (fechado) ou { agendamento } (null = novo, objeto = remarcar)
  const [formulario, setFormulario] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState('');

  // Trava de clique duplo nos botões de status (ref: vale na hora; state: desabilita o botão).
  const agindoRef = useRef(false);
  const [agindo, setAgindo] = useState(false);

  // confirmação pendente: null ou { item, status, titulo, mensagem, rotulo }
  const [pedido, setPedido] = useState(null);

  // Links que chegam pela URL, aplicados uma vez cada (durante a renderização, como o React
  // recomenda para "ajustar estado quando algo muda"; o efeito abaixo só limpa a URL):
  // - do chat: /agendamentos?match=8&data=2026-11-24&hora=15:00 → abre o formulário preenchido
  // - de uma notificação: /agendamentos?dia=2026-11-24 → abre o calendário nesse dia
  const [params, setParams] = useSearchParams();
  const linkAtual = params.toString();
  const [linkAplicado, setLinkAplicado] = useState(null); // último link já aplicado
  const dataDoLink = params.get('data');
  const diaDoLink = params.get('dia');
  const DATA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

  if (!linkAtual && linkAplicado !== null) {
    setLinkAplicado(null); // URL limpa: o mesmo link pode ser aplicado de novo depois
  } else if (diaDoLink && linkAtual !== linkAplicado) {
    setLinkAplicado(linkAtual);
    if (DATA_VALIDA.test(diaDoLink)) {
      const [ano, mesDoLink, diaDoMes] = diaDoLink.split('-').map(Number);
      setMes(new Date(ano, mesDoLink - 1, 1));
      setSelecionado(new Date(ano, mesDoLink - 1, diaDoMes));
    }
  } else if (dataDoLink && !carregando && linkAtual !== linkAplicado) {
    // espera as trocas carregarem para saber se o match do link é válido
    setLinkAplicado(linkAtual);
    if (trocas.length > 0 && DATA_VALIDA.test(dataDoLink)) {
      const hora = params.get('hora');
      const match = Number(params.get('match'));
      setErroForm('');
      setFormulario({
        agendamento: null,
        inicial: {
          data: dataDoLink,
          hora: /^\d{2}:\d{2}$/.test(hora ?? '') ? hora : null,
          match_id: trocas.some((troca) => troca.id === match) ? match : null,
        },
      });
    }
  }

  // depois de aplicado, tira o link da URL (para um F5 não abrir o formulário de novo)
  useEffect(() => {
    if (linkAplicado && linkAplicado === linkAtual) setParams({}, { replace: true });
  }, [linkAplicado, linkAtual, setParams]);

  useEffect(() => {
    let cancelado = false;
    Promise.all([listarAgendamentos(), listarTrocasAtivas().catch(() => [])])
      .then(([lista, ativas]) => {
        if (cancelado) return;
        setAgendamentos(lista);
        setTrocas(ativas);
      })
      .catch((err) => {
        if (cancelado) return;
        if (err.status === 401 || err.status === 419) {
          navigate('/login', { replace: true });
          return;
        }
        setErro(mensagemDeErro(err));
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [navigate]);

  const eventosPorDia = useMemo(() => {
    const mapa = new Map();
    [...agendamentos]
      .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
      .forEach((item) => {
        const chave = chaveDoDia(new Date(item.inicio));
        mapa.set(chave, [...(mapa.get(chave) ?? []), item]);
      });
    return mapa;
  }, [agendamentos]);

  const proximos = useMemo(
    () =>
      agendamentos
        .filter((item) => new Date(item.inicio) >= agora && item.status !== 'cancelada')
        .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
        .slice(0, 5),
    [agendamentos, agora],
  );

  const doDia = eventosPorDia.get(chaveDoDia(selecionado)) ?? [];
  const tituloDia = selecionado.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  function mudarMes(delta) {
    const novo = new Date(mes.getFullYear(), mes.getMonth() + delta, 1);
    setMes(novo);
    const mesmoMesDeHoje = novo.getFullYear() === agora.getFullYear() && novo.getMonth() === agora.getMonth();
    setSelecionado(mesmoMesDeHoje ? agora : novo);
  }

  function irParaHoje() {
    setMes(new Date(agora.getFullYear(), agora.getMonth(), 1));
    setSelecionado(agora);
  }

  function irParaAgendamento(item) {
    const data = new Date(item.inicio);
    setMes(new Date(data.getFullYear(), data.getMonth(), 1));
    setSelecionado(data);
  }

  function abrirNovo() {
    setErroForm('');
    setFormulario({ agendamento: null });
  }

  function abrirRemarcar(item) {
    setErroForm('');
    setFormulario({ agendamento: item });
  }

  function tratarErroDeSessao(err) {
    if (err.status === 401 || err.status === 419) {
      navigate('/login', { replace: true });
      return true;
    }
    return false;
  }

  async function salvar(dados) {
    const remarcando = formulario?.agendamento ?? null;
    setSalvando(true);
    setErroForm('');
    try {
      const resultado = remarcando
        ? await atualizarAgendamento(remarcando.id, { inicio: dados.inicio, observacao: dados.observacao })
        : await criarAgendamento(dados);

      setAgendamentos((atual) =>
        remarcando ? atual.map((item) => (item.id === resultado.id ? resultado : item)) : [...atual, resultado],
      );
      irParaAgendamento(resultado);
      setFormulario(null);
      setAviso(
        remarcando
          ? 'Novo horário enviado. Aguarde a outra pessoa confirmar.'
          : 'Agendamento criado. Aguarde a outra pessoa confirmar.',
      );
    } catch (err) {
      if (!tratarErroDeSessao(err)) setErroForm(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  // Ações que desfazem algo pedem confirmação em janela própria; as outras executam direto.
  function mudarStatus(item, status, confirmacao) {
    if (agindoRef.current) return;
    if (confirmacao) {
      setPedido({ item, status, ...confirmacao });
      return;
    }
    executarStatus(item, status);
  }

  async function executarStatus(item, status) {
    if (agindoRef.current) return;

    agindoRef.current = true;
    setAgindo(true);
    setErro('');
    setAviso('');
    try {
      const atualizado = await atualizarAgendamento(item.id, { status });
      setAgendamentos((atual) => atual.map((outro) => (outro.id === atualizado.id ? atualizado : outro)));
      setAviso(
        {
          confirmada: 'Agendamento confirmado.',
          concluida: 'Agendamento marcado como concluído.',
          cancelada: 'Agendamento cancelado.',
        }[status],
      );
    } catch (err) {
      if (!tratarErroDeSessao(err)) setErro(mensagemDeErro(err));
    } finally {
      agindoRef.current = false;
      setAgindo(false);
    }
  }

  async function sair() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  const dataInicial = chaveDoDia(selecionado) < chaveDoDia(agora) ? agora : selecionado;

  return (
    <div className="agenda-pagina">
      <Navbar usuario={usuario} onLogout={sair} onEditProfile={() => navigate('/perfil')} />
      <ComBarraLateral>

      <main className="agenda">
        <header className="agenda-cabecalho">
          <h1>Agendamentos</h1>
          <p>Suas trocas combinadas, organizadas por data.</p>
        </header>

        <div className="agenda-barra">
          <button type="button" className="agenda-novo" onClick={abrirNovo} disabled={carregando || trocas.length === 0}>
            + Novo agendamento
          </button>
          {!carregando && trocas.length === 0 && (
            <small>Você precisa de uma troca ativa (match) para agendar.</small>
          )}
        </div>

        {aviso && <p className="agenda-aviso" role="status">{aviso}</p>}
        {erro && <p className="agenda-erro" role="alert">{erro}</p>}

        {carregando ? (
          // mesmo desenho da tela pronta: calendário à esquerda e o painel do dia à direita
          <div className="agenda-corpo">
            <Esqueleto variante="calendario" quantidade={1} rotulo="Carregando agendamentos" />
            <Esqueleto variante="linha" quantidade={2} rotulo="Carregando agendamentos do dia" />
          </div>
        ) : (
          <>
            <div className="agenda-corpo">
              <Calendario
                mes={mes}
                hoje={agora}
                eventosPorDia={eventosPorDia}
                selecionado={selecionado}
                onSelecionar={setSelecionado}
                onMudarMes={mudarMes}
                onIrParaHoje={irParaHoje}
              />

              <aside className="agenda-dia" aria-live="polite">
                <h2>{tituloDia}</h2>
                {doDia.length === 0 ? (
                  <EstadoVazio compacto icone="agenda" titulo="Nada marcado neste dia">
                    {trocas.length > 0 && (
                      <button type="button" className="estado-vazio-btn estado-vazio-btn--secundario" onClick={abrirNovo}>
                        + Agendar
                      </button>
                    )}
                  </EstadoVazio>
                ) : (
                  <ul>
                    {doDia.map((item) => (
                      <li key={item.id}>
                        <CartaoAgendamento agendamento={item} />
                        <Acoes agendamento={item} onRemarcar={abrirRemarcar} onStatus={mudarStatus} onConversar={() => navigate(`/chat?match=${item.match_id}`)} ocupado={agindo} />
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>

            <section className="agenda-proximos">
              <h2>Próximos agendamentos</h2>
              {proximos.length === 0 ? (
                <EstadoVazio
                  compacto
                  icone="agenda"
                  titulo="Nenhum agendamento futuro"
                  texto="Combine um horário com alguém com quem você deu match para fazer a troca."
                />
              ) : (
                <ul>
                  {proximos.map((item) => (
                    <li key={item.id}>
                      <CartaoAgendamento agendamento={item} mostrarData onClick={() => irParaAgendamento(item)} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      {formulario && (
        <AgendamentoForm
          key={formulario.agendamento?.id ?? 'novo'}
          trocas={trocas}
          agendamento={formulario.agendamento}
          inicial={formulario.inicial}
          dataInicial={dataInicial}
          salvando={salvando}
          erro={erroForm}
          onSalvar={salvar}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {pedido && (
        <ConfirmarAcao
          titulo={pedido.titulo}
          mensagem={pedido.mensagem}
          rotuloConfirmar={pedido.rotulo}
          perigo
          onConfirmar={() => {
            const { item, status } = pedido;
            setPedido(null);
            executarStatus(item, status);
          }}
          onCancelar={() => setPedido(null)}
        />
      )}
      </ComBarraLateral>
    </div>
  );
}
