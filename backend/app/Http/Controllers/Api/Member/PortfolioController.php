<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\User;
use App\Services\PortfolioService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 *   GET /api/member/portfolio      my portfolio
 *   PUT /api/member/portfolio      edit the headline, summary, skills, links and project texts
 *   GET /api/portfolios/{slug}     the public portfolio page (anyone can open it)
 */
class PortfolioController extends ApiController
{
    public function show(Request $request, PortfolioService $portfolios): JsonResponse
    {
        return $this->success($portfolios->toArray($request->user()));
    }

    public function update(Request $request, PortfolioService $portfolios): JsonResponse
    {
        $data = $request->validate([
            'headline' => ['nullable', 'string', 'max:250'],
            'professional_summary' => ['nullable', 'string', 'max:3000'],
            'skills' => ['nullable', 'array', 'max:30'],
            'skills.*' => ['nullable', 'string', 'max:100'],
            'links' => ['nullable', 'array', 'max:6'],
            'links.*.label' => ['nullable', 'string', 'max:60'],
            'links.*.url' => ['nullable', 'url:http,https', 'max:500'],
            'projects' => ['nullable', 'array'],
            'projects.*.task_id' => ['nullable', 'integer'],
            'projects.*.title' => ['required_with:projects', 'string', 'max:255'],
            'projects.*.description' => ['nullable', 'string', 'max:2000'],
        ], ['links.*.url.url' => 'Each link must be a full address that starts with https://']);

        $student = $request->user();
        $portfolio = $portfolios->forStudent($student);

        $links = [];
        foreach ($data['links'] ?? [] as $link) {
            if (! empty($link['url'])) {
                $links[] = ['label' => $link['label'] ?: 'Link', 'url' => $link['url']];
            }
        }

        // Projects: the student can change the title and the description, or remove a project.
        $projects = $portfolio->completed_projects ?? [];
        if (array_key_exists('projects', $data)) {
            $newProjects = [];
            foreach (array_reverse($data['projects'] ?? []) as $edited) {
                $old = collect($projects)->first(fn ($p) => is_array($p) && ($p['task_id'] ?? null) && ($p['task_id'] ?? null) === ($edited['task_id'] ?? null)) ?? [];
                $newProjects[] = array_merge($old, [
                    'title' => $edited['title'],
                    'description' => $edited['description'] ?? '',
                ]);
            }
            $projects = $newProjects;
        }

        $portfolio->update([
            'headline' => $data['headline'] ?? null,
            'professional_summary' => $data['professional_summary'] ?? null,
            'skills' => array_values(array_unique(array_filter(array_map('trim', $data['skills'] ?? [])))),
            'links' => $links,
            'completed_projects' => $projects,
        ]);

        return $this->success($portfolios->toArray($student->fresh('portfolio')), 'Your portfolio was saved.');
    }

    public function publicShow(string $slug, PortfolioService $portfolios): JsonResponse
    {
        $student = User::members()->where('portfolio_slug', $slug)->where('status', 'active')->firstOrFail();
        $portfolio = $portfolios->toArray($student);
        unset($portfolio['student']['email']); // not shown to the public

        return $this->success($portfolio);
    }
}
