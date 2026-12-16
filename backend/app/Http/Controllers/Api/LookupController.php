<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Area;
use App\Models\City;
use App\Models\JobCategory;
use App\Models\JobTitle;
use Illuminate\Http\JsonResponse;

class LookupController extends Controller
{
    // GET /api/v1/lookups/registration : lists for the sign-up screen.
    public function registration(): JsonResponse
    {
        $categories = JobCategory::with('jobTitles')->orderBy('name')->get()
            ->map(fn (JobCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'job_titles' => $category->jobTitles->sortBy('name')->values()
                    ->map(fn (JobTitle $title) => ['id' => $title->id, 'name' => $title->name]),
            ]);

        return response()->json([
            'cities' => City::orderBy('name')->get(['id', 'name']),
            'job_categories' => $categories,
        ]);
    }

    // GET /api/v1/lookups/names : { Arabic name: English name } of every city, area, job field and job title
    // that has an English name (phase 28). The site in English shows the names with it.
    public function names(): JsonResponse
    {
        $names = [];
        foreach ([City::class, Area::class, JobCategory::class, JobTitle::class] as $model) {
            $model::whereNotNull('name_en')->where('name_en', '!=', '')->get(['name', 'name_en'])
                ->each(function ($row) use (&$names) {
                    $names[$row->name] = $row->name_en;
                });
        }

        return response()->json(['data' => (object) $names]);
    }

    // GET /api/v1/cities/{city}/areas : the areas of one city (profile forms, home search).
    public function areas(int $city): JsonResponse
    {
        $row = City::findOrFail($city);

        return response()->json([
            'data' => $row->areas()->orderBy('name')->get(['id', 'name'])
                ->map(fn (Area $area) => ['id' => $area->id, 'name' => $area->name]),
        ]);
    }
}
