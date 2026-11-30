<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

class Bloqueio extends Model
{
    use HasFactory;

    protected $table = 'bloqueios';

    protected $fillable = ['bloqueador_id', 'bloqueado_id'];

    // Retorna as pessoas que não devem mais aparecer para este usuário, em nenhum sentido.
    public static function idsRelacionados(int $usuarioId): Collection
    {
        return static::query()
            ->where('bloqueador_id', $usuarioId)
            ->orWhere('bloqueado_id', $usuarioId)
            ->get(['bloqueador_id', 'bloqueado_id'])
            ->map(fn (self $bloqueio) => $bloqueio->bloqueador_id === $usuarioId
                ? $bloqueio->bloqueado_id
                : $bloqueio->bloqueador_id)
            ->values();
    }

    public static function existeEntre(int $primeiroUsuarioId, int $segundoUsuarioId): bool
    {
        return static::query()
            ->where(fn ($query) => $query
                ->where('bloqueador_id', $primeiroUsuarioId)->where('bloqueado_id', $segundoUsuarioId)
                ->orWhere(fn ($inverso) => $inverso
                    ->where('bloqueador_id', $segundoUsuarioId)->where('bloqueado_id', $primeiroUsuarioId)))
            ->exists();
    }
}
