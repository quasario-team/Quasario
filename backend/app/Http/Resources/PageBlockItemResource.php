<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PageBlockItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'image' => '/storage/' . $this->image_path,
            'title' => $this->title,
            'text' => $this->text,
            'price' => $this->price,
            'col_span' => (int) ($this->col_span ?? 1),
            'row_span' => (int) ($this->row_span ?? 1),
            'col_start' => $this->col_start ? (int) $this->col_start : null,
            'row_start' => $this->row_start ? (int) $this->row_start : null,
        ];
    }
}
