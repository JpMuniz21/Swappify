<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Denuncia extends Model
{
    use HasFactory;

    protected $table = 'denuncias';

    protected $fillable = [
        'denunciante_id',
        'denunciado_id',
        'match_id',
        'motivo',
        'descricao',
        'status',
    ];
}
