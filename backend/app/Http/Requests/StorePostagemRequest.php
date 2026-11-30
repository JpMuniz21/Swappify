<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePostagemRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'titulo' => ['required', 'string', 'max:120'],
            'categoria' => ['nullable', 'string', 'max:60'], // catálogo de serviços (lista no frontend)
            'conteudo' => ['required', 'string', 'max:5000'],
            'url_anexo' => ['nullable', 'url', 'max:2048'],
            'anexo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'usuario_id' => ['prohibited'],
            'data_publicacao' => ['prohibited'],
            'status' => ['prohibited'],
        ];
    }
}
