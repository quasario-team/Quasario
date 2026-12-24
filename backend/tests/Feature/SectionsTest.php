<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\Section;
use App\Models\SectionMember;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->mine = sectionTestProfile($this->user, 'My shop', active: true);
    $this->other = sectionTestProfile(User::factory()->create(), 'Sami', active: true);
});

// Helper for these tests (the name must differ from the helpers of other test files).
function sectionTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Puts a profile in a section directly (in the real app this happens when he accepts, R4).
function sectionTestMember(Section $section, $profile): void
{
    SectionMember::create(['section_id' => $section->id, 'member_profile_id' => $profile->id]);
}

test('I can add a team section to my profile', function () {
    $this->withToken($this->token)
        ->postJson("/api/v1/me/profiles/{$this->mine->id}/sections", [
            'name' => '  Our team  ',
            'type' => 'team',
            'phone' => '',
            'email' => 'team@shop.com',
        ])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Our team')
        ->assertJsonPath('data.type', 'team')
        ->assertJsonPath('data.phone', null)
        ->assertJsonPath('data.email', 'team@shop.com')
        ->assertJsonCount(0, 'data.members');

    expect($this->mine->sections()->count())->toBe(1);
});

test('a section without a kind is saved as a team', function () {
    $this->withToken($this->token)
        ->postJson("/api/v1/me/profiles/{$this->mine->id}/sections", [
            'name' => 'Sales',
            'phone' => '0991234567',
            'email' => null,
        ])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Sales')
        ->assertJsonPath('data.type', 'team')
        ->assertJsonPath('data.phone', '0991234567');
});

test('a wrong section form gives the error codes', function () {
    $this->withToken($this->token)
        ->postJson("/api/v1/me/profiles/{$this->mine->id}/sections", [
            'type' => 'friends',
            'phone' => 'abc',
            'email' => 'not-an-email',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'requiredField')
        ->assertJsonPath('errors.type.0', 'invalidField')
        ->assertJsonPath('errors.phone.0', 'invalidField')
        ->assertJsonPath('errors.email.0', 'invalidField');
});

test('a profile can have at most 10 sections', function () {
    for ($i = 1; $i <= Section::MAX_PER_PROFILE; $i++) {
        $this->mine->sections()->create(['name' => "Section $i", 'type' => 'contacts']);
    }

    $this->withToken($this->token)
        ->postJson("/api/v1/me/profiles/{$this->mine->id}/sections", ['name' => 'One more', 'type' => 'team'])
        ->assertStatus(409)
        ->assertJsonPath('code', 'sectionLimitReached');
});

test('the list shows my sections with their members', function () {
    $team = $this->mine->sections()->create(['name' => 'Our team', 'type' => 'team']);
    $this->mine->sections()->create(['name' => 'Sales', 'type' => 'contacts']);
    sectionTestMember($team, $this->other);
    // A section of another profile must not appear.
    $this->other->sections()->create(['name' => 'Not mine', 'type' => 'team']);

    $this->withToken($this->token)->getJson("/api/v1/me/profiles/{$this->mine->id}/sections")
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.name', 'Our team')
        ->assertJsonPath('data.0.members.0.id', $this->other->id)
        ->assertJsonPath('data.0.members.0.display_name', 'Sami')
        ->assertJsonPath('data.1.name', 'Sales');
});

test('I can edit my section', function () {
    $section = $this->mine->sections()->create(['name' => 'Team', 'type' => 'team']);

    $this->withToken($this->token)
        ->patchJson("/api/v1/me/profiles/{$this->mine->id}/sections/{$section->id}", [
            'name' => 'Call us',
            'type' => 'contacts',
            'phone' => '+963933111222',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Call us')
        ->assertJsonPath('data.type', 'contacts')
        ->assertJsonPath('data.phone', '+963933111222');
});

test('I cannot see or change the sections of another account', function () {
    $section = $this->other->sections()->create(['name' => 'His team', 'type' => 'team']);
    $base = "/api/v1/me/profiles/{$this->other->id}/sections";

    $this->withToken($this->token)->getJson($base)->assertNotFound();
    $this->withToken($this->token)->postJson($base, ['name' => 'X', 'type' => 'team'])->assertNotFound();
    $this->withToken($this->token)->deleteJson("$base/{$section->id}")->assertNotFound();

    // His section through MY profile address: not found too.
    $this->withToken($this->token)
        ->patchJson("/api/v1/me/profiles/{$this->mine->id}/sections/{$section->id}", ['name' => 'X', 'type' => 'team'])
        ->assertNotFound();

    expect(Section::find($section->id)->name)->toBe('His team');
});

test('deleting a section removes its members and tells each of them', function () {
    $section = $this->mine->sections()->create(['name' => 'Our team', 'type' => 'team']);
    sectionTestMember($section, $this->other);

    $this->withToken($this->token)
        ->deleteJson("/api/v1/me/profiles/{$this->mine->id}/sections/{$section->id}")
        ->assertNoContent();

    expect(Section::count())->toBe(0);
    expect(SectionMember::count())->toBe(0);

    // One notification, for the member (not for me).
    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->other->id);
    expect($notification->type->value)->toBe('section_deleted');
    expect($notification->data['section_name'])->toBe('Our team');
    expect($notification->data['actor_name'])->toBe('My shop');
});

test('the public page shows the sections and hides members from banned accounts', function () {
    $team = $this->mine->sections()->create(['name' => 'Our team', 'type' => 'team']);
    $banned = sectionTestProfile(User::factory()->create(), 'Banned man', active: true);
    sectionTestMember($team, $this->other);
    sectionTestMember($team, $banned);
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    // A visitor (no token) opens my page.
    $this->getJson("/api/v1/profiles/{$this->mine->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data.sections')
        ->assertJsonPath('data.sections.0.name', 'Our team')
        ->assertJsonCount(1, 'data.sections.0.members')
        ->assertJsonPath('data.sections.0.members.0.display_name', 'Sami');
});

test('a guest cannot manage sections', function () {
    $this->getJson("/api/v1/me/profiles/{$this->mine->id}/sections")->assertUnauthorized();
});
