<?php

namespace Tests\Feature;

use App\Models\Localizacao;
use App\Models\Postagem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PostagemFiltrosTest extends TestCase
{
    use RefreshDatabase;

    // autor numa cidade, com o tipo de atendimento da disponibilidade (null = não preencheu)
    private function autor(string $cidade, ?string $atendimento = null): User
    {
        return User::factory()->create([
            'location_id' => Localizacao::factory()->create(['cidade' => $cidade])->id,
            'disponibilidade' => $atendimento === null ? null : [
                'dias' => 'Segunda a sexta',
                'horarios' => '9h às 18h',
                'atendimentos' => $atendimento,
            ],
        ]);
    }

    private function postar(User $autor, string $categoria, array $extra = []): Postagem
    {
        return Postagem::factory()->create(['usuario_id' => $autor->id, 'categoria' => $categoria] + $extra);
    }

    private function idsDe(string $url): array
    {
        return collect($this->getJson($url)->assertOk()->json('data'))->pluck('id')->sort()->values()->all();
    }

    public function test_filters_by_category(): void
    {
        $autor = $this->autor('Fortaleza');
        $design = $this->postar($autor, 'Design');
        $this->postar($autor, 'Marketing');

        $this->assertSame([$design->id], $this->idsDe('/api/postagens?categoria=Design'));
    }

    public function test_filters_by_author_city_and_returns_it(): void
    {
        $fortaleza = $this->postar($this->autor('Fortaleza'), 'Design');
        $this->postar($this->autor('Recife'), 'Design');

        $this->assertSame([$fortaleza->id], $this->idsDe('/api/postagens?cidade=Fortaleza'));
        $this->getJson('/api/postagens?cidade=Fortaleza')->assertJsonPath('data.0.usuario.cidade', 'Fortaleza');
    }

    public function test_search_finds_posts_by_text_category_or_author(): void
    {
        $manicure = $this->autor('Fortaleza');
        $manicure->update(['name' => 'Juliana Ferreira', 'profession' => 'Manicure e nail designer']);
        $encontrada = $this->postar($manicure, 'Beleza & Estética', [
            'titulo' => 'Unhas em gel',
            'conteudo' => 'Faço manicure e nail art em troca de um corte.',
        ]);
        $this->postar($this->autor('Recife'), 'Culinária', [
            'titulo' => 'Bolos caseiros',
            'conteudo' => 'Troco por fotografia.',
        ]);

        $this->assertSame([$encontrada->id], $this->idsDe('/api/postagens?busca=MANICURE'));
        $this->assertSame([$encontrada->id], $this->idsDe('/api/postagens?busca=juliana'));
        $this->assertSame([$encontrada->id], $this->idsDe('/api/postagens?busca=beleza'));
    }

    public function test_filters_by_service_type_and_both_matches_either(): void
    {
        $presencial = $this->postar($this->autor('Fortaleza', 'Presencial'), 'Pet');
        $online = $this->postar($this->autor('Fortaleza', 'Online'), 'Pet');
        $ambos = $this->postar($this->autor('Fortaleza', 'Online e Presencial'), 'Pet');
        $this->postar($this->autor('Fortaleza'), 'Pet'); // sem disponibilidade: não entra em nenhum

        $this->assertEqualsCanonicalizing([$presencial->id, $ambos->id], $this->idsDe('/api/postagens?atendimento=Presencial'));
        $this->assertEqualsCanonicalizing([$online->id, $ambos->id], $this->idsDe('/api/postagens?atendimento=Online'));
    }

    public function test_filters_combine(): void
    {
        $certo = $this->postar($this->autor('Fortaleza', 'Online'), 'Design');
        $this->postar($this->autor('Fortaleza', 'Online'), 'Marketing');
        $this->postar($this->autor('Recife', 'Online'), 'Design');
        $this->postar($this->autor('Fortaleza', 'Presencial'), 'Design');

        $this->assertSame(
            [$certo->id],
            $this->idsDe('/api/postagens?categoria=Design&cidade=Fortaleza&atendimento=Online')
        );
    }

    public function test_filters_keep_deleted_posts_out_and_pagination_keeps_the_filter(): void
    {
        $autor = $this->autor('Fortaleza');
        $this->postar($autor, 'Design', ['status' => 'excluida']);
        Postagem::factory()->count(16)->create(['usuario_id' => $autor->id, 'categoria' => 'Design']);
        $this->postar($autor, 'Marketing');

        $pagina1 = $this->getJson('/api/postagens?categoria=Design')->assertOk();
        $this->assertCount(15, $pagina1->json('data'));
        $this->assertSame(16, $pagina1->json('meta.total'));
        $this->assertStringContainsString('categoria=Design', $pagina1->json('links.next'));

        $this->getJson('/api/postagens?categoria=Design&page=2')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_post_is_created_with_category_and_returns_it(): void
    {
        $autor = $this->autor('Fortaleza');

        $this->actingAs($autor)->postJson('/api/postagens', [
            'titulo' => 'Bolo de aniversário',
            'categoria' => 'Culinária',
            'conteudo' => 'Faço bolos em troca de unhas.',
        ])->assertCreated()->assertJsonPath('data.categoria', 'Culinária');

        $this->getJson('/api/postagens?categoria=Culin%C3%A1ria')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_migration_classifies_existing_sample_posts_without_overwriting(): void
    {
        $autor = $this->autor('Fortaleza');
        $exemplo = Postagem::factory()->create(['usuario_id' => $autor->id, 'titulo' => 'Nail art para noivas', 'categoria' => null]);
        $escolhida = Postagem::factory()->create(['usuario_id' => $autor->id, 'titulo' => 'Ilustro seu personagem', 'categoria' => 'Fotografia']);
        $outra = Postagem::factory()->create(['usuario_id' => $autor->id, 'titulo' => 'Publicação', 'categoria' => null]);

        // roda de novo a migration (a coluna já existe: só preenche)
        (require database_path('migrations/2026_11_30_000001_add_categoria_to_postagens_table.php'))->up();

        $this->assertSame('Beleza & Estética', $exemplo->fresh()->categoria);
        $this->assertSame('Fotografia', $escolhida->fresh()->categoria); // não sobrescreve
        $this->assertNull($outra->fresh()->categoria);
        $this->assertSame('Nail art para noivas', $exemplo->fresh()->titulo); // título intacto
    }

    public function test_filters_by_author_for_profile_posts(): void
    {
        $ana = $this->autor('Fortaleza');
        $bia = $this->autor('Recife');
        $daAna = $this->postar($ana, 'Design');
        $this->postar($bia, 'Design');
        $this->postar($ana, 'Pet', ['status' => 'excluida']); // apagada não aparece

        $this->assertSame([$daAna->id], $this->idsDe("/api/postagens?usuario={$ana->id}"));
        $this->getJson("/api/postagens?usuario={$ana->id}")->assertJsonPath('meta.total', 1);
    }

    public function test_invalid_service_type_is_rejected(): void
    {
        $this->getJson('/api/postagens?atendimento=Teletransporte')->assertUnprocessable();
    }

    public function test_cities_list_only_authors_with_visible_posts(): void
    {
        $this->postar($this->autor('Recife'), 'Design');
        $this->postar($this->autor('Fortaleza'), 'Design');
        $this->postar($this->autor('Fortaleza'), 'Pet'); // cidade repetida aparece uma vez só
        $this->postar($this->autor('Natal'), 'Design', ['status' => 'excluida']);
        $this->autor('Salvador'); // sem publicação

        $this->getJson('/api/postagens/cidades')
            ->assertOk()
            ->assertExactJson(['data' => ['Fortaleza', 'Recife']]);
    }
}
