<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\PageBlock;
use App\Models\PageFile;
use App\Models\ProfilePage;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
    Storage::fake('local');
    $this->seed(LookupSeeder::class);
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = app(ProfileService::class)->create($this->user, [
        'display_name' => 'Main',
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);
});

function pagePng(): UploadedFile
{
    return UploadedFile::fake()->createWithContent('photo.png', base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ));
}

function makePage($test, string $title = 'Products'): int
{
    return $test->withToken($test->token)
        ->postJson("/api/v1/me/profiles/{$test->profile->id}/pages", ['title' => $title])
        ->assertCreated()
        ->json('data.id');
}

test('make a page and see it in my list with my limit', function () {
    $id = makePage($this);

    $this->withToken($this->token)->getJson("/api/v1/me/profiles/{$this->profile->id}/pages")
        ->assertOk()
        ->assertJsonPath('data.0.id', $id)
        ->assertJsonPath('data.0.title', 'Products')
        ->assertJsonPath('meta.limit', 10);
});

test('a profile without the Trust Mark has 10 pages, a verified one 30', function () {
    ProfilePage::unguard();
    for ($i = 0; $i < 10; $i++) {
        $this->profile->pages()->create(['title' => "Page $i"]);
    }
    $url = "/api/v1/me/profiles/{$this->profile->id}/pages";
    $this->withToken($this->token)->postJson($url, ['title' => 'Eleven'])
        ->assertStatus(409)->assertJsonPath('code', 'pageLimitReached');

    $this->profile->forceFill(['is_verified' => true])->save();
    $this->withToken($this->token)->postJson($url, ['title' => 'Eleven'])->assertCreated();
    $this->withToken($this->token)->getJson($url)->assertJsonPath('meta.limit', 30);
});

test('text, pictures and video blocks keep their order and can move', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";

    $text = $this->withToken($this->token)->postJson($url, ['type' => 'text', 'body' => 'Hello', 'layout' => 'heading'])
        ->assertCreated()->assertJsonPath('data.layout', 'heading')->json('data.id');
    $images = $this->withToken($this->token)->postJson($url, ['type' => 'images', 'layout' => 'products', 'animation' => 'zoom'])
        ->assertCreated()->assertJsonPath('data.animation', 'zoom')->json('data.id');
    $this->withToken($this->token)->postJson($url, ['type' => 'video', 'video_url' => 'https://www.youtube.com/watch?v=abc'])
        ->assertCreated()->assertJsonPath('data.video_url', 'https://www.youtube.com/watch?v=abc');

    $this->withToken($this->token)->postJson("$url/{$images}/move", ['direction' => 'up'])
        ->assertOk()
        ->assertJsonPath('data.blocks.0.id', $images)
        ->assertJsonPath('data.blocks.1.id', $text)
        ->assertJsonPath('data.blocks.2.type', 'video');
});

test('a video must be a YouTube or Vimeo link or a video file', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";

    $this->withToken($this->token)->postJson($url, ['type' => 'video', 'video_url' => 'https://evil.example/x'])
        ->assertStatus(422)->assertJsonPath('errors.video_url.0', 'invalidField');
    $this->withToken($this->token)->postJson($url, ['type' => 'video'])
        ->assertStatus(422);

    $response = $this->withToken($this->token)->post($url, [
        'type' => 'video',
        'video' => UploadedFile::fake()->create('clip.mp4', 200, 'video/mp4'),
    ], ['Accept' => 'application/json'])->assertCreated();
    Storage::disk('public')->assertExists(str_replace('/storage/', '', $response->json('data.video')));
});

