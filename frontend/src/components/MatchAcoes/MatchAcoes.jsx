import adesivoCoracao from '../../assets/adesivo-coracao.svg';
import adesivoX from '../../assets/adesivo-x.svg';
import './MatchAcoes.css';

/**
 * Barra de ações do Match, sempre com o nome embaixo de cada botão:
 * Pular | Dar match (ação principal, no centro) | Favoritar.
 * O Desfazer fica fora do grupo, à esquerda, para o Dar match continuar exatamente no meio.
 */
export default function MatchAcoes({
  onVoltar,
  onPass,
  onFavoritar,
  onMatch,
  podevoltar,
  desabilitado = false,
}) {
  return (
    <div className="match-acoes" role="group" aria-label="O que você quer fazer com este perfil?">
      <button
        type="button"
        id="btn-match-voltar"
        className="match-acao match-acao--voltar"
        onClick={onVoltar}
        disabled={!podevoltar || desabilitado}
        title="Voltar para o perfil que você pulou"
      >
        <span className="match-acao-circulo" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="1 4 1 10 7 10" />
            <path d="M3.51 15a9 9 0 1 0 .49-3.5" />
          </svg>
        </span>
        <span className="match-acao-rotulo">Desfazer</span>
      </button>

      <button
        type="button"
        id="btn-match-pass"
        className="match-acao match-acao--pass"
        onClick={onPass}
        disabled={desabilitado}
        title="Pular: não tenho interesse agora (atalho: seta ←)"
      >
        <span className="match-acao-circulo" aria-hidden="true">
          <img src={adesivoX} alt="" className="match-acao-adesivo" />
        </span>
        <span className="match-acao-rotulo">Pular</span>
      </button>

      <button
        type="button"
        id="btn-match-dar-match"
        className="match-acao match-acao--match"
        onClick={onMatch}
        disabled={desabilitado}
        title="Dar match: mostrar que você quer trocar com essa pessoa (atalho: seta →)"
      >
        <span className="match-acao-circulo" aria-hidden="true">👍</span>
        <span className="match-acao-rotulo">Dar match</span>
      </button>

      <button
        type="button"
        id="btn-match-like"
        className="match-acao match-acao--favoritar"
        onClick={onFavoritar}
        disabled={desabilitado}
        title="Favoritar: salvar este serviço para ver depois"
      >
        <span className="match-acao-circulo" aria-hidden="true">
          <img src={adesivoCoracao} alt="" className="match-acao-adesivo" />
        </span>
        <span className="match-acao-rotulo">Favoritar</span>
      </button>
    </div>
  );
}
