<?php

namespace App\Http\Requests\Event;

use App\Http\Requests\ApiFormRequest;
use App\Models\Event;

// POST /me/events (new) and POST /me/events/{event} (edit): the SAME form, all the fields every time.
// New event: the first post (picture) is required. Edit: a new post is optional.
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
            // The picture of the post: required for a new event, optional for an edit.
            // A text without a picture makes no sense: then the picture is required too (required_with).
            'post_image' => [
                $isNew ? 'required' : 'nullable',
                'required_with:post_text',
                'image',
                'mimes:jpg,jpeg,png',
                'max:5120',
            ],
            'post_text' => ['nullable', 'string', 'max:' . Event::TEXT_MAX],
        ];
    }

    // "  Summer sale  " -> "Summer sale"; only spaces = empty.
    protected function prepareForValidation(): void
    {
        foreach (['name', 'description', 'post_text'] as $field) {
            if (is_string($this->input($field))) {
                $value = trim($this->input($field));
                $this->merge([$field => $value === '' ? null : $value]);
            }
        }
    }
}
