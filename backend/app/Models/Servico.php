<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Servico extends Model
{
    use HasFactory;

    protected $table = 'servicos';

    protected $fillable = [
        'titulo',
        'descricao',
        'tipo',
        'status',
        'usuario_id',
        'categoria_id',
    ];

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class, 'categoria_id');
    }

    public function interesses(): HasMany
    {
        return $this->hasMany(Interesse::class, 'servico_id');
    }

    public function matchesComoServico1(): HasMany
    {
        return $this->hasMany(Troca::class, 'servico_1_id');
    }

    public function matchesComoServico2(): HasMany
    {
        return $this->hasMany(Troca::class, 'servico_2_id');
    }
}
