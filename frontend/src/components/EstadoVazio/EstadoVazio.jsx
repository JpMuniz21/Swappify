import './EstadoVazio.css';

const ICONES = {
  post: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  busca: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  conversa: (
    <>
      <path d="M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4Z" />
      <path d="M8 11h8M8 14.5h5" />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 11h18" />
    </>
  ),
};

// Tela de "não tem nada aqui": ícone, frase amigável e (opcional) um botão com o próximo passo.
// `compacto` é para espaços menores (ex.: a lista de um dia na agenda).
export default function EstadoVazio({ icone = 'busca', titulo, texto, children, compacto = false }) {
  return (
    <div className={`estado-vazio${compacto ? ' estado-vazio--compacto' : ''}`} role="status">
      <div className="estado-vazio-icone" aria-hidden="true">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ICONES[icone]}
        </svg>
      </div>
      {titulo && <p className="estado-vazio-titulo">{titulo}</p>}
      {texto && <p className="estado-vazio-texto">{texto}</p>}
      {children && <div className="estado-vazio-acoes">{children}</div>}
    </div>
  );
}
