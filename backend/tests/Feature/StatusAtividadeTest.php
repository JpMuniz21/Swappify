<?php

namespace Tests\Feature;

use App\Models\Servico;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class StatusAtividadeTest extends TestCase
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

    private function atividadeDaBiaVistaPelaAna(User $ana): ?string
    {
        return $this->actingAs($ana)->getJson('/api/conversas')->assertOk()->json('0.outro.atividade');
    }

    public function test_using_the_app_records_last_access_at_most_once_a_minute(): void
    {
        $ana = User::factory()->create();
        $this->assertNull($ana->fresh()->ultimo_acesso);

        $this->actingAs($ana)->getJson('/api/me')->assertOk();
        $primeiro = $ana->fresh()->ultimo_acesso;
        $this->assertNotNull($primeiro);

        $this->travel(30)->seconds();
        $this->actingAs($ana->fresh())->getJson('/api/me')->assertOk();
        $this->assertTrue($ana->fresh()->ultimo_acesso->eq($primeiro)); // menos de 1 min: não grava de novo

        $this->travel(2)->minutes();
        $this->actingAs($ana->fresh())->getJson('/api/me')->assertOk();
        $this->assertTrue($ana->fresh()->ultimo_acesso->gt($primeiro));
    }

    public function test_conversation_shows_activity_range_without_exact_time(): void
    {
        $this->travelTo(now()->setTime(12, 0));
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $this->criarMatch($ana, $bia); // a Bia usou o app agora (criou o match)

        $this->assertSame('online', $this->atividadeDaBiaVistaPelaAna($ana));

        $this->travel(10)->minutes();
        $this->assertSame('hoje', $this->atividadeDaBiaVistaPelaAna($ana));

        $this->travel(3)->days();
        $this->assertSame('semana', $this->atividadeDaBiaVistaPelaAna($ana));

        $this->travel(10)->days();
        $this->assertSame('antigo', $this->atividadeDaBiaVistaPelaAna($ana));

        // o horário exato não sai na API
        $this->actingAs($ana)->getJson('/api/conversas')->assertJsonMissingPath('0.outro.ultimo_acesso');
    }

    public function test_app_keeps_working_if_the_migration_was_not_run_yet(): void
    {
        $ana = User::factory()->create();
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('ultimo_acesso'));

        $this->actingAs($ana)->getJson('/api/me')->assertOk();
    }
}
