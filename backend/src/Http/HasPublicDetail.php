<?php

declare(strict_types=1);

namespace App\Http;

/**
 * An HTTP exception whose message is written for the user, so ProblemDetailsListener shows it as
 * `detail` also outside debug mode. Other messages can reveal internals and are shown only there.
 */
interface HasPublicDetail
{
}
