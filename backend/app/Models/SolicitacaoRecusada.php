<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Solicitação de troca que eu recusei (Minhas Trocas): esconde os interesses daquela pessoa.
class SolicitacaoRecusada extends Model
{
    protected $table = 'solicitacoes_recusadas';

    protected $fillable = ['usuario_id', 'interessado_id'];
}
