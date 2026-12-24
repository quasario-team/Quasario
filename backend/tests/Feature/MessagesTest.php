<?php

use App\Models\City;
use App\Models\Conversation;
use App\Models\JobTitle;
use App\Models\Message;
use App\Models\Notification;
use App\Models\Profile;
use App\Models\User;
use App\Services\AccountService;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    // A fake private disk: the files go to a temporary folder, not to storage/app/private.
    Storage::fake('local');

    $this->me = User::factory()->create();
    $this->myProfile = messagesTestProfile($this->me, 'Sara', active: true);
    $this->token = $this->me->createToken('this-device')->plainTextToken;

    $this->other = User::factory()->create();
    $this->otherProfile = messagesTestProfile($this->other, 'Ali Shop', active: true);
    $this->otherToken = $this->other->createToken('that-device')->plainTextToken;

    $this->chat = Conversation::create([
        'profile_one_id' => min($this->myProfile->id, $this->otherProfile->id),
        'profile_two_id' => max($this->myProfile->id, $this->otherProfile->id),
    ]);
    $this->url = "/api/v1/me/conversations/{$this->chat->id}/messages";
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function messagesTestProfile(User $user, string $name, bool $active = false): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function messagesTestAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('sends a text and tells the other profile once until it reads', function () {
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => 'Hello Ali'])
        ->assertCreated()
        ->assertJsonPath('data.body', 'Hello Ali')
        ->assertJsonPath('data.from_me', true)
        ->assertJsonPath('data.attachment', null);
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => 'Are you there?'])
        ->assertCreated();

    expect($this->chat->fresh()->last_message_at)->not->toBeNull();

    // Two messages, ONE notification for Ali's profile.
    $sent = Notification::where('profile_id', $this->otherProfile->id)->get();
    expect($sent)->toHaveCount(1)
        ->and($sent[0]->type->value)->toBe('new_message')
        ->and($sent[0]->data)->toEqual([
            'actor_name' => 'Sara',
            'actor_profile_id' => $this->myProfile->id,
            'conversation_id' => $this->chat->id,
        ]);

    // Ali opens the chat (reads), then I write again: a new notification.
    messagesTestAs($this, $this->otherToken)->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.body', 'Hello Ali')
        ->assertJsonPath('data.0.from_me', false);
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => 'Thanks'])->assertCreated();

    expect(Notification::where('profile_id', $this->otherProfile->id)->count())->toBe(2);
});

it('sends a picture or a PDF that only the two profiles can download', function () {
    $picture = messagesTestAs($this, $this->token)->post($this->url, [
        'attachment' => UploadedFile::fake()->create('room.png', 50, 'image/png'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.body', null)
        ->assertJsonPath('data.attachment.type', 'image')
        ->json('data');

    messagesTestAs($this, $this->token)->post($this->url, [
        'body' => 'The price list',
        'attachment' => UploadedFile::fake()->create('prices.pdf', 300, 'application/pdf'),
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.attachment.type', 'pdf');

    $message = Message::find($picture['id']);
    Storage::disk('local')->assertExists($message->attachment_path);
    expect($message->attachment_path)->toStartWith("chat/{$this->chat->id}/");

    // Both profiles can download it; a stranger cannot.
    messagesTestAs($this, $this->token)->get('/api/v1' . $picture['attachment']['url'])->assertOk();
    messagesTestAs($this, $this->otherToken)->get('/api/v1' . $picture['attachment']['url'])->assertOk();
    $stranger = User::factory()->create();
    messagesTestProfile($stranger, 'Stranger', active: true);
    messagesTestAs($this, $stranger->createToken('x')->plainTextToken)
        ->getJson('/api/v1' . $picture['attachment']['url'])->assertNotFound();
});

it('refuses an empty message, a wrong file and a long text', function () {
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => '   '])
        ->assertStatus(422)->assertJsonPath('errors.body.0', 'requiredField');

    messagesTestAs($this, $this->token)->post($this->url, [
        'attachment' => UploadedFile::fake()->create('setup.exe', 10, 'application/octet-stream'),
    ], ['Accept' => 'application/json'])
        ->assertStatus(422)->assertJsonPath('errors.attachment.0', 'invalidField');

    messagesTestAs($this, $this->token)->post($this->url, [
        'attachment' => UploadedFile::fake()->create('shell.php', 10, 'text/plain'),
    ], ['Accept' => 'application/json'])
        ->assertStatus(422)->assertJsonPath('errors.attachment.0', 'invalidField');

    messagesTestAs($this, $this->token)->post($this->url, [
        'attachment' => UploadedFile::fake()->create('big.pdf', 20481, 'application/pdf'),
    ], ['Accept' => 'application/json'])
        ->assertStatus(422)->assertJsonPath('errors.attachment.0', 'invalidField');

    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => str_repeat('a', 2001)])
        ->assertStatus(422)->assertJsonPath('errors.body.0', 'invalidField');

    expect(Message::count())->toBe(0);
});

it('marks the messages of the other profile as read when I open the chat', function () {
    messagesTestAs($this, $this->otherToken)->postJson($this->url, ['body' => 'Hi Sara'])->assertCreated();
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => 'Hi Ali'])->assertCreated();

    messagesTestAs($this, $this->token)->getJson('/api/v1/me/conversations')
        ->assertJsonPath('data.0.unread_count', 1);

    // I open the chat: Ali's message is read now, mine is still waiting for Ali.
    messagesTestAs($this, $this->token)->getJson($this->url)->assertOk();
    expect(Message::where('body', 'Hi Sara')->first()->read_at)->not->toBeNull()
        ->and(Message::where('body', 'Hi Ali')->first()->read_at)->toBeNull();

    messagesTestAs($this, $this->token)->getJson('/api/v1/me/conversations')
        ->assertJsonPath('data.0.unread_count', 0);
});

