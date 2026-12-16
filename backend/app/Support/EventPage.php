<?php

namespace App\Support;

use App\Models\Event;
use App\Models\PageBlock;
use App\Models\ProfilePage;

// The content of an event = ONE page made with the page builder (no posts any more).
class EventPage
{
    // The page of the event (made now if it has none yet). Its title follows the event name.
    public static function ensure(Event $event): ProfilePage
    {
        $page = $event->page()->first();
        if ($page) {
            return $page;
        }

        $page = new ProfilePage(['title' => mb_substr($event->name, 0, 100)]);
        $page->profile_id = $event->profile_id;
        $page->event_id = $event->id;
        $page->save();
        $event->setRelation('page', $page);

        return $page;
    }

    // Adds a text section (optional) and a pictures section at the end of the page (seeders use it).
    // $paths = files on the public disk.
    public static function addPictures(ProfilePage $page, array $paths, ?string $text = null): void
    {
        $position = (int) $page->blocks()->max('position');

        if ($text !== null && $text !== '') {
            $page->blocks()->create(['type' => 'text', 'layout' => 'normal', 'body' => $text, 'position' => ++$position]);
        }
        if ($paths === []) {
            return;
        }

        /** @var PageBlock $block */
        $block = $page->blocks()->create([
            'type' => 'images',
            'layout' => count($paths) > 1 ? 'gallery' : 'single',
            'position' => ++$position,
        ]);
        foreach (array_values($paths) as $index => $path) {
            $block->items()->create(['image_path' => $path, 'position' => $index + 1]);
        }
    }

    // The picture folders of an event on the public disk: its own and the folder of its page.
    public static function folders(Event $event): array
    {
        $folders = ["events/{$event->id}"];
        $pageId = $event->page()->value('id');
        if ($pageId) {
            $folders[] = "pages/{$pageId}";
        }

        return $folders;
    }
}
