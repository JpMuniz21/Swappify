import { useEffect, useState } from 'react';
import { listarNaoLidas } from '../services/chatService';

// Avisa o app (barra lateral) que mensagens foram lidas, para o contador atualizar na hora.
const EVENTO = 'swappify:mensagens-lidas';
const INTERVALO = 30000; // de quanto em quanto tempo confere mensagens novas (30 s)

export function avisarMensagensLidas() {
  window.dispatchEvent(new Event(EVENTO));
}

// Total de mensagens não lidas: carrega ao montar, a cada 30 s (só com a aba visível)
// e sempre que o chat avisa que leu alguma conversa.
export function useMensagensNaoLidas() {
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let ativo = true;

    function atualizar() {
      if (document.visibilityState === 'hidden') return;
      listarNaoLidas()
        .then((resposta) => { if (ativo) setTotal(resposta?.total ?? 0); })
        .catch(() => { /* sem contador é melhor que um erro na tela */ });
    }

    atualizar();
    const timer = setInterval(atualizar, INTERVALO);
    window.addEventListener(EVENTO, atualizar);
    document.addEventListener('visibilitychange', atualizar);

    return () => {
      ativo = false;
      clearInterval(timer);
      window.removeEventListener(EVENTO, atualizar);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);

  return total;
}
