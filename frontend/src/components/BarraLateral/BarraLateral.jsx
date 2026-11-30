import { useState } from 'react';
import { NavLink, useOutletContext } from 'react-router-dom';
import avatarPadrao from '../../assets/avatar-padrao.svg';
import logo from '../../assets/logo-swappify.svg';
import { useMensagensNaoLidas } from '../../utils/mensagensNaoLidas';
import './BarraLateral.css';

// ícones iguais em todo o app: coração = Favoritos, raio = Match, estrela = só avaliações
const ICONES = {
  busca: (
    <>
      <circle cx="10" cy="10" r="6" />
      <path d="m15 15 5 5" />
    </>
  ),
  raio: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
  mensagem: <path d="M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4Z" />,
  coracao: <path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 5 2 10 8 15 6-5 12-10 8-15Z" />,
  troca: (
    <>
      <path d="M4 7h16l-4-4M20 17H4l4 4" />
      <path d="M20 7v4M4 17v-4" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 11h18" />
    </>
  ),
  recolher: <path d="m15 6-6 6 6 6" />,
  expandir: <path d="m9 6 6 6-6 6" />,
  ajustes: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z" />
    </>
  ),
};

const ITENS = [
  { para: '/feed', icone: 'busca', texto: 'Descobrir' },
  { para: '/match', icone: 'raio', texto: 'Matches' },
  { para: '/chat', icone: 'mensagem', texto: 'Mensagens' },
  { para: '/favoritos', icone: 'coracao', texto: 'Favoritos' },
  { para: '/minhas-trocas', icone: 'troca', texto: 'Minhas Trocas' },
  { para: '/agendamentos', icone: 'agenda', texto: 'Agendamentos' },
  { para: '/configuracoes', icone: 'ajustes', texto: 'Configurações' },
];

function Icone({ tipo }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONES[tipo]}
    </svg>
  );
}

// Menu lateral comum a todas as telas logadas.
// - computador: lateral fixa à esquerda (só o conteúdo rola)
// - tablet: encolhe para só os ícones
// - celular: vira uma barra de ícones no rodapé, como no Instagram
// `compacta` deixa só os ícones mesmo em tela grande (no Chat, que precisa de espaço, ou quando a pessoa recolhe)
// `onAlternar` mostra o botão de recolher/expandir (o Chat não passa: lá ela fica sempre recolhida)
function BarraLateral({ usuario, compacta, onAlternar }) {
  const naoLidas = useMensagensNaoLidas();
  const nome = usuario?.name ?? 'Meu perfil';
  const avatar = usuario?.avatar_url || avatarPadrao;
  const classeItem = ({ isActive }) => `barra-lateral-item${isActive ? ' barra-lateral-item--ativo' : ''}`;

  return (
    <aside className={`barra-lateral${compacta ? ' barra-lateral--compacta' : ''}`} aria-label="Navegação lateral">
      {/* `end`: o perfil de outra pessoa (/perfil/5) não marca "meu perfil" como ativo */}
      <NavLink to="/perfil" end className="barra-lateral-perfil" data-dica="Meu perfil">
        <img src={avatar} alt="" className="barra-lateral-avatar" />
        <span className="barra-lateral-perfil-texto">
          <strong>{nome}</strong>
          <small>Ver meu perfil</small>
        </span>
      </NavLink>

      <nav className="barra-lateral-menu" aria-label="Menu principal">
        {ITENS.map((item) => (
          <NavLink
            key={item.para}
            to={item.para}
            className={classeItem}
            data-dica={item.texto}
            aria-label={item.para === '/chat' && naoLidas ? `${item.texto} (${naoLidas} não lidas)` : item.texto}
          >
            <Icone tipo={item.icone} />
            <span className="barra-lateral-texto">{item.texto}</span>
            {/* quantas mensagens novas chegaram */}
            {item.para === '/chat' && naoLidas > 0 && (
              <span className="barra-lateral-contador" aria-hidden="true">{naoLidas > 99 ? '99+' : naoLidas}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {onAlternar && (
        <button
          type="button"
          className="barra-lateral-item barra-lateral-alternar"
          onClick={onAlternar}
          aria-label={compacta ? 'Expandir menu' : 'Recolher menu'}
          aria-expanded={!compacta}
          data-dica="Expandir menu"
        >
          <Icone tipo={compacta ? 'expandir' : 'recolher'} />
          <span className="barra-lateral-texto">Recolher menu</span>
        </button>
      )}

      <div className="barra-lateral-anuncio" aria-label="Anúncio">
        <div className="barra-lateral-anuncio-arte">
          <img src={logo} alt="" />
          <span>Seu talento vale<br /><strong>uma nova troca.</strong></span>
        </div>
        <strong>Anuncie com Swappify</strong>
      </div>
    </aside>
  );
}

// Envolve o conteúdo da página e põe a barra lateral ao lado.
// O usuário vem da RotaProtegida; a página pode passar o seu (ex.: Perfil, que atualiza a foto na hora).
const CHAVE_RECOLHIDA = 'swappify:lateral-recolhida';

// a escolha de recolher fica salva no navegador e vale para todas as telas
function lerRecolhida() {
  try {
    return localStorage.getItem(CHAVE_RECOLHIDA) === '1';
  } catch {
    return false;
  }
}

export default function ComBarraLateral({ usuario, compacta = false, children }) {
  const contexto = useOutletContext();
  const usuarioAtual = usuario ?? contexto?.usuario;
  const [recolhida, setRecolhida] = useState(lerRecolhida);

  function alternar() {
    const nova = !recolhida;
    setRecolhida(nova);
    try {
      localStorage.setItem(CHAVE_RECOLHIDA, nova ? '1' : '0');
    } catch {
      // sem acesso ao armazenamento: vale só até recarregar a página
    }
  }

  return (
    <div className={`com-lateral${compacta ? ' com-lateral--compacta' : ''}`}>
      <BarraLateral
        usuario={usuarioAtual}
        compacta={compacta || recolhida}
        onAlternar={compacta ? undefined : alternar}
      />
      <div className="com-lateral-conteudo">{children}</div>
    </div>
  );
}
