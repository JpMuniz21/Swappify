<?php

namespace App\Http\Controllers;

use App\Models\Agendamento;
use App\Models\Avaliacao;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Regras combinadas com o grupo:
// - só depois do encontro (agendamento) concluído, cada participante avalia o outro uma vez
// - não dá para editar depois de enviar
// - prazo de 14 dias depois da conclusão
// - às cegas: aparece no perfil quando os dois avaliarem ou quando o prazo acabar
// - nota 1 ou 2 exige comentário
class AvaliacaoController extends Controller
{
    // POST /agendamentos/{agendamento}/avaliacao
    public function store(Request $request, Agendamento $agendamento): JsonResponse
    {
        $eu = $request->user();
        $troca = $agendamento->troca;
        $participantes = [$troca->usuario_1_id, $troca->usuario_2_id];

        abort_unless(in_array($eu->id, $participantes, true), 403, 'Você não participa desta troca.');
        abort_unless($agendamento->status === 'concluida', 422, 'Só dá para avaliar depois que o encontro for concluído.');
        abort_if(Avaliacao::prazoPara($agendamento)->isPast(), 422, 'O prazo para avaliar este encontro terminou.');
        abort_if(
            Avaliacao::query()->where('agendamento_id', $agendamento->id)->where('avaliador_id', $eu->id)->exists(),
            409,
            'Você já avaliou este encontro.'
        );

        $dados = $request->validate([
            'nota' => ['required', 'integer', 'between:1,5'],
            'comentario' => [
                Rule::requiredIf(fn () => (int) $request->input('nota') <= 2),
                'nullable',
                'string',
                'max:500',
            ],
        ], [
            'comentario.required' => 'Conte o que aconteceu: notas 1 e 2 precisam de comentário.',
        ]);

        $avaliacao = Avaliacao::query()->create([
            'agendamento_id' => $agendamento->id,
            'avaliador_id' => $eu->id,
            'avaliado_id' => $troca->usuario_1_id === $eu->id ? $troca->usuario_2_id : $troca->usuario_1_id,
            'nota' => $dados['nota'],
            'comentario' => filled($dados['comentario'] ?? null) ? trim($dados['comentario']) : null,
        ]);

        return response()->json([
            'message' => 'Avaliação enviada.',
            'data' => [
                'id' => $avaliacao->id,
                'nota' => $avaliacao->nota,
                'comentario' => $avaliacao->comentario,
                // ainda às cegas: só aparece quando o outro avaliar ou o prazo acabar
                'visivel' => Avaliacao::query()->visiveis()->whereKey($avaliacao->id)->exists(),
            ],
        ], 201);
    }

    // GET /usuarios/{usuario}/avaliacoes: avaliações que a pessoa recebeu (só as já visíveis),
    // com o resumo (média, total e quantas de cada nota), como nas lojas online
    public function index(User $usuario): JsonResponse
    {
        $recebidas = fn () => Avaliacao::query()->visiveis()->where('avaliado_id', $usuario->id);

        $porNota = $recebidas()
            ->selectRaw('nota, count(*) as total')
            ->groupBy('nota')
            ->pluck('total', 'nota');
        $total = (int) $porNota->sum();

        $pagina = $recebidas()
            ->with(['avaliador', 'agendamento.troca.servico1', 'agendamento.troca.servico2'])
            ->latest()
            ->latest('id')
            ->paginate(10);

        return response()->json([
            'data' => collect($pagina->items())->map(function (Avaliacao $avaliacao) use ($usuario) {
                $troca = $avaliacao->agendamento->troca;
                // o serviço que a pessoa avaliada fez nessa troca
                $servico = $troca->usuario_1_id === $usuario->id ? $troca->servico1 : $troca->servico2;

                return [
                    'id' => $avaliacao->id,
                    'nota' => $avaliacao->nota,
                    'comentario' => $avaliacao->comentario,
                    'data' => $avaliacao->created_at,
                    'servico' => $servico?->titulo,
                    'avaliador' => [
                        'id' => $avaliacao->avaliador->id,
                        'name' => $avaliacao->avaliador->name,
                        'avatar_url' => $avaliacao->avaliador->avatar_url,
                    ],
                ];
            }),
            'meta' => [
                'resumo' => [
                    'media' => $total ? round($porNota->map(fn ($qtd, $nota) => $qtd * $nota)->sum() / $total, 1) : null,
                    'total' => $total,
                    'por_nota' => collect([5, 4, 3, 2, 1])->mapWithKeys(fn ($nota) => [$nota => (int) ($porNota[$nota] ?? 0)]),
                ],
                'pagina' => $pagina->currentPage(),
                'tem_mais' => $pagina->hasMorePages(),
            ],
        ]);
    }
}
