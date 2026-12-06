<?php

declare(strict_types=1);

namespace App\Controller;

use App\Dto\CreateTodoRequest;
use App\Dto\TodoResponse;
use App\Entity\Todo;
use App\Entity\User;
use App\Repository\TodoRepository;
use App\Todo\TodoCreator;
use App\TodoKey\TodoKeyFormat;
use OpenApi\Attributes as OA;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * The logged-in user's todos (ADR-024, ADR-031, ADR-032). Every action reads through
 * TodoRepository, which keeps to the user's own todos that are not deleted.
 */
#[OA\Tag(name: 'Todos')]
#[IsGranted('IS_AUTHENTICATED')]
final class TodoController
{
    public function __construct(
        private readonly TodoRepository $todos,
        private readonly TodoKeyFormat $keys,
    ) {
    }

    #[Route('/api/todos', name: 'api_todos_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(array_map(
            fn (Todo $todo): TodoResponse => TodoResponse::fromTodo($todo, $this->keys),
            $this->todos->findAllVisible($user),
        ));
    }

    #[Route('/api/todos', name: 'api_todos_create', methods: ['POST'])]
    public function create(
        #[CurrentUser] User $user,
        #[MapRequestPayload(acceptFormat: 'json', validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] CreateTodoRequest $request,
        TodoCreator $creator,
    ): JsonResponse {
        $todo = TodoResponse::fromTodo($creator->create($user, $request->title, $request->description), $this->keys);

        return new JsonResponse($todo, Response::HTTP_CREATED, ['Location' => '/api/todos/'.$todo->key]);
    }
}