it('gives the newest 30, the older ones, and the new ones after an id', function () {
    for ($i = 1; $i <= 35; $i++) {
        $message = new Message(['body' => "Message {$i}"]);
        $message->conversation_id = $this->chat->id;
        $message->sender_profile_id = $this->otherProfile->id;
        $message->save();
    }
    $ids = Message::orderBy('id')->pluck('id');

    // The newest 30: messages 6..35, oldest first, and there are older ones.
    $page = messagesTestAs($this, $this->token)->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(30, 'data')
        ->assertJsonPath('data.0.body', 'Message 6')
        ->assertJsonPath('data.29.body', 'Message 35')
        ->assertJsonPath('has_older', true);

    // "Older messages": 1..5, and nothing older.
    messagesTestAs($this, $this->token)->getJson($this->url . '?before=' . $page->json('data.0.id'))
        ->assertOk()
        ->assertJsonCount(5, 'data')
        ->assertJsonPath('data.0.body', 'Message 1')
        ->assertJsonPath('has_older', false);

    // The check every 5 seconds: only what came after message 33.
    messagesTestAs($this, $this->token)->getJson($this->url . '?after=' . $ids[32])
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.body', 'Message 34');
});

it('does not let me use a conversation that is not mine or a banned account', function () {
    $stranger = User::factory()->create();
    messagesTestProfile($stranger, 'Stranger', active: true);
    $strangerToken = $stranger->createToken('x')->plainTextToken;

    messagesTestAs($this, $strangerToken)->getJson($this->url)->assertNotFound();
    messagesTestAs($this, $strangerToken)->postJson($this->url, ['body' => 'Hi'])->assertNotFound();

    $this->other->forceFill(['status' => User::STATUS_BANNED])->save();
    messagesTestAs($this, $this->token)->postJson($this->url, ['body' => 'Hi'])->assertNotFound();

    expect(Message::count())->toBe(0);
});

it('deletes the chat files with the account', function () {
    messagesTestAs($this, $this->token)->post($this->url, [
        'attachment' => UploadedFile::fake()->create('room.png', 50, 'image/png'),
    ], ['Accept' => 'application/json'])->assertCreated();
    $path = Message::first()->attachment_path;

    // Ali deletes his account: the conversation, its messages and its files go away.
    app(AccountService::class)->delete($this->other);

    expect(Conversation::count())->toBe(0)->and(Message::count())->toBe(0);
    Storage::disk('local')->assertMissing($path);
});

it('sends Office, text and zip files and keeps their extension', function () {
    $files = [
        ['offer.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        ['prices.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        ['notes.txt', 'text/plain'],
        ['photos.zip', 'application/zip'],
    ];

    foreach ($files as [$name, $mime]) {
        $extension = pathinfo($name, PATHINFO_EXTENSION);
        $sent = messagesTestAs($this, $this->token)->post($this->url, [
            'attachment' => UploadedFile::fake()->create($name, 40, $mime),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.attachment.type', 'file')
            ->json('data');

        expect($sent['attachment']['name'])->toBe("message-{$sent['id']}.{$extension}");
        $message = Message::find($sent['id']);
        expect($message->attachment_path)->toEndWith(".{$extension}");

        // The other profile downloads it with its own name.
        messagesTestAs($this, $this->otherToken)->get('/api/v1' . $sent['attachment']['url'])
            ->assertOk()
            ->assertDownload("message-{$sent['id']}.{$extension}");
    }
});

