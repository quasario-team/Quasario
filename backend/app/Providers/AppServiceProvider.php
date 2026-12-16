<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // The reset link opens the React page, not a Laravel page.
        ResetPassword::createUrlUsing(fn($user, string $token) => config('app.frontend_url')
            . '/reset-password?token=' . $token
            . '&email=' . urlencode($user->email));

        // Phase 15: every API route, at most 120 requests a minute
        // per signed-in user, or per IP address for a visitor.
        // Phase 21: API_RATE_LIMIT can change the number (the e2e tests send more than 120 in a minute).
        RateLimiter::for('api', fn(Request $request) => Limit::perMinute((int) env('API_RATE_LIMIT', 120))
            ->by($request->user()?->id ?: $request->ip()));

        // Phase 16: sign in, at most 5 tries a minute for one username from one IP address.
        RateLimiter::for('login', fn(Request $request) => Limit::perMinute(5)
            ->by(Str::lower((string) $request->input('login')) . '|' . $request->ip()));
    }
}
