<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Sends a question to Google Gemini (free tier) and returns the answer as a PHP array.
 * All the AI features use this class:
 *   - AiReviewService      (the company checks the student's work)
 *   - TaskMatchService     (3 tasks that match the student)
 *   - TaskPlanService      (a plan for solving a task)
 *   - PortfolioService     (the student portfolio)
 *
 * Setup: put a free key from https://aistudio.google.com/apikey in .env:
 *   GEMINI_API_KEY=your-key
 */
class GeminiClient
{
    public function isConfigured(): bool
    {
        return ! empty(config('services.gemini.key'));
    }

    /**
     * @param  array  $parts  [['text' => 'the question'], ['inline_data' => [...]]]
     * @return array The JSON answer of the AI.
     */
    public function askForJson(array $parts, float $temperature = 0.2): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('The AI is not set up yet. Add GEMINI_API_KEY to the backend .env file.');
        }

        $model = config('services.gemini.model');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

        // Try 2 times, because Google sometimes answers "busy" (503) for a moment.
        $response = null;
        for ($try = 1; $try <= 2; $try++) {
            try {
                $response = Http::timeout(120)
                    ->withHeaders(['x-goog-api-key' => config('services.gemini.key')])
                    ->post($url, [
                        'contents' => [['role' => 'user', 'parts' => $parts]],
                        'generationConfig' => [
                            'temperature' => $temperature,
                            'responseMimeType' => 'application/json',
                        ],
                    ]);
            } catch (ConnectionException $e) {
                // No internet, or PHP could not open a secure (https) connection.
                Log::error('Gemini connection failed: '.$e->getMessage());
                throw new RuntimeException('Could not connect to the AI service. Check the internet connection and try again.');
            }

            if ($response->status() !== 503) {
                break;
            }
            sleep(2);
        }

        if ($response->failed()) {
            // Save the real reason in storage/logs/laravel.log to help with fixing it.
            Log::error('Gemini request failed', [
                'status' => $response->status(),
                'model' => $model,
                'body' => $response->body(),
            ]);

            if ($response->status() === 429) {
                throw new RuntimeException('The free AI limit was reached. Please try again in a minute.');
            }
            if (in_array($response->status(), [400, 401, 403], true)) {
                throw new RuntimeException('The AI key was not accepted. Check GEMINI_API_KEY in the backend .env file.');
            }
            if ($response->status() === 404) {
                throw new RuntimeException('The AI model was not found. Check GEMINI_MODEL in the backend .env file.');
            }
            if ($response->status() === 503) {
                throw new RuntimeException('The AI is busy right now. Please try again in a minute.');
            }

            throw new RuntimeException('The AI service is not available right now. Please try again later.');
        }

        // Gemini returns the answer as text inside candidates[0].content.parts[0].text
        $text = (string) $response->json('candidates.0.content.parts.0.text');
        $result = json_decode($text, true);

        if (! is_array($result)) {
            throw new RuntimeException('The AI answer could not be read. Please try again.');
        }

        return $result;
    }
}