test('pictures with title, text and price go in a pictures block', function () {
    $page = makePage($this);
    $block = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$page}/blocks", ['type' => 'images'])
        ->json('data.id');
    $url = "/api/v1/me/pages/{$page}/blocks/{$block}/items";

    $item = $this->withToken($this->token)->post($url, [
        'image' => pagePng(), 'title' => 'Chair', 'text' => 'Oak wood', 'price' => '50,000 SYP',
    ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('data.price', '50,000 SYP')->json('data.id');

    $this->withToken($this->token)->patchJson("$url/{$item}", ['price' => '45,000 SYP'])
        ->assertOk()->assertJsonPath('data.price', '45,000 SYP');

    $this->getJson("/api/v1/profiles/{$this->profile->id}/pages")
        ->assertOk()->assertJsonPath('data.0.blocks_count', 1);
    expect($this->getJson("/api/v1/profiles/{$this->profile->id}/pages")->json('data.0.cover'))->toStartWith('/storage/pages/');

    $this->withToken($this->token)->deleteJson("$url/{$item}")->assertNoContent();
    expect(PageBlock::find($block)->items()->count())->toBe(0);
});

test('the file box: folders and files, downloaded by anyone', function () {
    $page = makePage($this);

    $this->withToken($this->token)->postJson("/api/v1/me/pages/{$page}/folders", ['name' => 'Prices'])
        ->assertStatus(409)->assertJsonPath('code', 'fileBoxOff');

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$page}", ['has_file_box' => true])
        ->assertOk()->assertJsonPath('data.has_file_box', true);
    $folder = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$page}/folders", ['name' => 'Prices'])
        ->assertCreated()->json('data.id');

    $file = $this->withToken($this->token)->post("/api/v1/me/pages/{$page}/folders/{$folder}/files", [
        'file' => UploadedFile::fake()->create('list.xlsx', 30, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
    ], ['Accept' => 'application/json'])->assertCreated()
        ->assertJsonPath('data.name', 'list.xlsx')
        ->assertJsonPath('data.extension', 'xlsx')
        ->json('data');

    $this->withToken($this->token)->post("/api/v1/me/pages/{$page}/folders/{$folder}/files", [
        'file' => UploadedFile::fake()->create('virus.exe', 30),
    ], ['Accept' => 'application/json'])->assertStatus(422);

    $this->get($file['url'])->assertOk()->assertDownload('list.xlsx');

    $this->getJson("/api/v1/pages/{$page}")
        ->assertOk()
        ->assertJsonPath('data.folders.0.name', 'Prices')
        ->assertJsonPath('data.folders.0.files.0.id', $file['id']);
});

test('another account cannot change my page; deleting a page removes its files', function () {
    $page = makePage($this);
    $other = User::factory()->create()->createToken('x')->plainTextToken;
    app('auth')->forgetGuards();

    $this->withToken($other)->patchJson("/api/v1/me/pages/{$page}", ['title' => 'Mine'])->assertNotFound();
    app('auth')->forgetGuards();

    $block = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$page}/blocks", ['type' => 'images'])
        ->json('data.id');
    $this->withToken($this->token)->post("/api/v1/me/pages/{$page}/blocks/{$block}/items", ['image' => pagePng()], ['Accept' => 'application/json'])
        ->assertCreated();
    expect(Storage::disk('public')->allFiles("pages/{$page}"))->toHaveCount(1);

    $this->withToken($this->token)->deleteJson("/api/v1/me/pages/{$page}")->assertNoContent();
    expect(ProfilePage::count())->toBe(0)
        ->and(Storage::disk('public')->allFiles("pages/{$page}"))->toHaveCount(0);
});

test('a page of a banned account is hidden', function () {
    $page = makePage($this);
    $this->getJson("/api/v1/pages/{$page}")->assertOk()->assertJsonPath('data.title', 'Products');

    $this->user->forceFill(['status' => User::STATUS_BANNED])->save();
    $this->getJson("/api/v1/pages/{$page}")->assertNotFound();
    $this->getJson("/api/v1/profiles/{$this->profile->id}/pages")->assertOk()->assertJsonCount(0, 'data');
});

test('a sound block keeps an audio file and its name, and only takes sound files', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";

    $this->withToken($this->token)->postJson($url, ['type' => 'audio'])
        ->assertStatus(422)->assertJsonValidationErrors('audio');
    $this->withToken($this->token)->post($url, [
        'type' => 'audio',
        'audio' => UploadedFile::fake()->create('notes.pdf', 50, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('audio');

    $response = $this->withToken($this->token)->post($url, [
        'type' => 'audio',
        'body' => 'Morning song',
        'audio' => UploadedFile::fake()->create('song.mp3', 300, 'audio/mpeg'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.type', 'audio')
        ->assertJsonPath('data.body', 'Morning song');
    $path = str_replace('/storage/', '', $response->json('data.audio'));
    Storage::disk('public')->assertExists($path);

    $this->withToken($this->token)->deleteJson("{$url}/{$response->json('data.id')}")->assertNoContent();
    Storage::disk('public')->assertMissing($path);
});

test('a text block keeps its style (gradient, font, size) and refuses bad values', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";
    $style = [
        'preset' => 'sunset', 'gradient' => true, 'colors' => ['#ff9a3c', '#ff4d8d', '#7b5cff'],
        'variant' => 'flow', 'speed' => 8, 'font' => 'serif', 'size' => 32, 'bold' => true, 'italic' => true, 'align' => 'center', 'reveal' => 'words', 'reveal_effect' => 'rise',
    ];

    $id = $this->withToken($this->token)->postJson($url, ['type' => 'text', 'body' => 'Hello', 'style' => $style])
        ->assertCreated()->assertJsonPath('data.style.font', 'serif')->assertJsonPath('data.style.reveal', 'words')->assertJsonPath('data.style.colors.1', '#ff4d8d')
        ->json('data.id');

    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['style' => ['font' => 'comic']])->assertStatus(422);
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['style' => ['colors' => ['red', 'blue']]])->assertStatus(422);
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['style' => ['size' => 500]])->assertStatus(422);
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['style' => ['size' => 40, 'bold' => false]])
        ->assertOk()->assertJsonPath('data.style.size', 40);
});

