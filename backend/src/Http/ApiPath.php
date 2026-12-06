<?php

declare(strict_types=1);

namespace App\Http;

use Symfony\Component\HttpFoundation\Request;

/**
 * Whether a request goes to the API, as the router sees it. `getPathInfo()` keeps the
 * percent-encoding, but the router decodes the path once before matching (`rawurldecode` in
 * `UrlMatcher::match()`), so `/%61pi/register` reaches the registration action. A check on the
 * raw path would let such a request past the CSRF and JSON checks.
 */
final class ApiPath
{
    public static function matches(Request $request): bool
    {
        return str_starts_with(rawurldecode($request->getPathInfo()), '/api/');
    }
}
