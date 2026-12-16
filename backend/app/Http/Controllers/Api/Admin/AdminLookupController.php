<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Lookup\SaveAreaRequest;
use App\Http\Requests\Lookup\SaveCityRequest;
use App\Http\Requests\Lookup\SaveJobCategoryRequest;
use App\Http\Requests\Lookup\SaveJobTitleRequest;
use App\Http\Requests\Lookup\UploadCategoryImageRequest;
use App\Models\Area;
use App\Models\City;
use App\Models\JobCategory;
use App\Models\JobTitle;
use App\Services\CategoryImageService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

// Phase 10: the ADMIN manages the lists people choose from: the cities, the job fields
// and the job titles. Something that is used (by a profile or an event) cannot be deleted.
// Phase 17: each job field has a default card picture (made, or uploaded by the admin).
class AdminLookupController extends Controller
{
    public function __construct(private CategoryImageService $images) {}

    // GET /api/v1/admin/lookups : everything for the admin page, with "how many use it".
    public function index(): JsonResponse
    {
        $cities = City::withCount(['profiles', 'events'])
            ->with(['areas' => fn($areas) => $areas->withCount('profiles')->orderBy('name')])
            ->orderBy('name')->get();
        $categories = JobCategory::with(['jobTitles' => fn($titles) => $titles->withCount('profiles')->orderBy('name')])
            ->orderBy('name')->get();

        return response()->json(['data' => [
            'cities' => $cities->map(fn(City $city) => $this->cityData($city) + [
                'areas' => $city->areas->map(fn(Area $area) => $this->areaData($area)),
            ]),
            'job_categories' => $categories->map(fn(JobCategory $category) => $this->categoryData($category) + [
                'job_titles' => $category->jobTitles->map(fn(JobTitle $title) => $this->titleData($title)),
            ]),
        ]]);
    }

    // ---------- cities ----------

    public function storeCity(SaveCityRequest $request): JsonResponse
    {
        $city = City::create($request->validated());

        return response()->json(['data' => $this->cityData($city->loadCount(['profiles', 'events'])) + ['areas' => []]], 201);
    }

    public function updateCity(SaveCityRequest $request, int $city): JsonResponse
    {
        $row = City::findOrFail($city);
        $row->update($request->validated());

        return response()->json(['data' => $this->cityData($row->loadCount(['profiles', 'events']))]);
    }

    public function destroyCity(int $city): Response
    {
        $row = City::withCount(['profiles', 'events'])->findOrFail($city);
        if ($row->profiles_count > 0 || $row->events_count > 0) {
            throw new DomainError('inUse', 409, 'Profiles or events use this city.');
        }

        return $this->deleteRow($row);
    }

    // ---------- areas (inside a city) ----------

    // POST /api/v1/admin/cities/{city}/areas : a new area in that city.
    public function storeArea(SaveAreaRequest $request, int $city): JsonResponse
    {
        $area = City::findOrFail($city)->areas()->create($request->validated());

        return response()->json(['data' => $this->areaData($area->loadCount('profiles'))], 201);
    }

    public function updateArea(SaveAreaRequest $request, int $area): JsonResponse
    {
        $row = Area::findOrFail($area);
        $row->update($request->validated());

        return response()->json(['data' => $this->areaData($row->loadCount('profiles'))]);
    }

    // An area that profiles chose cannot be deleted.
    public function destroyArea(int $area): Response
    {
        $row = Area::withCount('profiles')->findOrFail($area);
        if ($row->profiles_count > 0) {
            throw new DomainError('inUse', 409, 'Profiles use this area.');
        }

        return $this->deleteRow($row);
    }

    // ---------- job fields ----------

    public function storeCategory(SaveJobCategoryRequest $request): JsonResponse
    {
        $category = JobCategory::create($request->validated());
        $this->images->generate($category);

        return response()->json(['data' => $this->categoryData($category) + ['job_titles' => []]], 201);
    }

