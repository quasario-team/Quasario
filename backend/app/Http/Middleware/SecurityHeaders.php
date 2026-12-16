<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// Phase 15: headers that tell the browser to be careful with our answers.
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        // Do not guess the type of a file (a "picture" is never run as a script).
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        // Another site cannot show our pages inside a frame.
        $response->headers->set('X-Frame-Options', 'DENY');
        // Do not send our addresses to other sites.
        $response->headers->set('Referrer-Policy', 'no-referrer');

        return $response;
    }
}
