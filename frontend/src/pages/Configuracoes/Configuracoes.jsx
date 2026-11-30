import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import ComBarraLateral from '../../components/BarraLateral/BarraLateral';
import { atualizarPerfil, excluirConta, logout } from '../../services/authService';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import '../../components/AgendamentoForm/AgendamentoForm.css';
import '../../components/ConfirmarAcao/ConfirmarAcao.css';
import './Configuracoes.css';

const CHAVE_PREFERENCIAS = 'swappify.preferencias';

const preferenciasIniciais = {
  mensagens: true,
  propostas: true,
  favoritos: false,
  atualizacoes: false,
};

const NOTIFICACOES = [
  { id: 'mensagens', titulo: 'Mensagens', descricao: 'Quando alguém enviar uma mensagem.' },
  { id: 'propostas', titulo: 'Novas propostas', descricao: 'Quando alguém propuser uma troca.' },
  { id: 'favoritos', titulo: 'Favoritos', descricao: 'Atualizações dos itens favoritos.' },
  { id: 'atualizacoes', titulo: 'Atualizações', descricao: 'Novidades e avisos do Swappify.' },
];

const secoes = [
  { id: 'conta', nome: 'Minha conta' },
  { id: 'trocas', nome: 'Preferências de troca' },
  { id: 'notificacoes', nome: 'Notificações' },
  { id: 'seguranca', nome: 'Privacidade e segurança' },
];

