<?php

namespace App\Http\Requests\Event;

use App\Http\Requests\ApiFormRequest;
use App\Models\Event;

// POST /me/events (new) and POST /me/events/{event} (edit): the SAME form, all the fields every time.
// The content (texts, pictures ...) is the page of the event, made with the page builder.
class SaveEventRequest extends ApiFormRequest
{
    public function rules(): array
    {
        // A new event cannot start in the past. An edit may keep an old start date,
        // but the event must not be finished already (end_date >= today).
        $isNew = $this->route('event') === null;

        return [
            'name' => ['required', 'string', 'max:' . Event::NAME_MAX],
            'description' => ['required', 'string', 'max:5000'],
            'start_date' => $isNew
                ? ['required', 'date_format:Y-m-d', 'after_or_equal:today']
                : ['required', 'date_format:Y-m-d'],
            // The end is on or after the start, and not in the past.
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date', 'after_or_equal:today'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            // The picture of the event card, chosen by the owner (optional).
            'card_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }

    // "  Summer sale  " -> "Summer sale"; only spaces = empty.
    protected function prepareForValidation(): void
    {
        foreach (['name', 'description'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }
    }
}
