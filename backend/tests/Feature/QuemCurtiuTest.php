<?php

namespace Tests\Feature;

use App\Models\Postagem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuemCurtiuTest extends TestCase
{
    use RefreshDatabase;

    public function test_author_sees_who_liked_most_recent_first(): void
    {
        $autor = User::factory()->create();
        $postagem = Postagem::factory()->create(['usuario_id' => $autor->id]);
        $ana = User::factory()->create(['name' => 'Ana', 'profession' => 'Manicure']);
        $bia = User::factory()->create(['name' => 'Bia']);

        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk();
        $this->travel(1)->minutes();
        $this->actingAs($bia)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk();

        $this->actingAs($autor)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.name', 'Bia')
            ->assertJsonPath('data.1.name', 'Ana')
            ->assertJsonPath('data.1.profession', 'Manicure')
            ->assertJsonMissingPath('data.0.email');

        // descurtir tira da lista
        $this->actingAs($bia)->deleteJson("/api/postagens/{$postagem->id}/curtida")->assertOk();
        $this->actingAs($autor)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonCount(1, 'data');

        // quem não é o autor não vê a lista (nem quem curtiu)
        $this->actingAs($ana)->getJson("/api/postagens/{$postagem->id}/curtidas")->assertForbidden();
    }

    public function test_paginates_and_hides_deleted_posts_and_requires_login(): void
    {
        $quem = User::factory()->create();
        $postagem = Postagem::factory()->create(['usuario_id' => $quem->id]);
        User::factory()->count(21)->create()->each(
            fn (User $u) => $this->actingAs($u)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk()
        );
        $this->actingAs($quem)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.tem_mais', true);
        $this->actingAs($quem)->getJson("/api/postagens/{$postagem->id}/curtidas?page=2")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.tem_mais', false);

        $apagada = Postagem::factory()->create(['usuario_id' => $quem->id, 'status' => 'excluida']);
        $this->actingAs($quem)->getJson("/api/postagens/{$apagada->id}/curtidas")->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/postagens/{$postagem->id}/curtidas")->assertUnauthorized();
    }
}