test('a picture grid keeps its settings, spans and order', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";
    $block = $this->withToken($this->token)->postJson($url, [
        'type' => 'images', 'layout' => 'grid', 'style' => ['columns' => 4, 'row_height' => 140, 'gap' => 8, 'radius' => 16],
    ])->assertCreated()->assertJsonPath('data.style.columns', 4)->json('data.id');

    $this->withToken($this->token)->patchJson("{$url}/{$block}", ['style' => ['columns' => 9]])->assertStatus(422);

    $ids = [];
    foreach (['a', 'b', 'c'] as $name) {
        $ids[] = $this->withToken($this->token)->post("{$url}/{$block}/items", ['image' => pagePng(), 'title' => $name], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.col_span', 1)->json('data.id');
    }

    $this->withToken($this->token)->patchJson("{$url}/{$block}/items/{$ids[0]}", ['col_span' => 2, 'row_span' => 2])
        ->assertOk()->assertJsonPath('data.col_span', 2)->assertJsonPath('data.row_span', 2);
    $this->withToken($this->token)->patchJson("{$url}/{$block}/items/{$ids[0]}", ['col_span' => 7])->assertStatus(422);

    $this->withToken($this->token)->postJson("{$url}/{$block}/items/{$ids[0]}/move", ['direction' => 'down'])
        ->assertOk()->assertJsonPath('data.items.0.title', 'b')->assertJsonPath('data.items.1.title', 'a');
});

test('a picture can be put in a chosen cell of the grid and moved', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";
    $block = $this->withToken($this->token)->postJson($url, [
        'type' => 'images', 'layout' => 'grid', 'style' => ['columns' => 5, 'rows' => 5, 'row_height' => 90, 'gap' => 8],
    ])->assertCreated()->assertJsonPath('data.style.rows', 5)->json('data.id');

    $item = $this->withToken($this->token)->post("{$url}/{$block}/items", [
        'image' => pagePng(), 'col_start' => 2, 'row_start' => 3, 'col_span' => 2,
    ], ['Accept' => 'application/json'])->assertCreated()
        ->assertJsonPath('data.col_start', 2)->assertJsonPath('data.row_start', 3)->assertJsonPath('data.col_span', 2)
        ->json('data.id');

    $this->withToken($this->token)->patchJson("{$url}/{$block}/items/{$item}", ['col_start' => 4, 'row_start' => 1])
        ->assertOk()->assertJsonPath('data.col_start', 4)->assertJsonPath('data.row_start', 1);
    $this->withToken($this->token)->patchJson("{$url}/{$block}/items/{$item}", ['col_start' => 9])->assertStatus(422);
});

test('a page can have a cover and a background (file, colour or gradient), 5 MB at most', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}";
    $json = ['Accept' => 'application/json'];

    $cover = $this->withToken($this->token)->post("{$url}/cover", ['image' => pagePng()], $json)->assertOk()->json('data.header');
    Storage::disk('public')->assertExists(str_replace('/storage/', '', $cover));
    $this->withToken($this->token)->post("{$url}/cover", ['image' => UploadedFile::fake()->create('big.png', 6000, 'image/png')], $json)
        ->assertStatus(422);

    $bg = $this->withToken($this->token)->post("{$url}/background", [
        'file' => UploadedFile::fake()->create('loop.mp4', 3000, 'video/mp4'), 'dim' => 40,
    ], $json)->assertOk()->assertJsonPath('data.background.kind', 'media')->assertJsonPath('data.background.style.dim', 40)
        ->json('data.background.url');
    $path = str_replace('/storage/', '', $bg);
    Storage::disk('public')->assertExists($path);
    $this->withToken($this->token)->post("{$url}/background", ['file' => UploadedFile::fake()->create('huge.mp4', 6000, 'video/mp4')], $json)
        ->assertStatus(422);
    $this->withToken($this->token)->post("{$url}/background", ['file' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')], $json)
        ->assertStatus(422);

    // a gradient replaces the file
    $this->withToken($this->token)->patchJson($url, [
        'bg_kind' => 'gradient', 'bg_style' => ['colors' => ['#112233', '#445566'], 'angle' => 135, 'dim' => 10],
    ])->assertOk()->assertJsonPath('data.background.kind', 'gradient')->assertJsonPath('data.background.url', null);
    Storage::disk('public')->assertMissing($path);
    $this->withToken($this->token)->patchJson($url, ['bg_kind' => 'media'])->assertStatus(422);
    $this->withToken($this->token)->patchJson($url, ['bg_style' => ['colors' => ['red', 'blue']]])->assertStatus(422);

    $this->withToken($this->token)->deleteJson("{$url}/cover")->assertOk()->assertJsonPath('data.header', null);
    Storage::disk('public')->assertMissing(str_replace('/storage/', '', $cover));
});

