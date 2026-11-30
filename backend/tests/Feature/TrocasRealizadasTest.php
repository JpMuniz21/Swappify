<?php

namespace Tests\Feature;

use App\Models\Agendamento;
use App\Models\Servico;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TrocasRealizadasTest extends TestCase
{
    use RefreshDatabase;

    // match entre duas pessoas, pelo mesmo caminho do app (interesses recíprocos)
    private function criarMatch(User $a, User $b): int
    {
        $servicoDeA = Servico::factory()->create(['usuario_id' => $a->id]);
        $servicoDeB = Servico::factory()->create(['usuario_id' => $b->id]);
        $this->actingAs($a)->postJson('/api/interesses', ['servico_id' => $servicoDeB->id])->assertCreated();

        return $this->actingAs($b)->postJson('/api/interesses', ['servico_id' => $servicoDeA->id])
            ->assertCreated()->json('meta.match_id');
    }

    private function agendamento(int $matchId, User $criador, string $status): void
    {
        Agendamento::query()->create([
            'match_id' => $matchId,
            'criado_por_id' => $criador->id,
            'inicio' => now()->addDay(),
            'status' => $status,
        ]);
    }

    public function test_counts_only_completed_appointments_of_own_matches(): void
    {
        $ana = User::factory()->create();
        $bia = User::factory()->create();
        $caio = User::factory()->create();
        $dani = User::factory()->create();

        $anaBia = $this->criarMatch($ana, $bia);
        $anaCaio = $this->criarMatch($ana, $caio);
        $caioDani = $this->criarMatch($caio, $dani);

        $this->agendamento($anaBia, $ana, 'concluida');
        $this->agendamento($anaBia, $bia, 'concluida');   // 2 sessões no mesmo match contam 2
        $this->agendamento($anaCaio, $caio, 'concluida'); // criado pela outra pessoa também conta
        $this->agendamento($anaBia, $ana, 'confirmada');  // não concluídos não contam
        $this->agendamento($anaBia, $ana, 'pendente');
        $this->agendamento($anaCaio, $ana, 'cancelada');
        $this->agendamento($caioDani, $caio, 'concluida'); // match sem a Ana não conta para ela

        $this->assertSame(3, $ana->trocasRealizadas());
        $this->assertSame(2, $bia->trocasRealizadas());
        $this->assertSame(2, $caio->trocasRealizadas());
        $this->assertSame(1, $dani->trocasRealizadas());

        $this->actingAs($ana)->getJson('/api/me')->assertOk()->assertJsonPath('data.trocas_realizadas', 3);
    }

    public function test_new_account_has_zero(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->getJson('/api/me')->assertOk()->assertJsonPath('data.trocas_realizadas', 0);
    }
}
