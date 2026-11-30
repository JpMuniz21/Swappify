<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

// Anota quando a pessoa logada usou o app (status de atividade no chat).
// Grava no máximo uma vez por minuto, para não escrever no banco a cada requisição
// (o chat consulta o servidor a cada 4 segundos).
class RegistrarAcesso
{
    private const INTERVALO_SEGUNDOS = 60;

    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user();

        if ($usuario && (! $usuario->ultimo_acesso || $usuario->ultimo_acesso->lt(now()->subSeconds(self::INTERVALO_SEGUNDOS)))) {
            try {
                // direto na tabela: não mexe no updated_at do perfil
                DB::table('users')->where('id', $usuario->id)->update(['ultimo_acesso' => now()]);
                $usuario->ultimo_acesso = now();
                $usuario->syncOriginalAttribute('ultimo_acesso');
            } catch (QueryException $erro) {
                // sem a coluna (migration ainda não rodada) o status só não é atualizado:
                // não pode derrubar o app inteiro por causa disso
                report($erro);
            }
        }

        return $next($request);
    }
}
