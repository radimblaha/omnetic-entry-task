<?php

declare(strict_types=1);

namespace App\Controller;

use App\Dto\CreateTodoRequest;
use App\Dto\TodoResponse;
use App\Dto\UpdateTodoRequest;
use App\Entity\Todo;
use App\Entity\User;
use App\Repository\TodoRepository;
use App\Todo\TodoCreator;
use App\TodoKey\TodoKeyFormat;
use Doctrine\ORM\EntityManagerInterface;
use OpenApi\Attributes as OA;
use Psr\Clock\ClockInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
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
        private readonly ClockInterface $clock,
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
        UrlGeneratorInterface $urls,
    ): JsonResponse {
        $todo = TodoResponse::fromTodo($creator->create($user, $request->title, $request->description), $this->keys);

        return new JsonResponse($todo, Response::HTTP_CREATED, [
            'Location' => $urls->generate('api_todos_show', ['key' => $todo->key]),
        ]);
    }

    // The key is a plain string, looked up in the action: an argument value resolver would run
    // before `#[IsGranted]` and answer a request without a session with 404 instead of 401.
    #[Route('/api/todos/{key}', name: 'api_todos_show', methods: ['GET'])]
    public function show(#[CurrentUser] User $user, string $key): JsonResponse
    {
        return new JsonResponse(TodoResponse::fromTodo($this->visibleTodo($user, $key), $this->keys));
    }

    #[Route('/api/todos/{key}', name: 'api_todos_update', methods: ['PATCH'])]
    public function update(
        #[CurrentUser] User $user,
        string $key,
        #[MapRequestPayload(acceptFormat: 'json', validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] UpdateTodoRequest $request,
        EntityManagerInterface $entityManager,
    ): JsonResponse {
        $todo = $this->visibleTodo($user, $key);
        $now = $this->clock->now();

        if ($request->has('title')) {
            $todo->rename($request->title, $now);
        }
        if ($request->has('description')) {
            $todo->describe($request->description, $now);
        }
        if ($request->has('completed')) {
            $request->completed ? $todo->complete($now) : $todo->reopen($now);
        }
        $entityManager->flush();

        return new JsonResponse(TodoResponse::fromTodo($todo, $this->keys));
    }

    #[Route('/api/todos/{key}', name: 'api_todos_delete', methods: ['DELETE'])]
    public function delete(#[CurrentUser] User $user, string $key, EntityManagerInterface $entityManager): Response
    {
        $this->visibleTodo($user, $key)->delete($this->clock->now());
        $entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    /**
     * Another user's todo, a deleted one and a key that is not one all get the same 404.
     */
    private function visibleTodo(User $user, string $key): Todo
    {
        return $this->todos->findVisible($user, $key) ?? throw new NotFoundHttpException('The task does not exist.');
    }
}
