<?php

declare(strict_types=1);

namespace App\TodoKey;

/**
 * The key settings in config/packages/todo_keys.yaml are not valid (ADR-013).
 */
final class InvalidTodoKeyConfiguration extends \InvalidArgumentException
{
}
