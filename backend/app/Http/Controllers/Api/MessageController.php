<?php

namespace App\Http\Controllers\Api;

use App\Models\Application;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Messages between the people of the website (same endpoints for every role).
 *
 * Who can start a conversation:
 *   - a student or a company  -> the admin team (questions, problems, "please add a category"...)
 *   - a student               -> a company, from one of its tasks (questions before or while working)
 *   - a company               -> a student who worked on one of its tasks
 *   - an admin                -> any student or company
 * Once a conversation exists, both sides can reply.
 *
 *   GET  /api/messages                 my conversations (?filter=unread&search=)
 *   GET  /api/messages/unread-count    number shown next to "Messages"
 *   GET  /api/messages/contacts        people I can start a conversation with
 *   POST /api/messages                 start a conversation (or add to the one about the same task)
 *   GET  /api/messages/{id}            one conversation with its messages (marks it as read)
 *   POST /api/messages/{id}/reply      send a reply
 */
class MessageController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = Conversation::query()->for($user)
            ->with(['user', 'other', 'task:id,title,slug', 'lastMessage'])
            ->orderByDesc('last_message_at')->orderByDesc('id');

        if ($search = trim((string) $request->query('search'))) {
            $like = $this->like($search);
            $query->where(function ($q) use ($like) {
                $q->where('subject', 'like', $like)
                    ->orWhereHas('user', fn ($u) => $u->where('company_name', 'like', $like)
                        ->orWhere('first_name', 'like', $like)->orWhere('last_name', 'like', $like))
                    ->orWhereHas('other', fn ($u) => $u->where('company_name', 'like', $like)
                        ->orWhere('first_name', 'like', $like)->orWhere('last_name', 'like', $like));
            });
        }

        $rows = $query->paginate($this->perPage($request, 15));
        $items = collect($rows->items())->map(fn (Conversation $c) => $this->row($c, $user));

        if ($request->query('filter') === 'unread') {
            $items = $items->where('unread', true)->values();
        }

        return $this->success([
            'items' => $items,
            'meta' => [
                'current_page' => $rows->currentPage(),
                'last_page' => $rows->lastPage(),
                'total' => $rows->total(),
            ],
            'unread_count' => Conversation::unreadCountFor($user),
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->success(['unread_count' => Conversation::unreadCountFor($request->user())]);
    }

    public function contacts(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            $search = trim((string) $request->query('search'));
            $people = User::query()->whereIn('role', [User::ROLE_MEMBER, User::ROLE_COMPANY])
                ->when($search !== '', function ($q) use ($search) {
                    $like = $this->like($search);
                    $q->where(fn ($w) => $w->where('first_name', 'like', $like)->orWhere('last_name', 'like', $like)
                        ->orWhere('company_name', 'like', $like)->orWhere('email', 'like', $like));
                })
                ->orderBy('role')->orderBy('first_name')->limit(30)->get();

            return $this->success([
                'admin' => false,
                'people' => $people->map(fn (User $p) => Conversation::person($p) + ['tasks' => []])->values(),
            ]);
        }

        if ($user->isCompany()) {
            // Students who worked (or are working) on the company's tasks.
            $tasks = Task::query()->where('company_id', $user->id)->whereNotNull('assigned_student_id')
                ->with('assignedStudent')->latest('updated_at')->get();

            $people = $tasks->groupBy('assigned_student_id')->map(function ($group) {
                return Conversation::person($group->first()->assignedStudent) + [
                    'tasks' => $group->map(fn (Task $t) => ['id' => $t->id, 'title' => $t->title])->values(),
                ];
            })->filter(fn ($p) => $p['id'])->values();

            return $this->success(['admin' => true, 'people' => $people]);
        }

        // Students message companies from the task page.
        return $this->success(['admin' => true, 'people' => []]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'to' => ['required', 'string', 'max:20'], // "admin" or the id of a user
            'task_id' => ['nullable', 'integer', 'exists:tasks,id'],
            'subject' => ['nullable', 'string', 'max:150', 'required_without:task_id'],
            'body' => ['required', 'string', 'min:2', 'max:2000'],
        ], [
            'subject.required_without' => 'Write a short subject for your message.',
            'body.required' => 'Write your message.',
        ]);

        $task = ! empty($data['task_id']) ? Task::find($data['task_id']) : null;

        [$attributes, $error] = $this->newConversation($user, $data['to'], $task);
        if ($error) {
            return $this->error($error, 403);
        }

        // A message to the admin can be about one of the user's own tasks only.
        if ($task && $attributes['with_admin'] && ! $user->isAdmin() && ! $this->isRelated($user, $task)) {
            $task = null;
        }

        $subject = trim((string) ($data['subject'] ?? '')) ?: ($task ? 'About: '.$task->title : 'Message');

        $conversation = DB::transaction(function () use ($attributes, $task, $user, $subject, $data) {
            // A question about the same task goes to the same conversation.
            $conversation = $task ? Conversation::query()->where($attributes)->where('task_id', $task->id)->first() : null;
            $isNew = ! $conversation;

            if ($isNew) {
                $conversation = Conversation::create($attributes + [
                    'task_id' => $task?->id,
                    'subject' => $subject,
                    'started_by' => $user->id,
                ]);
            }

            $this->addMessage($conversation, $user, $data['body'], $isNew);

            return $conversation;
        });

        return $this->success([
            'conversation' => $this->row($conversation->fresh(['user', 'other', 'task', 'lastMessage']), $user),
        ], 'Your message was sent.', 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $conversation = Conversation::query()->for($user)->with(['user', 'other', 'task:id,title,slug,status'])->findOrFail($id);

        $messages = $conversation->messages()->with('sender')->get();
        $conversation->markReadBy($user);

        return $this->success([
            'conversation' => $this->row($conversation->load('lastMessage'), $user),
            'messages' => $messages->map(fn (Message $m) => $this->messageRow($m, $user))->values(),
            'unread_count' => Conversation::unreadCountFor($user),
        ]);
    }

    public function reply(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $conversation = Conversation::query()->for($user)->findOrFail($id);

        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:2000'],
        ], ['body.required' => 'Write your message.']);

        $message = DB::transaction(fn () => $this->addMessage($conversation, $user, $data['body'], false));

        return $this->success([
            'message' => $this->messageRow($message->load('sender'), $user),
        ], 'Sent.', 201);
    }

    /* ----------------------------------------------------------------- */

    /**
     * Checks who the user may write to, and returns the two sides of the new conversation.
     *
     * @return array{0: array, 1: ?string}  [attributes, error message]
     */
    private function newConversation(User $user, string $to, ?Task $task): array
    {
        // To the admin team
        if ($to === 'admin') {
            if ($user->isAdmin()) {
                return [[], 'Choose a student or a company.'];
            }

            return [['user_id' => $user->id, 'other_id' => null, 'with_admin' => true], null];
        }

        $recipient = ctype_digit($to) ? User::find((int) $to) : null;
        if (! $recipient || $recipient->id === $user->id) {
            return [[], 'This person was not found.'];
        }

        // Admin -> any student or company
        if ($user->isAdmin()) {
            if ($recipient->isAdmin()) {
                return [[], 'Choose a student or a company.'];
            }

            return [['user_id' => $recipient->id, 'other_id' => null, 'with_admin' => true], null];
        }

        // Student -> company, from one of its tasks
        if ($user->isMember()) {
            if (! $recipient->isCompany() || ! $task || $task->company_id !== $recipient->id) {
                return [[], 'You can message a company from one of its tasks.'];
            }
            $canSee = $task->assigned_student_id === $user->id
                || Task::query()->available()->whereKey($task->id)->exists()
                || Application::query()->where('task_id', $task->id)->where('student_id', $user->id)->exists();
            if (! $canSee) {
                return [[], 'This task is not available anymore.'];
            }

            return [['user_id' => $user->id, 'other_id' => $recipient->id, 'with_admin' => false], null];
        }

        // Company -> a student who worked on one of its tasks
        if ($user->isCompany()) {
            $worked = Task::query()->where('company_id', $user->id)->where('assigned_student_id', $recipient->id);
            if ($task) {
                $worked->whereKey($task->id);
            }
            if (! $recipient->isMember() || ! $worked->exists()) {
                return [[], 'You can message students who worked on your tasks.'];
            }

            return [['user_id' => $user->id, 'other_id' => $recipient->id, 'with_admin' => false], null];
        }

        return [[], 'You cannot send messages.'];
    }

    private function isRelated(User $user, Task $task): bool
    {
        return $task->company_id === $user->id
            || $task->assigned_student_id === $user->id
            || Application::query()->where('task_id', $task->id)->where('student_id', $user->id)->exists();
    }

    private function addMessage(Conversation $conversation, User $sender, string $body, bool $isNew): Message
    {
        // Was the other side up to date before this message? Then tell them (one notice per unread batch).
        $otherSide = $conversation->sideOf($sender) === 'user' ? 'other' : 'user';
        $otherReadId = $conversation->{$otherSide.'_read_id'};
        $shouldNotify = $isNew || ! $conversation->last_message_id || ($otherReadId && $otherReadId >= $conversation->last_message_id);

        $message = $conversation->messages()->create([
            'sender_id' => $sender->id,
            'body' => trim($body),
        ]);

        $conversation->forceFill([
            'last_message_at' => $message->created_at,
            'last_message_id' => $message->id,
            $conversation->sideOf($sender).'_read_id' => $message->id,
        ])->save();

        if ($shouldNotify) {
            $this->notifyOtherSide($conversation, $sender, $message);
        }

        return $message;
    }

    private function notifyOtherSide(Conversation $conversation, User $sender, Message $message): void
    {
        $from = Conversation::displayName($sender);
        $text = Str::limit($message->body, 90);
        $notice = fn (string $area) => new TaskBridgeNotification(
            'message',
            'New message from '.$from,
            $text,
            '/'.$area.'/messages?c='.$conversation->id
        );

        // The admin team sees new messages from the number next to "Messages" (admins have no bell).
        if ($conversation->with_admin && ! $sender->isAdmin()) {
            return;
        }

        $recipient = $conversation->with_admin
            ? $conversation->user
            : ($conversation->user_id === $sender->id ? $conversation->other : $conversation->user);

        if ($recipient) {
            $recipient->notify($notice($recipient->isCompany() ? 'company' : 'member'));
        }
    }

    private function row(Conversation $conversation, User $viewer): array
    {
        $side = $conversation->sideOf($viewer);

        if ($conversation->with_admin) {
            $with = $viewer->isAdmin()
                ? Conversation::person($conversation->user)
                : ['id' => null, 'name' => 'TaskBridge admin', 'role' => 'admin', 'picture' => null];
        } else {
            $with = Conversation::person($side === 'user' ? $conversation->other : $conversation->user);
        }

        $last = $conversation->lastMessage;

        return [
            'id' => $conversation->id,
            'subject' => $conversation->subject,
            'with_admin' => $conversation->with_admin,
            'with' => $with,
            'task' => $conversation->task ? [
                'id' => $conversation->task->id,
                'title' => $conversation->task->title,
                'slug' => $conversation->task->slug,
            ] : null,
            'last_message' => $last ? [
                'body' => Str::limit($last->body, 80),
                'mine' => $this->isMine($last, $viewer),
                'created_at' => $this->iso($last->created_at),
            ] : null,
            'unread' => $conversation->isUnreadFor($viewer),
            'last_message_at' => $this->iso($conversation->last_message_at),
        ];
    }

    private function messageRow(Message $message, User $viewer): array
    {
        return [
            'id' => $message->id,
            'body' => $message->body,
            'mine' => $this->isMine($message, $viewer),
            'sender' => Conversation::person($message->sender),
            'created_at' => $this->iso($message->created_at),
        ];
    }

    /** For admins, any admin's message counts as "mine" (the admin team). */
    private function isMine(Message $message, User $viewer): bool
    {
        if ($message->sender_id === $viewer->id) {
            return true;
        }

        return $viewer->isAdmin() && $message->sender && $message->sender->isAdmin();
    }
}
