import './Avaliacoes.css';

// Estrelas de 0 a 5 com meia estrela (ex.: 4.5). Só para mostrar; para escolher a nota
// o formulário de avaliar usa botões próprios.
export default function Estrelas({ nota = 0, tamanho = 16, className = '' }) {
  const valor = Math.max(0, Math.min(5, Number(nota) || 0));

  return (
    <span className={`estrelas ${className}`} role="img" aria-label={`${valor.toLocaleString('pt-BR')} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((posicao) => {
        // quanto desta estrela fica pintado: 0, 50% ou 100%
        const preenchido = valor >= posicao ? 100 : valor >= posicao - 0.5 ? 50 : 0;
        return (
          <span key={posicao} className="estrela" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
            <svg viewBox="0 0 24 24" className="estrela-fundo">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            <span className="estrela-cheia" style={{ width: `${preenchido}%` }}>
              <svg viewBox="0 0 24 24" style={{ width: tamanho, height: tamanho }}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}
