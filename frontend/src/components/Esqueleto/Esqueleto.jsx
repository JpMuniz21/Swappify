import './Esqueleto.css';

// Blocos cinza piscando no formato do conteúdo que ainda está carregando
// (no lugar de "Carregando…"), para a tela não "pular" quando os dados chegam.
//
// variante:
// - "post": card de publicação (avatar, nome, texto e imagem) — Feed
// - "card": card de grade (imagem em cima, duas linhas embaixo) — Favoritos
// - "linha": item de lista (avatar + duas linhas) — Chat, Agendamentos
// - "calendario": quadro de mês (cabeçalho + grade 7×5) — Agendamentos
export default function Esqueleto({ variante = 'linha', quantidade = 3, rotulo = 'Carregando…' }) {
  const itens = Array.from({ length: quantidade }, (_, i) => i);

  return (
    <div className={`esqueleto esqueleto--${variante}`} role="status" aria-label={rotulo}>
      {itens.map((i) => (
        <div className="esqueleto-item" key={i} aria-hidden="true">
          {variante === 'post' && (
            <>
              <div className="esqueleto-cabecalho">
                <span className="esqueleto-bloco esqueleto-circulo" />
                <div className="esqueleto-linhas">
                  <span className="esqueleto-bloco esqueleto-linha" style={{ width: '40%' }} />
                  <span className="esqueleto-bloco esqueleto-linha esqueleto-linha--fina" style={{ width: '25%' }} />
                </div>
              </div>
              <span className="esqueleto-bloco esqueleto-linha" style={{ width: '92%' }} />
              <span className="esqueleto-bloco esqueleto-linha" style={{ width: '70%' }} />
              <span className="esqueleto-bloco esqueleto-imagem" />
            </>
          )}

          {variante === 'card' && (
            <>
              <span className="esqueleto-bloco esqueleto-imagem esqueleto-imagem--card" />
              <span className="esqueleto-bloco esqueleto-linha" style={{ width: '70%' }} />
              <span className="esqueleto-bloco esqueleto-linha esqueleto-linha--fina" style={{ width: '45%' }} />
            </>
          )}

          {variante === 'calendario' && (
            <>
              <div className="esqueleto-calendario-topo">
                <span className="esqueleto-bloco esqueleto-linha" style={{ width: '35%', height: 16 }} />
                <span className="esqueleto-bloco esqueleto-circulo esqueleto-circulo--pequeno" />
                <span className="esqueleto-bloco esqueleto-circulo esqueleto-circulo--pequeno" />
              </div>
              <div className="esqueleto-calendario-grade">
                {Array.from({ length: 35 }, (_, dia) => (
                  <span key={dia} className="esqueleto-bloco esqueleto-calendario-dia" />
                ))}
              </div>
            </>
          )}

          {variante === 'linha' && (
            <div className="esqueleto-cabecalho">
              <span className="esqueleto-bloco esqueleto-circulo" />
              <div className="esqueleto-linhas">
                <span className="esqueleto-bloco esqueleto-linha" style={{ width: `${60 - (i % 3) * 12}%` }} />
                <span className="esqueleto-bloco esqueleto-linha esqueleto-linha--fina" style={{ width: '35%' }} />
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
