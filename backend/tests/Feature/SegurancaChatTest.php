<?php

namespace Tests\Feature;

use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SegurancaChatTest extends TestCase
{
    use RefreshDatabase;

    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id]);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id]);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    public function test_user_can_report_the_other_person_in_a_conversation(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);

        $this->actingAs($ana)->postJson("/api/conversas/{$match}/denuncias", [
            'motivo' => 'desrespeito',
            'descricao' => 'Recebi mensagens ofensivas.',
        ])->assertCreated()->assertJsonPath('data.status', 'pendente');

        $this->assertDatabaseHas('denuncias', [
            'denunciante_id' => $ana->id,
            'denunciado_id' => $bia->id,
            'match_id' => $match,
            'motivo' => 'desrespeito',
            'status' => 'pendente',
        ]);
    }

    public function test_block_hides_conversation_for_both_and_prevents_new_messages(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);

        $this->actingAs($ana)->postJson("/api/conversas/{$match}/bloqueio")
            ->assertCreated()->assertJsonPath('data.bloqueado_id', $bia->id);

        $this->actingAs($ana)->getJson('/api/conversas')->assertOk()->assertJsonCount(0);
        $this->actingAs($bia)->getJson('/api/conversas')->assertOk()->assertJsonCount(0);
        $this->actingAs($bia)->postJson("/api/conversas/{$match}/mensagens", ['conteudo' => 'Oi'])
            ->assertForbidden();
    }
}
