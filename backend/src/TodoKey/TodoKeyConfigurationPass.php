<?php

declare(strict_types=1);

namespace App\TodoKey;

use Symfony\Component\DependencyInjection\Compiler\CompilerPassInterface;
use Symfony\Component\DependencyInjection\ContainerBuilder;

/**
 * Validates the key settings when the application boots (ADR-013): a wrong value stops the
 * container from being built, so no request and no console command runs with it.
 */
final class TodoKeyConfigurationPass implements CompilerPassInterface
{
    public function process(ContainerBuilder $container): void
    {
        TodoKeyFormat::validate(
            $container->getParameter('todo_key.prefix'),
            $container->getParameter('todo_key.digits'),
        );
    }
}
