<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// "Recusar" uma solicitação de troca em Minhas Trocas: guarda que eu não quero ver mais
// os interesses de uma pessoa nos meus serviços. A outra pessoa não é avisada.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('solicitacoes_recusadas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('usuario_id')->constrained('users')->cascadeOnDelete(); // quem recusou
            $table->foreignId('interessado_id')->constrained('users')->cascadeOnDelete(); // quem tinha se interessado
            $table->timestamps();

            $table->unique(['usuario_id', 'interessado_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('solicitacoes_recusadas');
    }
};
