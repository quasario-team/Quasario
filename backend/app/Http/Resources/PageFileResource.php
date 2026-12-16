<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PageFileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'extension' => strtolower(pathinfo($this->name, PATHINFO_EXTENSION)),
            'size' => $this->size,
            // Always a download (the private disk is never opened by its address).
            'url' => '/api/v1/page-files/' . $this->id,
        ];
    }
}
