<?php

namespace App\Http\Controllers;

use App\Models\Bloqueio;
use App\Models\Denuncia;
use App\Models\Troca;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

// Ações de segurança relacionadas a uma conversa. A análise das denúncias será feita
// por uma futura área administrativa; aqui registramos tudo como "pendente".
class SegurancaChatController extends Controller
{
    private const MOTIVOS = ['desrespeito', 'assedio', 'spam', 'conteudo_inadequado', 'outro'];

    public function denunciar(Request $request, string $idMatch): JsonResponse
    {
        $match = $this->matchDoUsuario($request, $idMatch);
        if ($match === null) {
            return response()->json(['message' => 'Conversa não encontrada.'], 404);
        }

        $dados = $request->validate([
            'motivo' => ['required', Rule::in(self::MOTIVOS)],
            'descricao' => ['nullable', 'string', 'max:1500', 'required_if:motivo,outro'],
        ]);

        $denuncia = Denuncia::create([
            'denunciante_id' => $request->user()->id,
            'denunciado_id' => $this->outroUsuarioId($match, $request->user()->id),
            'match_id' => $match->id,
            'motivo' => $dados['motivo'],
            'descricao' => trim($dados['descricao'] ?? '') ?: null,
            'status' => 'pendente',
        ]);

        return response()->json([
            'data' => ['id' => $denuncia->id, 'status' => $denuncia->status],
            'message' => 'Denúncia enviada para análise.',
        ], 201);
    }

    public function bloquear(Request $request, string $idMatch): JsonResponse
    {
        $match = $this->matchDoUsuario($request, $idMatch);
        if ($match === null) {
            return response()->json(['message' => 'Conversa não encontrada.'], 404);
        }

        $bloqueadoId = $this->outroUsuarioId($match, $request->user()->id);
        Bloqueio::firstOrCreate([
            'bloqueador_id' => $request->user()->id,
            'bloqueado_id' => $bloqueadoId,
        ]);

        return response()->json([
            'data' => ['bloqueado_id' => $bloqueadoId],
            'message' => 'Usuário bloqueado. Vocês não poderão mais trocar mensagens.',
        ], 201);
    }

    private function matchDoUsuario(Request $request, string $idMatch): ?Troca
    {
        return Troca::whereKey($idMatch)
            ->where(fn ($query) => $query
                ->where('usuario_1_id', $request->user()->id)
                ->orWhere('usuario_2_id', $request->user()->id))
            ->first();
    }

    private function outroUsuarioId(Troca $match, int $meuId): int
    {
        return $match->usuario_1_id === $meuId ? $match->usuario_2_id : $match->usuario_1_id;
    }
}