// Ícones SVG no mesmo estilo utilizado no Navbar
function IconeSecao({ id }) {
  const propriedades = {
    viewBox: '0 0 24 24',
    width: 22,
    height: 22,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (id) {
    case 'conta':
      return (
        <svg {...propriedades}>
          <circle cx="12" cy="6" r="4" />
          <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
        </svg>
      );
    case 'notificacoes':
      return (
        <svg {...propriedades}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
      );
    case 'seguranca':
      return (
        <svg {...propriedades}>
          <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'trocas':
      return (
        <svg {...propriedades}>
          <path d="M17 4l4 4-4 4" />
          <path d="M3 8h18" />
          <path d="M7 20l-4-4 4-4" />
          <path d="M21 16H3" />
        </svg>
      );
    default:
      return null;
  }
}

function lerPreferencias() {
  try {
    const salvas = localStorage.getItem(CHAVE_PREFERENCIAS);
    return salvas ? { ...preferenciasIniciais, ...JSON.parse(salvas) } : preferenciasIniciais;
  } catch {
    return preferenciasIniciais;
  }
}

function TituloSecao({ id, titulo, descricao }) {
  return (
    <div className="settings-titulo-secao">
      <span className="settings-icone-grande">
        <IconeSecao id={id} />
      </span>
      <div>
        <h2>{titulo}</h2>
        <p>{descricao}</p>
      </div>
    </div>
  );
}

const SENHA_MINIMA = 8;
const SENHAS_VAZIAS = { atual: '', nova: '', confirmacao: '' };

// Troca de senha (PATCH /me com a senha atual). A sessão deste navegador continua aberta;
// as outras sessões da conta saem na próxima vez que acessarem.
// As mensagens são feitas aqui porque as do backend vêm em inglês.
function TrocarSenha() {
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const [senhas, setSenhas] = useState(SENHAS_VAZIAS);
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [salvando, setSalvando] = useState(false);

  function mudar(campo, valor) {
    setSenhas((atual) => ({ ...atual, [campo]: valor }));
    setErro('');
  }

  function fechar() {
    setAberto(false);
    setSenhas(SENHAS_VAZIAS);
    setErro('');
    setMostrar(false);
  }

  async function salvar(e) {
    e.preventDefault();
    if (salvando) return;
    if (senhas.nova.length < SENHA_MINIMA) {
      setErro(`A nova senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`);
      return;
    }
    if (senhas.nova !== senhas.confirmacao) {
      setErro('A confirmação não é igual à nova senha.');
      return;
    }
    if (senhas.nova === senhas.atual) {
      setErro('A nova senha precisa ser diferente da atual.');
      return;
    }

    setSalvando(true);
    try {
      await atualizarPerfil({
        current_password: senhas.atual,
        password: senhas.nova,
        password_confirmation: senhas.confirmacao,
      });
      fechar();
      setSucesso('Senha alterada! Use a nova senha no próximo login.');
    } catch (falha) {
      if (falha.status === 401 || falha.status === 419) {
        navigate('/login', { replace: true });
        return;
      }
      setErro(falha.errors?.current_password
        ? 'A senha atual está incorreta.'
        : falha.errors?.password
          ? `A nova senha precisa ter pelo menos ${SENHA_MINIMA} caracteres e ser igual à confirmação.`
          : 'Não foi possível trocar a senha. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="settings-card">
      <div className="settings-option">
        <div className="settings-option-texto">
          <h3>Senha</h3>
          <p>{sucesso || 'Troque a senha que você usa para entrar no Swappify.'}</p>
        </div>
        {!aberto && (
          <button
            type="button"
            className="settings-botao-secundario"
            onClick={() => { setAberto(true); setSucesso(''); }}
          >
            Trocar senha
          </button>
        )}
      </div>

      {aberto && (
        <form className="settings-senha-form" onSubmit={salvar} noValidate>
          <label className="settings-campo">
            Senha atual
            <input
              type={mostrar ? 'text' : 'password'}
              value={senhas.atual}
              onChange={(e) => mudar('atual', e.target.value)}
              autoComplete="current-password"
              autoFocus
              required
            />
          </label>
          <label className="settings-campo">
            Nova senha
            <input
              type={mostrar ? 'text' : 'password'}
              value={senhas.nova}
              onChange={(e) => mudar('nova', e.target.value)}
              autoComplete="new-password"
              minLength={SENHA_MINIMA}
              required
            />
            <small>Pelo menos {SENHA_MINIMA} caracteres.</small>
          </label>
          <label className="settings-campo">
            Confirme a nova senha
            <input
              type={mostrar ? 'text' : 'password'}
              value={senhas.confirmacao}
              onChange={(e) => mudar('confirmacao', e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <label className="settings-mostrar">
            <input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />
            Mostrar senhas
          </label>

          {erro && <p className="settings-aviso-erro" role="alert">{erro}</p>}

          <div className="settings-senha-acoes">
            <button type="button" className="settings-botao-secundario" onClick={fechar} disabled={salvando}>
              Cancelar
            </button>
            <button
              type="submit"
              className="settings-botao-link"
              disabled={salvando || !senhas.atual || !senhas.nova || !senhas.confirmacao}
            >
              {salvando ? 'Salvando…' : 'Salvar nova senha'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// Confirmação da exclusão da conta: pede a senha (o backend exige) e explica o que some.
function ExcluirContaModal({ onCancelar, onExcluida }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    function aoTeclar(e) {
      if (e.key === 'Escape' && !excluindo) onCancelar();
    }
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [onCancelar, excluindo]);

  async function confirmar(e) {
    e.preventDefault();
    if (!senha || excluindo) return;
    setExcluindo(true);
    setErro('');
    try {
      await excluirConta(senha);
      onExcluida();
    } catch (falha) {
      setErro(falha.status === 422 ? 'Senha incorreta.' : 'Não foi possível excluir a conta. Tente novamente.');
      setExcluindo(false);
    }
  }

  return (
    <div
      className="agenda-modal-fundo confirmar-acao-fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !excluindo) onCancelar();
      }}
    >
      <form
        className="agenda-modal agenda-confirmar"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="excluir-conta-titulo"
        onSubmit={confirmar}
      >
        <h2 id="excluir-conta-titulo">Excluir sua conta?</h2>
        <p className="agenda-confirmar-texto">
          Seu perfil, serviços, portfólio, publicações, matches e conversas serão apagados.
          Essa ação não pode ser desfeita.
        </p>

        <label className="agenda-form-campo">
          Digite sua senha para confirmar
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </label>
        {erro && <p className="agenda-form-erro" role="alert">{erro}</p>}

        <div className="agenda-form-acoes">
          <button type="button" className="agenda-form-voltar" onClick={onCancelar} disabled={excluindo}>
            Voltar
          </button>
          <button type="submit" className="agenda-form-salvar agenda-confirmar-perigo" disabled={!senha || excluindo}>
            {excluindo ? 'Excluindo…' : 'Excluir conta'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Configuracoes() {
  const navigate = useNavigate();
  const { usuario } = useOutletContext() ?? {};
  const [secao, setSecao] = useState('conta');
  const [preferencias, setPreferencias] = useState(lerPreferencias);
  const [salvo, setSalvo] = useState(false);
  const [excluindoConta, setExcluindoConta] = useState(false);
  const [aviso, setAviso] = useState('');

  // as preferências são salvas assim que mudam (não precisa de botão "Salvar")
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(preferencias));
    } catch {
      // O navegador pode bloquear o armazenamento.
    }
  }, [preferencias]);

  function alternarPreferencia(chave) {
    setPreferencias((atual) => ({ ...atual, [chave]: !atual[chave] }));
    setSalvo(true);
  }

  async function sair() {
    try {
      await logout();
      navigate('/login');
    } catch {
      setAviso('Não foi possível sair. Tente novamente.');
    }
  }

  const avatar = usuario?.avatar_url || avatarPadrao;
  const local = usuario?.localizacao;
  const disponibilidade = usuario?.disponibilidade;
  const textoLocal = local
    ? [local.bairro, [local.cidade, local.estado].filter(Boolean).join(' - ')].filter(Boolean).join(', ')
    : '';

  return (
    <div className="settings-page">
      <Navbar usuario={usuario} onLogout={sair} onEditProfile={() => navigate('/perfil')} />
      <ComBarraLateral>
        <main className="settings-main">
          <div className="settings-intro">
            <h1>Configurações</h1>
            <p>Personalize sua experiência no Swappify.</p>
          </div>

          {aviso && <p className="settings-aviso-erro" role="alert">{aviso}</p>}

          <div className="settings-layout">
            <nav className="settings-menu" aria-label="Seções das configurações">
              {secoes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={secao === item.id ? 'settings-menu-item ativo' : 'settings-menu-item'}
                  aria-current={secao === item.id ? 'true' : undefined}
                  onClick={() => setSecao(item.id)}
                >
                  <span className="settings-menu-icone">
                    <IconeSecao id={item.id} />
                  </span>
                  <span className="settings-menu-nome">{item.nome}</span>
                  <span className="settings-menu-seta" aria-hidden="true">›</span>
                </button>
              ))}
            </nav>

            {/* key: a seção nova entra com a animação de fade */}
            <section className="settings-content" key={secao}>
              {secao === 'conta' && (
                <>
                  <TituloSecao id="conta" titulo="Minha conta" descricao="Seus dados de acesso e de perfil." />

                  <div className="settings-card">
                    <div className="settings-info-conta">
                      <img src={avatar} alt="" className="settings-avatar" />
                      <div className="settings-info-texto">
                        <h3>{usuario?.name ?? 'Seu perfil'}</h3>
                        {usuario?.profession && <p>{usuario.profession}</p>}
                        {usuario?.email && <p className="settings-email">{usuario.email}</p>}
                      </div>
                      <Link to="/perfil" className="settings-botao-link">Editar perfil</Link>
                    </div>
                  </div>

                  <div className="settings-card settings-card--linha">
                    <div className="settings-option">
                      <div className="settings-option-texto">
                        <h3>Sair da conta</h3>
                        <p>Encerra a sessão neste navegador.</p>
                      </div>
                      <button type="button" className="settings-botao-secundario" onClick={sair}>
                        Sair
                      </button>
                    </div>
                  </div>
                </>
              )}

              {secao === 'trocas' && (
                <>
                  <TituloSecao
                    id="trocas"
                    titulo="Preferências de troca"
                    descricao="Onde e quando você pode fazer suas trocas. Aparece no seu perfil e nos filtros do Feed."
                  />

                  <div className="settings-card">
                    <dl className="settings-resumo">
                      <div>
                        <dt>Localização</dt>
                        <dd>{textoLocal || <span className="settings-vazio">Não informada</span>}</dd>
                      </div>
                      <div>
                        <dt>Dias</dt>
                        <dd>{disponibilidade?.dias || <span className="settings-vazio">Não informados</span>}</dd>
                      </div>
                      <div>
                        <dt>Horários</dt>
                        <dd>{disponibilidade?.horarios || <span className="settings-vazio">Não informados</span>}</dd>
                      </div>
                      <div>
                        <dt>Atendimento</dt>
                        <dd>{disponibilidade?.atendimentos || <span className="settings-vazio">Não informado</span>}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="settings-acoes">
                    <p className="settings-ajuda">
                      {disponibilidade
                        ? 'Essas informações ajudam outras pessoas a encontrar trocas compatíveis com você.'
                        : 'Preencha sua disponibilidade para aparecer no filtro de atendimento do Feed.'}
                    </p>
                    <Link to="/perfil" className="settings-botao-link">Editar no perfil</Link>
                  </div>
                </>
              )}

              {secao === 'notificacoes' && (
                <>
                  <TituloSecao id="notificacoes" titulo="Notificações" descricao="Escolha os avisos que deseja receber." />

                  <div className="settings-card">
                    {NOTIFICACOES.map((item) => (
                      <div className="settings-option" key={item.id}>
                        <div className="settings-option-texto">
                          <h3>{item.titulo}</h3>
                          <p>{item.descricao}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={preferencias[item.id]}
                          aria-label={item.titulo}
                          className={preferencias[item.id] ? 'settings-switch ligado' : 'settings-switch'}
                          onClick={() => alternarPreferencia(item.id)}
                        >
                          <span />
                        </button>
                      </div>
                    ))}
                  </div>

                  <p className="settings-salvo" role="status">
                    {salvo ? '✓ Salvo automaticamente neste navegador.' : 'As escolhas são salvas automaticamente neste navegador.'}
                  </p>
                </>
              )}

              {secao === 'seguranca' && (
                <>
                  <TituloSecao id="seguranca" titulo="Privacidade e segurança" descricao="Gerencie o acesso à sua conta." />

                  <TrocarSenha />

                  <div className="settings-card">
                    <div className="settings-option">
                      <div className="settings-option-texto">
                        <h3>Quem vê seus dados</h3>
                        <p>Seu e-mail, bairro e CEP não aparecem no seu perfil público.</p>
                      </div>
                    </div>
                  </div>

                  <div className="settings-card settings-perigo">
                    <div className="settings-option">
                      <div className="settings-option-texto">
                        <h3>Excluir conta</h3>
                        <p>Apaga sua conta e tudo o que você publicou no Swappify. Não dá para desfazer.</p>
                      </div>
                      <button type="button" className="settings-botao-perigo" onClick={() => setExcluindoConta(true)}>
                        Excluir conta
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </main>
      </ComBarraLateral>

      {excluindoConta && (
        <ExcluirContaModal
          onCancelar={() => setExcluindoConta(false)}
          onExcluida={() => navigate('/login', { replace: true })}
        />
      )}
    </div>
  );
}
