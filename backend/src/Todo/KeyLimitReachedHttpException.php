<?php

declare(strict_types=1);

namespace App\Todo;

use App\Http\HasPublicDetail;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Every key the format can show is used, so no todo can be created (ADR-013): a 409 that says why.
 */
final class KeyLimitReachedHttpException extends ConflictHttpException implements HasPublicDetail
{
    public function __construct(string $lastKey)
    {
        parent::__construct(\sprintf('No more tasks can be created: all task numbers up to %s are used.', $lastKey));
    }
}
