<?php

namespace App\Services;

use App\Models\Task;
use RuntimeException;

/**
 * Asks Google Gemini (free tier) how well a student's submission matches
 * the task requirements, and returns a score from 0 to 100.
 *
 * The AI checks everything the student sent: the description, the uploaded
 * files (code, zip, Word, PDF, images) and a public GitHub link.
 * SubmissionReader collects all of it.
 */
class AiReviewService
{
    public function __construct(private SubmissionReader $reader, private GeminiClient $gemini)
    {
    }

    public function isConfigured(): bool
    {
        return $this->gemini->isConfigured();
    }

    /**
     * @return array{score: int, verdict: string, summary: string, met_requirements: array, missing_requirements: array, suggestions: array}
     */
    public function review(Task $task): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('The AI review is not set up yet. Add GEMINI_API_KEY to the backend .env file.');
        }

        if (empty($task->submission_description) && empty($task->submission_files) && empty($task->submission_link)) {
            throw new RuntimeException('The student has not submitted any work for this task yet.');
        }

        // Read the files and the GitHub link.
        $submission = $this->reader->read($task);

        // The question for the AI, then the PDF files and images after it.
        $parts = [['text' => $this->buildPrompt($task, $submission)]];
        foreach ($submission['attachments'] as $attachment) {
            $parts[] = ['inline_data' => $attachment];
        }

        $result = $this->gemini->askForJson($parts);

        if (! isset($result['score'])) {
            throw new RuntimeException('The AI answer could not be read. Please try again.');
        }

        $review = $this->cleanResult($result);

        // Keep a list of what was checked, so the company knows what the AI saw.
        $review['files_checked'] = $submission['checked'];
        $review['files_skipped'] = $submission['skipped'];

        return $review;
    }

    private function buildPrompt(Task $task, array $submission): string
    {
        $skills = implode(', ', $task->skillNames());
        $tools = implode(', ', $task->required_tools ?? []);
        $languages = implode(', ', $task->programming_languages ?? []);
        $link = $task->submission_link ?: 'No link';
        $files = $submission['text'] ?: 'No code or text files.';
        $attachmentsNote = count($submission['attachments']) > 0
            ? count($submission['attachments']).' PDF file(s) or image(s) are attached after this message. Check them too.'
            : 'No PDF files or images.';

        return <<<PROMPT
You are a strict reviewer. A university student submitted work for a paid task.
Check EVERYTHING the student sent: the description, every file below, and the attached PDF files and images.
Go through the requirements and the expected deliverables one by one and decide if each one is covered.
If the work is code, check that the code really does what is required, and look for missing parts and clear bugs.
Do not give points for things that are only promised in the description but are not in the files.

TASK TITLE:
{$task->title}

TASK DESCRIPTION:
{$task->description}

REQUIREMENTS:
{$task->requirements}

EXPECTED DELIVERABLES:
{$task->expected_deliverables}

REQUIRED SKILLS: {$skills}
REQUIRED TOOLS: {$tools}
PROGRAMMING LANGUAGES: {$languages}

WORKFLOW INSTRUCTIONS:
{$task->workflow_instructions}

STUDENT DESCRIPTION OF THE WORK:
{$task->submission_description}

STUDENT LINK: {$link}

STUDENT FILES:
{$files}

OTHER FILES: {$attachmentsNote}

Answer with JSON only, in this exact shape:
{
  "score": number from 0 to 100 (how much of the requirements the work really meets),
  "verdict": "meets" or "partially_meets" or "does_not_meet",
  "summary": "2 or 3 short sentences for the company",
  "requirements_check": [
    {"requirement": "one requirement or deliverable", "status": "met" or "partial" or "missing", "note": "short reason, mention the file"}
  ],
  "met_requirements": ["requirement that is covered", "..."],
  "missing_requirements": ["requirement that is missing or weak", "..."],
  "suggestions": ["change the company could ask for", "..."]
}
PROMPT;
    }

    /** Makes sure every field exists and has the right type. */
    private function cleanResult(array $result): array
    {
        $score = (int) round((float) $result['score']);
        $score = max(0, min(100, $score));

        $verdict = $result['verdict'] ?? '';
        if (! in_array($verdict, ['meets', 'partially_meets', 'does_not_meet'], true)) {
            if ($score >= 80) {
                $verdict = 'meets';
            } elseif ($score >= 50) {
                $verdict = 'partially_meets';
            } else {
                $verdict = 'does_not_meet';
            }
        }

        return [
            'score' => $score,
            'verdict' => $verdict,
            'summary' => (string) ($result['summary'] ?? ''),
            'met_requirements' => array_values(array_map('strval', (array) ($result['met_requirements'] ?? []))),
            'missing_requirements' => array_values(array_map('strval', (array) ($result['missing_requirements'] ?? []))),
            'suggestions' => array_values(array_map('strval', (array) ($result['suggestions'] ?? []))),
            'requirements_check' => $this->cleanChecks($result['requirements_check'] ?? []),
        ];
    }

    /** Each check must have a requirement, a status (met / partial / missing) and a note. */
    private function cleanChecks($checks): array
    {
        $clean = [];
        foreach ((array) $checks as $check) {
            if (! is_array($check) || empty($check['requirement'])) {
                continue;
            }

            $status = $check['status'] ?? 'missing';
            if (! in_array($status, ['met', 'partial', 'missing'], true)) {
                $status = 'missing';
            }

            $clean[] = [
                'requirement' => (string) $check['requirement'],
                'status' => $status,
                'note' => (string) ($check['note'] ?? ''),
            ];
        }

        return $clean;
    }
}
