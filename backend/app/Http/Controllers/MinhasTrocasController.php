<?php

namespace App\Http\Controllers;

use App\Models\Agendamento;
use App\Models\Avaliacao;
use App\Models\Interesse;
use App\Models\Servico;
use App\Models\SolicitacaoRecusada;
use App\Models\Troca;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

// Tela "Minhas Trocas": junta numa lista só
// - as trocas (matches) da pessoa, com o status calculado pelos agendamentos:
//     cancelada    → o match foi desfeito
//     concluida    → já tem algum agendamento concluído (a troca aconteceu)
//     em_andamento → match ativo, ainda sem agendamento concluído
// - as solicitações recebidas (aguardando_voce): alguém favoritou um serviço meu,
//   mas eu ainda não favoritei nada dessa pessoa (não há match entre nós).
//   Aceitar = favoritar um serviço dela, o que cria o match.
class MinhasTrocasController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $meuId = $request->user()->id;

        $matches = Troca::query()
            ->with(['usuario1.localizacao', 'usuario2.localizacao', 'servico1.categoria', 'servico2.categoria'])
            ->where(fn ($q) => $q->where('usuario_1_id', $meuId)->orWhere('usuario_2_id', $meuId))
            ->get();

        $agendamentosPorMatch = Agendamento::query()
            ->whereIn('match_id', $matches->pluck('id'))
            ->orderBy('inicio')
            ->get()
            ->groupBy('match_id');

        // encontros que eu já avaliei (para saber o que ainda falta avaliar)
        $jaAvaliei = Avaliacao::query()
            ->where('avaliador_id', $meuId)
            ->whereIn('agendamento_id', $agendamentosPorMatch->flatten()->pluck('id'))
            ->pluck('agendamento_id')
            ->flip();

        $trocas = $matches->map(fn (Troca $match) => $this->troca(
            $match,
            $meuId,
            $agendamentosPorMatch->get($match->id, collect()),
            $jaAvaliei
        ));

        // quem já tem (ou já teve) match comigo não aparece como solicitação
        $parceiros = $matches
            ->flatMap(fn (Troca $match) => [$match->usuario_1_id, $match->usuario_2_id])
            ->reject(fn ($id) => $id === $meuId)
            ->unique()
            ->values();

        $solicitacoes = Interesse::query()
            ->with(['usuario.localizacao', 'usuario.servicos.categoria', 'servico.categoria'])
            ->where('status', 'ativo')
            ->where('usuario_id', '!=', $meuId)
            ->whereNotIn('usuario_id', $parceiros)
            // solicitações que eu recusei não voltam
            ->whereNotIn('usuario_id', SolicitacaoRecusada::query()->where('usuario_id', $meuId)->select('interessado_id'))
            ->whereHas('servico', fn ($q) => $q->where('usuario_id', $meuId))
            ->orderByDesc('data_criacao')
            ->get()
            ->groupBy('usuario_id') // uma solicitação por pessoa, mesmo que ela tenha favoritado vários serviços meus
            ->map(fn (Collection $interesses) => $this->solicitacao($interesses));

        $lista = $trocas->concat($solicitacoes->values())
            ->sortByDesc('data_inicio')
            ->values();

        return response()->json([
            'data' => $lista,
            'meta' => [
                'metricas' => [
                    'ativas' => $lista->where('status', 'em_andamento')->count(),
                    'aguardando' => $lista->where('status', 'aguardando_voce')->count(),
                    'concluidas' => $lista->where('status', 'concluida')->count(),
                ],
            ],
        ]);
    }

    // POST /me/solicitacoes/{usuario}/recusar: esconde a solicitação dessa pessoa da minha lista.
    // Ela não é avisada; se eu mudar de ideia, dá para desfazer (DELETE) ou favoritar um serviço dela.
    public function recusar(Request $request, User $usuario): JsonResponse
    {
        abort_if($usuario->id === $request->user()->id, 422, 'Não dá para recusar a si mesmo.');

        SolicitacaoRecusada::query()->firstOrCreate([
            'usuario_id' => $request->user()->id,
            'interessado_id' => $usuario->id,
        ]);

        return response()->json(['message' => 'Solicitação recusada.']);
    }

    // DELETE /me/solicitacoes/{usuario}/recusar: desfaz (a solicitação volta a aparecer)
    public function desfazerRecusa(Request $request, User $usuario): JsonResponse
    {
        SolicitacaoRecusada::query()
            ->where('usuario_id', $request->user()->id)
            ->where('interessado_id', $usuario->id)
            ->delete();

        return response()->json(['message' => 'Recusa desfeita.']);
    }

    private function troca(Troca $match, int $meuId, Collection $agendamentos, Collection $jaAvaliei): array
    {
        $souUsuario1 = $match->usuario_1_id === $meuId;
        $concluidos = $agendamentos->where('status', 'concluida');

        // o encontro concluído mais recente que ainda posso avaliar (dentro dos 14 dias)
        $paraAvaliar = $concluidos
            ->reject(fn (Agendamento $a) => $jaAvaliei->has($a->id))
            ->filter(fn (Agendamento $a) => Avaliacao::prazoPara($a)->isFuture())
            ->last();

        $status = match (true) {
            $match->status !== 'ativo' => 'cancelada',
            $concluidos->isNotEmpty() => 'concluida',
            default => 'em_andamento',
        };

        $proximo = $agendamentos
            ->whereIn('status', ['pendente', 'confirmada'])
            ->first(fn (Agendamento $a) => $a->inicio->isFuture());

        return [
            'id' => "troca-{$match->id}",
            'tipo' => 'troca',
            'match_id' => $match->id,
            'status' => $status,
            'data_inicio' => $match->data_match,
            'concluida_em' => $concluidos->last()?->inicio,
            'proximo_agendamento' => $proximo ? $this->agendamento($proximo) : null,
            'avaliacao' => [
                'pendente' => $paraAvaliar ? [
                    'agendamento_id' => $paraAvaliar->id,
                    'prazo' => Avaliacao::prazoPara($paraAvaliar),
                ] : null,
                'enviada' => $concluidos->contains(fn (Agendamento $a) => $jaAvaliei->has($a->id)),
            ],
            'agendamentos' => $agendamentos->map(fn (Agendamento $a) => $this->agendamento($a))->values(),
            'outro' => $this->pessoa($souUsuario1 ? $match->usuario2 : $match->usuario1),
            'meus_servicos' => [$this->servico($souUsuario1 ? $match->servico1 : $match->servico2)],
            'servicos_do_outro' => [$this->servico($souUsuario1 ? $match->servico2 : $match->servico1)],
        ];
    }

    private function solicitacao(Collection $interesses): array
    {
        $outro = $interesses->first()->usuario;

        return [
            'id' => "solicitacao-{$outro->id}",
            'tipo' => 'solicitacao',
            'match_id' => null,
            'status' => 'aguardando_voce',
            'data_inicio' => $interesses->max('data_criacao'),
            'concluida_em' => null,
            'proximo_agendamento' => null,
            'avaliacao' => ['pendente' => null, 'enviada' => false],
            'agendamentos' => [],
            'outro' => $this->pessoa($outro),
            // os meus serviços que essa pessoa favoritou
            'meus_servicos' => $interesses->map(fn (Interesse $i) => $this->servico($i->servico))->unique('id')->values(),
            // os serviços dela, para eu escolher um ao aceitar
            'servicos_do_outro' => $outro->servicos->map(fn (Servico $s) => $this->servico($s))->values(),
        ];
    }

    private function agendamento(Agendamento $agendamento): array
    {
        return [
            'id' => $agendamento->id,
            'inicio' => $agendamento->inicio,
            'status' => $agendamento->status,
        ];
    }

    private function pessoa(User $usuario): array
    {
        return [
            'id' => $usuario->id,
            'name' => $usuario->name,
            'profession' => $usuario->profession,
            'avatar_url' => $usuario->avatar_url,
            'cidade' => $usuario->localizacao?->cidade,
        ];
    }

    private function servico(Servico $servico): array
    {
        return [
            'id' => $servico->id,
            'titulo' => $servico->titulo,
            'categoria' => $servico->categoria?->nome,
        ];
    }
}
