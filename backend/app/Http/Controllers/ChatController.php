<?php

namespace App\Http\Controllers;

use App\Models\Mensagem;
use App\Models\Troca;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ChatController extends Controller
{
    // GET /api/conversas: matches ativos da pessoa logada, com quantas mensagens não lidas
    // cada uma tem e a última mensagem; a conversa com atividade mais recente vem primeiro.
    public function conversas(Request $request): JsonResponse
    {
        $meuId = $request->user()->id;
        $matches = Troca::with(['usuario1', 'usuario2'])
            ->withCount(['mensagens as nao_lidas' => fn ($q) => $q
                ->where('remetente_id', '!=', $meuId)
                ->where('lida', false)])
            ->where('status', 'ativo')
            ->where(fn ($query) => $query->where('usuario_1_id', $meuId)->orWhere('usuario_2_id', $meuId))
            ->get();

        // última mensagem de cada conversa (uma consulta só)
        $ultimas = Mensagem::query()
            ->whereIn('match_id', $matches->pluck('id'))
            ->orderByDesc('data_envio')
            ->orderByDesc('id')
            ->get()
            ->unique('match_id')
            ->keyBy('match_id');

        $lista = $matches->map(function (Troca $match) use ($meuId, $ultimas): array {
            $outro = $match->usuario_1_id === $meuId ? $match->usuario2 : $match->usuario1;
            $ultima = $ultimas->get($match->id);

            return [
                'id_match' => $match->id,
                'outro' => [
                    'id' => $outro->id,
                    'nome' => $outro->name,
                    'avatar_url' => $outro->avatar_url,
                ],
                'nao_lidas' => (int) $match->nao_lidas,
                'ultima_mensagem' => $ultima ? [
                    'conteudo' => $ultima->conteudo,
                    'foto' => $ultima->anexo_url !== null,
                    'data_envio' => $ultima->data_envio,
                    'minha' => $ultima->remetente_id === $meuId,
                ] : null,
                // para ordenar: última mensagem ou, sem mensagens, a data do match
                'atividade' => $ultima?->data_envio ?? $match->data_match,
            ];
        });

        return response()->json($lista->sortByDesc(fn (array $conversa) => Carbon::parse($conversa['atividade'])->getTimestamp())->values());
    }

    // GET /api/me/mensagens/nao-lidas: total de mensagens não lidas e de quem (barra lateral e sininho)
    public function naoLidas(Request $request): JsonResponse
    {
        $meuId = $request->user()->id;
        $porConversa = Mensagem::query()
            ->where('remetente_id', '!=', $meuId)
            ->where('lida', false)
            ->whereHas('match', fn ($match) => $match
                ->where('status', 'ativo')
                ->where(fn ($q) => $q->where('usuario_1_id', $meuId)->orWhere('usuario_2_id', $meuId)))
            ->selectRaw('match_id, count(*) as quantidade, max(data_envio) as ultima_em, max(remetente_id) as remetente_id')
            ->groupBy('match_id')
            ->get();

        $remetentes = User::query()->whereIn('id', $porConversa->pluck('remetente_id'))->get()->keyBy('id');

        return response()->json([
            'total' => (int) $porConversa->sum('quantidade'),
            'conversas' => $porConversa->map(fn ($linha) => [
                'id_match' => $linha->match_id,
                'quantidade' => (int) $linha->quantidade,
                'ultima_em' => $linha->ultima_em,
                'outro' => [
                    'id' => $linha->remetente_id,
                    'nome' => $remetentes->get($linha->remetente_id)?->name,
                ],
            ])->values(),
        ]);
    }

    // GET /api/conversas/{idMatch}/mensagens
    public function mensagens(Request $request, string $idMatch): JsonResponse
    {
        $match = $this->matchDoUsuario($request, $idMatch);
        if ($match === null) {
            return response()->json(['message' => 'Conversa não encontrada.'], 404);
        }

        Mensagem::where('match_id', $match->id)
            ->where('remetente_id', '!=', $request->user()->id)
            ->where('lida', false)
            ->update(['lida' => true]);

        return response()->json(
            Mensagem::where('match_id', $match->id)
                ->orderBy('data_envio')
                ->orderBy('id')
                ->get()
                ->map(fn (Mensagem $mensagem) => $this->mensagemParaApi($mensagem, $request->user()->id))
                ->values()
        );
    }

    // POST /api/conversas/{idMatch}/mensagens
    public function enviar(Request $request, string $idMatch): JsonResponse
    {
        $match = $this->matchDoUsuario($request, $idMatch);
        if ($match === null) {
            return response()->json(['message' => 'Conversa não encontrada.'], 404);
        }

        // texto, foto (botão "+") ou os dois; a foto chega como arquivo (multipart)
        $dados = $request->validate([
            'conteudo' => ['nullable', 'string', 'max:2000', 'required_without:anexo'],
            'anexo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);
        $anexoUrl = $request->hasFile('anexo')
            ? asset('storage/'.$request->file('anexo')->store('mensagens', 'public'))
            : null;
        $mensagem = $match->mensagens()->create([
            'remetente_id' => $request->user()->id,
            'conteudo' => trim($dados['conteudo'] ?? ''),
            'anexo_url' => $anexoUrl,
            'lida' => false,
            'data_envio' => now(),
        ]);

        return response()->json($this->mensagemParaApi($mensagem, $request->user()->id), 201);
    }

    private function matchDoUsuario(Request $request, string $idMatch): ?Troca
    {
        return Troca::whereKey($idMatch)
            ->where('status', 'ativo')
            ->where(fn ($query) => $query
                ->where('usuario_1_id', $request->user()->id)
                ->orWhere('usuario_2_id', $request->user()->id))
            ->first();
    }

    private function mensagemParaApi(Mensagem $mensagem, int $meuId): array
    {
        return [
            'id_mensagem' => $mensagem->id,
            'id_match' => $mensagem->match_id,
            'id_remetente' => $mensagem->remetente_id,
            'conteudo' => $mensagem->conteudo,
            'anexo_url' => $mensagem->anexo_url,
            'data_envio' => $mensagem->data_envio,
            'lida' => $mensagem->lida,
            'minha' => $mensagem->remetente_id === $meuId,
        ];
    }
}
