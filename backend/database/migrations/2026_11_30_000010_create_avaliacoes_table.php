<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Avaliação de uma troca: depois que um agendamento é concluído, cada participante
// pode avaliar o outro uma vez (nota de 1 a 5 e comentário).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('avaliacoes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('agendamento_id')->constrained('agendamentos')->cascadeOnDelete();
            $table->foreignId('avaliador_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('avaliado_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('nota'); // 1 a 5
            $table->string('comentario', 500)->nullable();
            $table->timestamps();

            // uma avaliação por pessoa em cada encontro (não dá para editar nem mandar de novo)
            $table->unique(['agendamento_id', 'avaliador_id']);
            $table->index(['avaliado_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('avaliacoes');
    }
};
