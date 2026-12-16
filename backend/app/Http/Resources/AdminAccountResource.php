<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One account as the ADMIN sees it: the login data (never the password),
// how many profiles it has, and (on the page of one account) the profile cards.
class AdminAccountResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'username' => $this->username,
            'email' => $this->email,
            'phone' => $this->phone,
            'status' => $this->status,
            'created_at' => $this->created_at,
            'profiles_count' => $this->whenCounted('profiles'),
            // Only when the controller loaded them (the page of one account).
            'profiles' => ProfileCardResource::collection($this->whenLoaded('profiles')),
        ];
    }
}