test('a price list keeps its rows and layout and refuses bad ones', function () {
    $page = makePage($this);
    $url = "/api/v1/me/pages/{$page}/blocks";
    $rows = [
        ['label' => 'Logo design', 'note' => '3 drafts', 'price' => '150,000 SYP', 'featured' => true],
        ['label' => 'Website', 'price' => '2,000,000 SYP'],
    ];

    $id = $this->withToken($this->token)->postJson($url, ['type' => 'prices', 'layout' => 'plans', 'data' => ['heading' => 'Prices', 'rows' => $rows]])
        ->assertCreated()->assertJsonPath('data.layout', 'plans')->assertJsonPath('data.prices.rows.0.label', 'Logo design')
        ->assertJsonPath('data.prices.rows.0.featured', true)->json('data.id');

    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['layout' => 'table'])->assertOk()->assertJsonPath('data.layout', 'table');
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['layout' => 'gallery'])->assertOk()->assertJsonPath('data.layout', 'table');
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['data' => ['rows' => [['price' => '1']]]])->assertStatus(422);
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['data' => ['rows' => array_fill(0, 41, ['label' => 'x'])]])->assertStatus(422);
    $this->withToken($this->token)->patchJson("{$url}/{$id}", ['data' => ['rows' => [['label' => 'Only one', 'price' => '5']]]])
        ->assertOk()->assertJsonCount(1, 'data.prices.rows');
});

it('counts a visit of a stranger, not of the owner, and only the owner sees the number', function () {
    $id = makePage($this);
    // A stranger: no token, and no user remembered from the request before.
    $this->flushHeaders();
    app('auth')->forgetGuards();

    $this->postJson("/api/v1/pages/{$id}/view")->assertNoContent();
    $this->postJson("/api/v1/pages/{$id}/view")->assertNoContent();
    // The owner's own visit is not counted.
    $this->withToken($this->token)->postJson("/api/v1/pages/{$id}/view")->assertNoContent();

    expect(ProfilePage::find($id)->views_count)->toBe(2);

    $this->withToken($this->token)->getJson("/api/v1/me/pages/{$id}")
        ->assertOk()->assertJsonPath('data.views_count', 2);
    $this->getJson("/api/v1/pages/{$id}")->assertOk()->assertJsonMissingPath('data.views_count');
});

it('saves the page design and the look of a section, and hides a hidden section from visitors', function () {
    $id = makePage($this);
    $shown = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", ['type' => 'text', 'body' => 'Shown'])->json('data.id');
    $hidden = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", ['type' => 'text', 'body' => 'Hidden'])->json('data.id');

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}", [
        'theme' => ['preset' => 'ocean', 'accent' => '#0EA5E9', 'width' => 'wide', 'gap' => 'airy', 'header' => 'hero', 'radius' => 16, 'heading_font' => 'montserrat'],
    ])->assertOk()->assertJsonPath('data.theme.width', 'wide');

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}", ['theme' => ['width' => 'giant']])
        ->assertStatus(422);

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}/blocks/{$shown}", [
        'look' => ['width' => 'narrow', 'bg' => 'custom', 'color' => '#112233', 'pad' => 'l', 'align' => 'center'],
    ])->assertOk()->assertJsonPath('data.look.bg', 'custom');
    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}/blocks/{$hidden}", ['look' => ['hidden' => true]])
        ->assertOk();

    $public = $this->getJson("/api/v1/pages/{$id}")->assertOk();
    expect(collect($public->json('data.blocks'))->pluck('id')->all())->toBe([$shown]);
    expect($public->json('data.theme.header'))->toBe('hero');

    // The owner still sees both in the editor.
    expect($this->withToken($this->token)->getJson("/api/v1/me/pages/{$id}")->json('data.blocks'))->toHaveCount(2);
});

