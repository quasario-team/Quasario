<?php

namespace App\Services\Push;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

// Firebase Cloud Messaging HTTP v1, with plain HTTP requests (no extra package).
// 1) The service account key signs a JWT (RS256) -> Google gives an access token (cached 50 minutes).
// 2) POST https://fcm.googleapis.com/v1/projects/{project}/messages:send, one request per device.
class FirebaseMessaging
{
    public const TOKEN_CACHE_KEY = 'firebase.access_token';

    private const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    public function isConfigured(): bool
    {
        return (bool) config('services.firebase.enabled')
            && $this->projectId() !== ''
            && (Cache::has(self::TOKEN_CACHE_KEY) || is_readable($this->credentialsPath()));
    }

    // Sends one data message to one device.
    public function send(string $deviceToken, array $data): PushResult
    {
        $response = Http::withToken($this->accessToken())
            ->connectTimeout(3)
            ->timeout(5)
            ->post("https://fcm.googleapis.com/v1/projects/{$this->projectId()}/messages:send", [
                'message' => [
                    'token' => $deviceToken,
                    // Data only (every value a string): our service worker shows it,
                    // so the click link works on http://localhost too.
                    'data' => array_map('strval', $data),
                    'webpush' => [
                        'headers' => ['Urgency' => 'high', 'TTL' => '86400'],
                    ],
                ],
            ]);

        if ($response->successful()) {
            return PushResult::Sent;
        }

        // The device is gone (app removed, permission taken back, token expired).
        $code = $response->json('error.details.0.errorCode') ?? $response->json('error.status');
        if ($response->status() === 404 || in_array($code, ['UNREGISTERED', 'SENDER_ID_MISMATCH'], true)) {
            return PushResult::InvalidToken;
        }

        // The access token was refused: forget it, the next send asks for a new one.
        if ($response->status() === 401) {
            Cache::forget(self::TOKEN_CACHE_KEY);
        }

        return PushResult::Failed;
    }

    private function accessToken(): string
    {
        return Cache::remember(self::TOKEN_CACHE_KEY, now()->addMinutes(50), function () {
            $key = $this->credentials();
            $now = time();

            $jwt = $this->jwt([
                'iss' => $key['client_email'],
                'scope' => self::SCOPE,
                'aud' => self::TOKEN_URL,
                'iat' => $now,
                'exp' => $now + 3600,
            ], $key['private_key']);

            $response = Http::asForm()->connectTimeout(3)->timeout(5)->post(self::TOKEN_URL, [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]);

            $token = $response->json('access_token');
            if (! $response->successful() || ! is_string($token)) {
                throw new RuntimeException('Firebase: Google did not give an access token (' . $response->status() . ').');
            }

            return $token;
        });
    }

    private function jwt(array $claims, string $privateKey): string
    {
        $encode = fn(array $part) => $this->base64Url(json_encode($part, JSON_UNESCAPED_SLASHES));
        $unsigned = $encode(['alg' => 'RS256', 'typ' => 'JWT']) . '.' . $encode($claims);

        $signature = '';
        if (! openssl_sign($unsigned, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Firebase: the private key of the service account could not sign.');
        }

        return $unsigned . '.' . $this->base64Url($signature);
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function credentials(): array
    {
        $json = json_decode((string) @file_get_contents($this->credentialsPath()), true);
        if (! is_array($json) || empty($json['client_email']) || empty($json['private_key'])) {
            throw new RuntimeException('Firebase: the service account file is missing or not valid.');
        }

        return $json;
    }

    private function credentialsPath(): string
    {
        $path = (string) config('services.firebase.credentials');

        // A relative path starts from the back folder (base_path).
        return $path !== '' && ! preg_match('/^([A-Za-z]:[\\\\\/]|\/)/', $path) ? base_path($path) : $path;
    }

    private function projectId(): string
    {
        return (string) config('services.firebase.project_id');
    }
}
