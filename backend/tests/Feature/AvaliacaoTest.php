<?php

namespace Tests\Feature;

use App\Models\Agendamento;
use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AvaliacaoTest extends TestCase
{
    use RefreshDatabase;

    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id, 'titulo' => 'Unhas em gel']);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id, 'titulo' => 'Bolo de aniversário']);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    private function encontro(int $matchId, User $criador, string $status = 'concluida'): Agendamento
    {
        return Agendamento::query()->create([
            'match_id' => $matchId,
            'criado_por_id' => $criador->id,
            'inicio' => now()->subDay(),
            'status' => $status,
        ]);
    }

    private function avaliar(User $quem, Agendamento $encontro, int $nota, ?string $comentario = null)
    {
        return $this->actingAs($quem)->postJson("/api/agendamentos/{$encontro->id}/avaliacao", array_filter([
            'nota' => $nota,
            'comentario' => $comentario,
        ], fn ($v) => $v !== null));
    }

    public function test_only_participants_rate_concluded_meetings_once(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);

        $marcado = $this->encontro($match, $ana, 'confirmada');
        $this->avaliar($ana, $marcado, 5)->assertStatus(422); // ainda não aconteceu

        $feito = $this->encontro($match, $ana);
        $this->avaliar(User::factory()->create(), $feito, 5)->assertForbidden(); // não participa

        $this->avaliar($ana, $feito, 5)->assertCreated()->assertJsonPath('data.visivel', false); // às cegas
        $this->avaliar($ana, $feito, 4)->assertStatus(409); // não dá para mandar de novo/editar

        $this->assertDatabaseHas('avaliacoes', [
            'agendamento_id' => $feito->id,
            'avaliador_id' => $ana->id,
            'avaliado_id' => $bia->id,
            'nota' => 5,
        ]);
    }

    public function test_low_score_needs_comment_and_score_is_validated(): void
    {
        $ana = User::factory()->create();
        $match = $this->criarMatch($ana, User::factory()->create());
        $feito = $this->encontro($match, $ana);

        $this->avaliar($ana, $feito, 2)->assertUnprocessable()->assertJsonValidationErrors('comentario');
        $this->avaliar($ana, $feito, 6)->assertUnprocessable()->assertJsonValidationErrors('nota');
        $this->avaliar($ana, $feito, 2, 'Atrasou uma hora e não avisou.')->assertCreated();
    }

    public function test_blind_until_both_rate(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create(['name' => 'Bia']);
        $feito = $this->encontro($this->criarMatch($ana, $bia), $ana);

        $this->avaliar($ana, $feito, 5, 'Bolo maravilhoso!')->assertCreated();
        $this->actingAs($ana)->getJson("/api/usuarios/{$bia->id}/avaliacoes")
            ->assertOk()->assertJsonCount(0, 'data')->assertJsonPath('meta.resumo.total', 0);

        $this->avaliar($bia, $feito, 4)->assertCreated()->assertJsonPath('data.visivel', true);

        $this->actingAs($ana)->getJson("/api/usuarios/{$bia->id}/avaliacoes")
            ->assertOk()
            ->assertJsonPath('data.0.nota', 5)
            ->assertJsonPath('data.0.comentario', 'Bolo maravilhoso!')
            ->assertJsonPath('data.0.servico', 'Bolo de aniversário') // o serviço que a Bia fez
            ->assertJsonPath('meta.resumo.total', 1);
        $this->actingAs($bia)->getJson("/api/usuarios/{$ana->id}/avaliacoes")
            ->assertOk()->assertJsonPath('data.0.nota', 4);
    }

    public function test_visible_after_deadline_and_cannot_rate_late(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $feito = $this->encontro($this->criarMatch($ana, $bia), $ana);
        $this->avaliar($ana, $feito, 5)->assertCreated();

        $this->travel(15)->days();

        $this->actingAs($ana)->getJson("/api/usuarios/{$bia->id}/avaliacoes")
            ->assertOk()->assertJsonPath('meta.resumo.total', 1);
        $this->avaliar($bia, $feito, 5)->assertStatus(422); // prazo de 14 dias acabou
    }

    public function test_summary_has_average_and_count_per_score(): void
    {
        $bia = User::factory()->create();
        foreach ([5, 5, 4, 2] as $nota) {
            $cliente = User::factory()->create();
            $feito = $this->encontro($this->criarMatch($cliente, $bia), $cliente);
            $this->avaliar($cliente, $feito, $nota, 'Comentário')->assertCreated();
            $this->avaliar($bia, $feito, 5)->assertCreated(); // a Bia responde: libera as duas
        }

        $this->actingAs($bia)->getJson("/api/usuarios/{$bia->id}/avaliacoes")
            ->assertOk()
            ->assertJsonPath('meta.resumo.media', 4)
            ->assertJsonPath('meta.resumo.total', 4)
            ->assertJsonPath('meta.resumo.por_nota', ['5' => 2, '4' => 1, '3' => 0, '2' => 1, '1' => 0]);
    }

    public function test_trades_list_shows_pending_rating_and_completion_rate(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $match = $this->criarMatch($ana, $bia);
        $feito = $this->encontro($match, $ana);
        $this->encontro($match, $bia, 'cancelada');

        $this->actingAs($ana)->getJson('/api/me/trocas')
            ->assertOk()
            ->assertJsonPath('data.0.avaliacao.pendente.agendamento_id', $feito->id)
            ->assertJsonPath('data.0.avaliacao.enviada', false);

        $this->avaliar($ana, $feito, 5)->assertCreated();

        $this->actingAs($ana)->getJson('/api/me/trocas')
            ->assertOk()
            ->assertJsonPath('data.0.avaliacao.pendente', null)
            ->assertJsonPath('data.0.avaliacao.enviada', true);

        // 1 concluído e 1 cancelado: 50%
        $this->actingAs($ana)->getJson('/api/me')->assertOk()->assertJsonPath('data.taxa_conclusao', 50);
        $this->actingAs($ana)->getJson("/api/usuarios/{$bia->id}")->assertOk()->assertJsonPath('data.taxa_conclusao', 50);
    }
}