it('adds the builder elements, copies a block and saves a new order', function () {
    $id = makePage($this);
    $button = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", [
        'type' => 'button', 'body' => 'Book now', 'data' => ['url' => 'https://example.com'],
        'look' => ['bg' => 'accent', 'join' => true],
    ])->assertCreated()->assertJsonPath('data.prices.url', 'https://example.com')->json('data.id');
    $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", [
        'type' => 'button', 'body' => 'Bad', 'data' => ['url' => 'javascript:alert(1)'],
    ])->assertStatus(422);
    $faq = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", [
        'type' => 'faq', 'data' => ['rows' => [['label' => 'Open on Friday?', 'note' => 'Yes.']]],
    ])->assertCreated()->json('data.id');
    $divider = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", ['type' => 'divider', 'layout' => 'wave'])
        ->assertCreated()->json('data.id');

    $blocks = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks/{$button}/copy")
        ->assertOk()->json('data.blocks');
    expect($blocks)->toHaveCount(4);
    expect($blocks[1]['body'])->toBe('Book now');

    $ids = collect($blocks)->pluck('id')->reverse()->values()->all();
    $this->withToken($this->token)->putJson("/api/v1/me/pages/{$id}/blocks/order", ['ids' => $ids])
        ->assertOk()->assertJsonPath('data.blocks.0.id', $divider);
    $this->withToken($this->token)->putJson("/api/v1/me/pages/{$id}/blocks/order", ['ids' => [$faq]])
        ->assertStatus(422);
});

it('saves a free (canvas) block with its pictures and a section background picture, and copies it', function () {
    $id = makePage($this);
    $canvas = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks", ['type' => 'canvas', 'data' => ['ratio' => '16:9']])
        ->assertCreated()->json('data.id');
    $item = $this->withToken($this->token)->post("/api/v1/me/pages/{$id}/blocks/{$canvas}/items", ['image' => pagePng()])
        ->assertCreated()->json('data.id');

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}/blocks/{$canvas}", ['data' => [
        'ratio' => '4:3',
        'bg' => ['kind' => 'gradient', 'colors' => ['#112233', '#445566'], 'angle' => 90],
        'layers' => [
            ['id' => 'a', 'kind' => 'image', 'item_id' => $item, 'x' => 10, 'y' => 10, 'w' => 40, 'h' => 50, 'r' => 5, 'anim' => 'rise'],
            ['id' => 'b', 'kind' => 'text', 'text' => 'Hello', 'x' => 55, 'y' => 20, 'w' => 40, 'h' => 20, 'size' => 4, 'color' => '#FFFFFF', 'weight' => 700],
        ],
    ]])->assertOk()->assertJsonPath('data.prices.layers.1.text', 'Hello');

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}/blocks/{$canvas}", ['data' => [
        'layers' => [['id' => 'x', 'kind' => 'video', 'x' => 0, 'y' => 0, 'w' => 10, 'h' => 10]],
    ]])->assertStatus(422);

    $this->withToken($this->token)->post("/api/v1/me/pages/{$id}/blocks/{$canvas}/background", ['image' => pagePng()])
        ->assertOk()->assertJsonPath('data.look.bg', 'image');

    $blocks = $this->withToken($this->token)->postJson("/api/v1/me/pages/{$id}/blocks/{$canvas}/copy")->assertOk()->json('data.blocks');
    $copied = $blocks[1];
    expect($copied['prices']['layers'][0]['item_id'])->toBe($copied['items'][0]['id']);
    expect($copied['prices']['layers'][0]['item_id'])->not->toBe($item);
    expect($copied['bg_image'])->not->toBeNull();
});

test('words can be placed freely on the cover of a page', function () {
    $id = makePage($this);
    $layers = [['id' => 'a1', 'text' => 'Hello', 'x' => 10, 'y' => 20, 'w' => 40, 'h' => 15, 'size' => 6, 'color' => '#FFFFFF', 'weight' => 900]];

    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}", ['cover_layers' => $layers])
        ->assertOk()
        ->assertJsonPath('data.cover_layers.0.text', 'Hello');

    $layers[0]['color'] = 'red';
    $this->withToken($this->token)->patchJson("/api/v1/me/pages/{$id}", ['cover_layers' => $layers])
        ->assertStatus(422);
});
