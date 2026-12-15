<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Task;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * The student sends the finished work for a task.
 *
 *   POST /api/member/tasks/{id}/submit   (multipart/form-data)
 *        submission_description  text, required
 *        submission_link         link, optional (for example a GitHub repository)
 *        files[]                 up to 10 files, 20 MB each (code, zip, pdf, images, word...)
 *
 * After sending, the task becomes "under_review" (Under review) and the company is notified.
 */
class SubmissionController extends ApiController
{
    public function submit(Request $request, int $id): JsonResponse
    {
        $student = $request->user();

        // Only the student who was accepted for the task can send work.
        $task = Task::where('assigned_student_id', $student->id)->findOrFail($id);

        if (! in_array($task->status, ['in_progress', 'changes_requested'], true)) {
            return $this->error('You can only send work for a task that is in progress or needs changes.', 409);
        }

        $data = $request->validate([
            'submission_description' => ['required', 'string', 'min:20', 'max:10000'],
            'submission_link' => ['nullable', 'url:http,https', 'max:500'],
            'files' => ['nullable', 'array', 'max:10'],
            'files.*' => ['file', 'max:20480'], // 20 MB
        ], [
            'files.max' => 'You can upload up to 10 files.',
            'files.*.max' => 'Each file must be 20 MB or less.',
        ], [
            'submission_description' => 'description of your work',
            'submission_link' => 'link',
        ]);

        // When new files are sent, the old files are replaced.
        $files = $task->submission_files ?? [];
        if ($request->hasFile('files')) {
            foreach ($files as $oldFile) {
                Storage::disk('public')->delete($oldFile['path']);
            }

            $files = [];
            foreach ($request->file('files') as $file) {
                $files[] = [
                    'name' => $file->getClientOriginalName(),
                    'path' => $file->store('submissions/'.$task->id, 'public'),
                    'size' => $file->getSize(),
                    'type' => $file->getClientMimeType(),
                ];
            }
        }

        $task->submission_description = $data['submission_description'];
        $task->submission_link = $data['submission_link'] ?? null;
        $task->submission_files = $files;
        $task->status = 'under_review';
        $task->submitted_at = now();
        // The old AI review belongs to the old work.
        $task->ai_score = null;
        $task->ai_review = null;
        $task->ai_reviewed_at = null;
        $task->save();

        $task->company?->notify(new TaskBridgeNotification(
            'task_submitted',
            'Work submitted for review',
            $student->fullName().' sent the work for "'.$task->title.'".',
            '/company/reviews/'.$task->id
        ));

        return $this->success([
            'id' => $task->id,
            'status' => $task->status,
            'submission_link' => $task->submission_link,
            'submission_files' => $task->submissionFiles(),
        ], 'Your work was sent to the company for review.');
    }
}
