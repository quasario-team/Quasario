<?php

use App\Models\Event;
use App\Models\ProfilePage;
use App\Models\User;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('public');

    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = eventTestProfile($this->user, 'Ali Shop', verified: true);
    $this->url = '/api/v1/me/events';
});

test('the owner can choose the card picture of the event', function () {
    $response = eventTestCreate($this, ['card_image' => eventTestPng('card.png')])->assertCreated();

    $event = Event::first();
    expect($event->card_image)->not->toBeNull();
    Storage::disk('public')->assertExists($event->card_image);
    $response->assertJsonPath('data.card_image', '/storage/' . $event->card_image);

    // A new card picture replaces the old file.
    $old = $event->card_image;
    eventTestAs($this, $this->token)->post("{$this->url}/{$event->id}",
        eventTestForm(['card_image' => eventTestPng('card2.png')]),
        ['Accept' => 'application/json'])->assertOk();
    Storage::disk('public')->assertMissing($old);
    expect($event->fresh()->card_image)->not->toBe($old);
});

test('without a card picture the card has null', function () {
    eventTestCreate($this)->assertCreated()->assertJsonPath('data.card_image', null);
});

test('without a card picture the card shows the picture of the event page', function () {
    eventTestCreate($this)->assertCreated();
    ProfilePage::sole()->forceFill(['thumb_path' => 'pages/1/thumb.png'])->save();

    eventTestAs($this, $this->token)->getJson($this->url)
        ->assertJsonPath('data.0.image', '/storage/pages/1/thumb.png')
        ->assertJsonPath('data.0.card_image', null);
});
