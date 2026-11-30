import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './FotoAmpliada.css';

// Mostra uma foto em tela cheia sobre o app (posts do Feed, foto de perfil, chat, portfólio).
// Fecha no X, no Esc ou clicando fora da foto.
export default function FotoAmpliada({ src, alt = '', legenda, onClose }) {
  useEffect(() => {
    function aoTeclar(e) {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // não fecha junto um modal aberto por baixo
      onClose();
    }
    document.addEventListener('keydown', aoTeclar);

    // trava a rolagem da página enquanto a foto está aberta
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = overflowAnterior;
    };
  }, [onClose]);

  if (!src) return null;

  // portal: fica por cima de tudo, mesmo se quem abriu estiver dentro de um card com overflow
  return createPortal(
    <div
      className="foto-ampliada"
      role="dialog"
      aria-modal="true"
      aria-label={legenda || alt || 'Foto ampliada'}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button type="button" className="foto-ampliada-fechar" onClick={onClose} aria-label="Fechar foto" autoFocus>
        ✕
      </button>
      <figure className="foto-ampliada-figura">
        <img src={src} alt={alt} />
        {legenda && <figcaption>{legenda}</figcaption>}
      </figure>
    </div>,
    document.body
  );
}
