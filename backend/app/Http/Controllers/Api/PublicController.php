<?php

namespace App\Http\Controllers\Api;

use App\Models\Category;
use App\Models\CommissionRule;
use App\Models\Setting;
use App\Services\CommissionCalculator;
use Illuminate\Http\JsonResponse;

/**
 * Public, read-only endpoints used by the landing page and the registration forms.
 */
class PublicController extends ApiController
{
    /** Only active categories and only safe public fields. */
    public function categories(): JsonResponse
    {
        $categories = Category::where('is_active', true)
            ->withCount(['tasks as open_tasks_count' => fn ($q) => $q->where('status', 'open')])
            ->orderBy('name')
            ->get()
            ->map(fn (Category $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'description' => $c->description,
                'open_tasks_count' => $c->open_tasks_count,
            ]);

        return $this->success($categories);
    }

    /**
     * Active commission rules + worked examples calculated by the backend, so the
     * company registration page always shows the real, current policy.
     */
    public function commissionRules(CommissionCalculator $calculator): JsonResponse
    {
        $rules = CommissionRule::active()->orderBy('min_amount')->get();

        $examples = [];
        foreach (['40.00', '100.00'] as $amount) {
            try {
                $examples[] = $calculator->calculate($amount);
            } catch (\RuntimeException) {
                // amount not covered by the current rules; skip the example
            }
        }

        return $this->success([
            'currency' => Setting::currency(),
            'rules' => $rules->map->toPublicArray()->values(),
            'examples' => $examples,
        ]);
    }
}
