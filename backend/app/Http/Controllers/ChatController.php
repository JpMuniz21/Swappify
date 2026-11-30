<?php

namespace App\Http\Controllers;

use App\Models\Mensagem;
use App\Models\Bloqueio;
use App\Models\Troca;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class ChatController extends Controller
{
    // GET /api/conversas: matches ativos da pessoa logada, com quantas mensagens não lidas
    // cada uma tem e a última mensagem; a conversa com atividade mais recente vem primeiro.
    public function conversas(Request $request): JsonResponse
    {
        $meuId = $request->user()->id;
        $matches = Troca::with(['usuario1', 'usuario2', 'servico1', 'servico2'])
            ->withCount(['mensagens as nao_lidas' => fn ($q) => $q
                ->where('remetente_id', '!=', $meuId)
                ->where('lida', false)
                ->whereNull('apagada_em')])
            ->where('status', 'ativo')
            ->where(fn ($query) => $query->where('usuario_1_id', $meuId)->orWhere('usuario_2_id', $meuId))
            ->get();

        // Se qualquer participante bloqueou o outro, a conversa deixa de aparecer para os dois.
        $bloqueados = Bloqueio::query()
            ->where('bloqueador_id', $meuId)
            ->orWhere('bloqueado_id', $meuId)
            ->get(['bloqueador_id', 'bloqueado_id'])
            ->map(fn (Bloqueio $bloqueio) => $bloqueio->bloqueador_id === $meuId
                ? $bloqueio->bloqueado_id
                : $bloqueio->bloqueador_id)
            ->all();
        $matches = $matches->filter(fn (Troca $match) => ! in_array(
            $match->usuario_1_id === $meuId ? $match->usuario_2_id : $match->usuario_1_id,
            $bloqueados,
            true
        ))->values();

        // última mensagem de cada conversa (uma consulta só)
        $ultimas = Mensagem::query()
            ->whereIn('match_id', $matches->pluck('id'))
            ->orderByDesc('data_envio')
            ->orderByDesc('id')
            ->get()
            ->unique('match_id')
            ->keyBy('match_id');

        $lista = $matches->map(function (Troca $match) use ($meuId, $ultimas): array {
            $souUsuario1 = $match->usuario_1_id === $meuId;
            $outro = $souUsuario1 ? $match->usuario2 : $match->usuario1;
            $ultima = $ultimas->get($match->id);

            return [
                'id_match' => $match->id,
                'outro' => [
                    'id' => $outro->id,
                    'nome' => $outro->name,
                    'avatar_url' => $outro->avatar_url,
                    'atividade' => $outro->atividade(), // online | hoje | semana | antigo | null
                ],
                // o que cada um oferece nesta troca (cabeçalho da conversa)
                'meu_servico' => ($souUsuario1 ? $match->servico1 : $match->servico2)?->titulo,
                'servico_do_outro' => ($souUsuario1 ? $match->servico2 : $match->servico1)?->titulo,
                'nao_lidas' => (int) $match->nao_lidas,
                'ultima_mensagem' => $ultima ? [
                    'conteudo' => $ultima->conteudo,
                    'foto' => $ultima->anexo_url !== null,
                    'apagada' => $ultima->apagada_em !== null,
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
            ->whereNull('apagada_em')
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
        if ($this->conversaBloqueada($match, $request->user()->id)) {
            return response()->json(['message' => 'Esta conversa está bloqueada.'], 403);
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
        if ($this->conversaBloqueada($match, $request->user()->id)) {
            return response()->json(['message' => 'Esta conversa está bloqueada.'], 403);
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

    // DELETE /api/conversas/{idMatch}/mensagens/{mensagem}: só quem enviou apaga.
    // A mensagem continua na conversa como "Mensagem apagada"; o texto e a foto somem.
    public function apagar(Request $request, string $idMatch, string $mensagem): JsonResponse
    {
        $match = $this->matchDoUsuario($request, $idMatch);
        if ($match === null) {
            return response()->json(['message' => 'Conversa não encontrada.'], 404);
        }

        $alvo = $match->mensagens()->whereKey($mensagem)->first();
        if ($alvo === null) {
            return response()->json(['message' => 'Mensagem não encontrada.'], 404);
        }
        abort_unless($alvo->remetente_id === $request->user()->id, 403, 'Você só pode apagar as suas mensagens.');

        if ($alvo->apagada_em === null) {
            if ($alvo->anexo_url && str_contains($alvo->anexo_url, '/storage/mensagens/')) {
                Storage::disk('public')->delete('mensagens/'.basename($alvo->anexo_url));
            }
            $alvo->update(['conteudo' => '', 'anexo_url' => null, 'apagada_em' => now()]);
        }

        return response()->json($this->mensagemParaApi($alvo->fresh(), $request->user()->id));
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
            'apagada' => $mensagem->apagada_em !== null,
            'data_envio' => $mensagem->data_envio,
            'lida' => $mensagem->lida,
            'minha' => $mensagem->remetente_id === $meuId,
        ];
    }

    private function conversaBloqueada(Troca $match, int $meuId): bool
    {
        $outroId = $match->usuario_1_id === $meuId ? $match->usuario_2_id : $match->usuario_1_id;

        return Bloqueio::query()
            ->where(fn ($query) => $query
                ->where('bloqueador_id', $meuId)->where('bloqueado_id', $outroId)
                ->orWhere(fn ($inverso) => $inverso
                    ->where('bloqueador_id', $outroId)->where('bloqueado_id', $meuId)))
            ->exists();
    }
}
