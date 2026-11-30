import './CarregandoPagina.css';

// Aparece enquanto o código de uma página é baixado (só na primeira vez que ela é aberta).
// O indicador só surge depois de um instante, para não piscar quando o carregamento é rápido.
export default function CarregandoPagina() {
  return (
    <div className="carregando-pagina" role="status" aria-label="Carregando página">
      <span className="carregando-pagina-indicador" aria-hidden="true" />
    </div>
  );
}
