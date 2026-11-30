<?php

namespace Tests\Feature;

use App\Models\Postagem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuemCurtiuTest extends TestCase
{
    use RefreshDatabase;

    public function test_lists_who_liked_most_recent_first(): void
    {
        $postagem = Postagem::factory()->create();
        $ana = User::factory()->create(['name' => 'Ana', 'profession' => 'Manicure']);
        $bia = User::factory()->create(['name' => 'Bia']);

        $this->actingAs($ana)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk();
        $this->travel(1)->minutes();
        $this->actingAs($bia)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk();

        $this->actingAs($ana)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.name', 'Bia')
            ->assertJsonPath('data.1.name', 'Ana')
            ->assertJsonPath('data.1.profession', 'Manicure')
            ->assertJsonMissingPath('data.0.email');

        // descurtir tira da lista
        $this->actingAs($bia)->deleteJson("/api/postagens/{$postagem->id}/curtida")->assertOk();
        $this->actingAs($ana)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()->assertJsonPath('meta.total', 1)->assertJsonCount(1, 'data');
    }

    public function test_paginates_and_hides_deleted_posts_and_requires_login(): void
    {
        $postagem = Postagem::factory()->create();
        User::factory()->count(21)->create()->each(
            fn (User $u) => $this->actingAs($u)->postJson("/api/postagens/{$postagem->id}/curtida")->assertOk()
        );
        $quem = User::factory()->create();

        $this->actingAs($quem)->getJson("/api/postagens/{$postagem->id}/curtidas")
            ->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.tem_mais', true);
        $this->actingAs($quem)->getJson("/api/postagens/{$postagem->id}/curtidas?page=2")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.tem_mais', false);

        $apagada = Postagem::factory()->create(['status' => 'excluida']);
        $this->actingAs($quem)->getJson("/api/postagens/{$apagada->id}/curtidas")->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->getJson("/api/postagens/{$postagem->id}/curtidas")->assertUnauthorized();
    }
}