    public function updateCategory(SaveJobCategoryRequest $request, int $category): JsonResponse
    {
        $row = JobCategory::findOrFail($category);
        $row->update($request->validated());
        // A new name can mean a new icon (a picture the admin uploaded stays).
        $this->images->generate($row);

        return response()->json(['data' => $this->categoryData($row) + ['job_titles' => []]]);
    }

    // POST /api/v1/admin/job-categories/{category}/image : the admin's own default picture.
    public function uploadCategoryImage(UploadCategoryImageRequest $request, int $category): JsonResponse
    {
        $row = JobCategory::findOrFail($category);
        $this->images->upload($row, $request->file('image'));

        return response()->json(['data' => $this->categoryData($row)]);
    }

    // DELETE /api/v1/admin/job-categories/{category}/image : back to the made picture.
    public function resetCategoryImage(int $category): JsonResponse
    {
        $row = JobCategory::findOrFail($category);
        $this->images->reset($row);

        return response()->json(['data' => $this->categoryData($row)]);
    }

    // A field with titles cannot be deleted: the admin deletes (or keeps) its titles first.
    public function destroyCategory(int $category): Response
    {
        $row = JobCategory::withCount('jobTitles')->findOrFail($category);
        if ($row->job_titles_count > 0) {
            throw new DomainError('hasJobTitles', 409, 'Delete the job titles of this field first.');
        }

        $response = $this->deleteRow($row);
        $this->images->delete($row);

        return $response;
    }

    // ---------- job titles ----------

    // POST /api/v1/admin/job-categories/{category}/job-titles : a new title in that field.
    public function storeTitle(SaveJobTitleRequest $request, int $category): JsonResponse
    {
        $title = JobCategory::findOrFail($category)->jobTitles()->create($request->validated());

        return response()->json(['data' => $this->titleData($title->loadCount('profiles'))], 201);
    }

    public function updateTitle(SaveJobTitleRequest $request, int $title): JsonResponse
    {
        $row = JobTitle::findOrFail($title);
        $row->update($request->validated());

        return response()->json(['data' => $this->titleData($row->loadCount('profiles'))]);
    }

    public function destroyTitle(int $title): Response
    {
        $row = JobTitle::withCount('profiles')->findOrFail($title);
        if ($row->profiles_count > 0) {
            throw new DomainError('inUse', 409, 'Profiles use this job title.');
        }

        return $this->deleteRow($row);
    }

    // ---------- helpers ----------

    // The database also refuses (RESTRICT) when someone started to use it a second ago:
    // we answer with the same inUse error instead of a server error.
    private function deleteRow(Model $row): Response
    {
        try {
            $row->delete();
        } catch (QueryException) {
            throw new DomainError('inUse', 409, 'Something uses this now.');
        }

        return response()->noContent();
    }

    private function cityData(City $city): array
    {
        return [
            'id' => $city->id,
            'name' => $city->name,
            // name is shown in the language of the page; name_ar / name_en are for the edit form.
            'name_ar' => $city->name,
            'name_en' => $city->name_en,
            'profiles_count' => $city->profiles_count,
            'events_count' => $city->events_count,
        ];
    }

    private function areaData(Area $area): array
    {
        return [
            'id' => $area->id,
            'city_id' => $area->city_id,
            'name' => $area->name,
            // name is shown in the language of the page; name_ar / name_en are for the edit form.
            'name_ar' => $area->name,
            'name_en' => $area->name_en,
            'profiles_count' => $area->profiles_count,
        ];
    }

    private function categoryData(JobCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            // name is shown in the language of the page; name_ar / name_en are for the edit form.
            'name_ar' => $category->name,
            'name_en' => $category->name_en,
            'default_image' => $category->defaultImageUrl(),
            'has_own_image' => $this->images->isUploaded($category),
        ];
    }

    private function titleData(JobTitle $title): array
    {
        return [
            'id' => $title->id,
            'job_category_id' => $title->job_category_id,
            'name' => $title->name,
            // name is shown in the language of the page; name_ar / name_en are for the edit form.
            'name_ar' => $title->name,
            'name_en' => $title->name_en,
            'profiles_count' => $title->profiles_count,
        ];
    }
}
