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
use Nelmio\ApiDocBundle\Attribute\Model;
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
    #[OA\Get(
        summary: 'The user\'s todos',
        description: 'All of them, without the deleted ones, in no particular order.',
        security: [['session' => []]],
        responses: [
            new OA\Response(response: 200, description: 'The todos.', content: new OA\JsonContent(type: 'array', items: new OA\Items(ref: new Model(type: TodoResponse::class)))),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
        ],
    )]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(array_map(
            fn (Todo $todo): TodoResponse => TodoResponse::fromTodo($todo, $this->keys),
            $this->todos->findAllVisible($user),
        ));
    }

    #[Route('/api/todos', name: 'api_todos_create', methods: ['POST'])]
    #[OA\Post(
        summary: 'Create a todo',
        description: 'The todo gets the next key of the user: ZEN00001, ZEN00002, and so on. A key is never given out again, also after its todo is deleted.',
        security: [['session' => []]],
        responses: [
            new OA\Response(
                response: 201,
                description: 'The todo is created.',
                headers: [new OA\Header(header: 'Location', description: 'The URL of the new todo.', schema: new OA\Schema(type: 'string'))],
                content: new Model(type: TodoResponse::class),
            ),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
            new OA\Response(response: 409, ref: '#/components/responses/Conflict'),
            new OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType'),
            new OA\Response(response: 422, ref: '#/components/responses/ValidationFailed'),
        ],
    )]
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
    #[OA\Get(
        summary: 'A todo',
        security: [['session' => []]],
        parameters: [new OA\PathParameter(name: 'key', description: 'The todo key.', schema: new OA\Schema(type: 'string', example: 'ZEN00001'))],
        responses: [
            new OA\Response(response: 200, description: 'The todo.', content: new Model(type: TodoResponse::class)),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ],
    )]
    public function show(#[CurrentUser] User $user, string $key): JsonResponse
    {
        return new JsonResponse(TodoResponse::fromTodo($this->visibleTodo($user, $key), $this->keys));
    }

    #[Route('/api/todos/{key}', name: 'api_todos_update', methods: ['PATCH'])]
    #[OA\Patch(
        summary: 'Change a todo',
        description: 'Changes only the fields the body has; `{}` changes nothing. Completing a completed todo keeps the time it was first completed.',
        security: [['session' => []]],
        // Inline: the schema Nelmio reads from UpdateTodoRequest would list the fields as
        // required, and it cannot be told otherwise.
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(
            properties: [
                new OA\Property(property: 'title', description: 'Trimmed. One line of at most 255 characters; cannot be null.', type: 'string', maxLength: 255, minLength: 1, example: 'Buy oat milk'),
                new OA\Property(property: 'description', description: 'Trimmed. `null`, empty or only spaces removes it. At most 5,000 characters.', type: 'string', maxLength: 5000, nullable: true),
                new OA\Property(property: 'completed', type: 'boolean', example: true),
            ],
            type: 'object',
        )),
        parameters: [new OA\PathParameter(name: 'key', description: 'The todo key.', schema: new OA\Schema(type: 'string', example: 'ZEN00001'))],
        responses: [
            new OA\Response(response: 200, description: 'The changed todo.', content: new Model(type: TodoResponse::class)),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
            new OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType'),
            new OA\Response(response: 422, ref: '#/components/responses/ValidationFailed'),
        ],
    )]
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
    #[OA\Delete(
        summary: 'Delete a todo',
        description: 'Its key is never given out again.',
        security: [['session' => []]],
        parameters: [new OA\PathParameter(name: 'key', description: 'The todo key.', schema: new OA\Schema(type: 'string', example: 'ZEN00001'))],
        responses: [
            new OA\Response(response: 204, description: 'The todo is deleted.'),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
            new OA\Response(response: 404, ref: '#/components/responses/NotFound'),
        ],
    )]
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
