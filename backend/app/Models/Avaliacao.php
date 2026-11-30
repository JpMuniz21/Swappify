<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class Avaliacao extends Model
{
    // dias depois da conclusão do encontro para avaliar; passado esse prazo,
    // as avaliações daquele encontro também ficam públicas mesmo sem resposta do outro
    public const PRAZO_DIAS = 14;

    protected $table = 'avaliacoes';

    protected $fillable = [
        'agendamento_id',
        'avaliador_id',
        'avaliado_id',
        'nota',
        'comentario',
    ];

    protected function casts(): array
    {
        return ['nota' => 'integer'];
    }

    public function agendamento(): BelongsTo
    {
        return $this->belongsTo(Agendamento::class);
    }

    public function avaliador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'avaliador_id');
    }

    public function avaliado(): BelongsTo
    {
        return $this->belongsTo(User::class, 'avaliado_id');
    }

    // Fim do prazo para avaliar um encontro. Um agendamento concluído não pode mais ser
    // alterado, então o updated_at dele é o momento da conclusão.
    public static function prazoPara(Agendamento $agendamento): Carbon
    {
        return $agendamento->updated_at->copy()->addDays(self::PRAZO_DIAS);
    }

    // Avaliação "às cegas": só aparece quando a outra pessoa também avaliou aquele
    // encontro ou quando o prazo de avaliação acabou.
    public function scopeVisiveis(Builder $query): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->whereExists(fn ($resposta) => $resposta
                ->selectRaw('1')
                ->from('avaliacoes as resposta')
                ->whereColumn('resposta.agendamento_id', 'avaliacoes.agendamento_id')
                ->whereColumn('resposta.avaliador_id', 'avaliacoes.avaliado_id'))
            ->orWhereHas('agendamento', fn ($a) => $a->where('updated_at', '<=', now()->subDays(self::PRAZO_DIAS))));
    }
}
