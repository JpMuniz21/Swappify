<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        // Páginas do React (produção): sem middleware de sessão. Ver routes/spa.php.
        then: function (): void {
            Illuminate\Support\Facades\Route::group([], __DIR__.'/../routes/spa.php');
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Em produção a API pode ficar atrás de um proxy HTTPS (como o Railway).
        // Confiar nos cabeçalhos X-Forwarded-* faz o Laravel enxergar a conexão como segura.
        $middleware->trustProxies(at: '*');

        // A API responde 401 em JSON; não há uma página HTML de login.
        $middleware->redirectGuestsTo(fn (Request $request) => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
