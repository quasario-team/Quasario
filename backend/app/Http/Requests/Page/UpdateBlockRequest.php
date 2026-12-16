<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\PageBlock;
use Illuminate\Validation\Rule;

// PATCH /me/pages/{page}/blocks/{block} : change the text, the look or the video address.
// The type of a block never changes (delete it and add a new one instead).
class UpdateBlockRequest extends ApiFormRequest
{
    use BlockDesignRules;

    public function rules(): array
    {
        return array_merge([
            'layout' => ['sometimes', 'nullable', Rule::in(PageBlock::allLayouts())],
            'animation' => ['sometimes', Rule::in(PageBlock::ANIMATIONS)],
            'body' => ['sometimes', 'required', 'string', 'max:10000'],
            'style' => ['sometimes', 'nullable', 'array'],
            'style.preset' => ['nullable', 'string', 'max:30'],
            'style.gradient' => ['nullable', 'boolean'],
            'style.colors' => ['nullable', 'array', 'min:2', 'max:5'],
            'style.colors.*' => ['string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'style.variant' => ['nullable', Rule::in(PageBlock::STYLE_VARIANTS)],
            'style.speed' => ['nullable', 'numeric', 'between:2,20'],
            'style.angle' => ['nullable', 'integer', 'between:0,360'],
            'style.glow' => ['nullable', 'numeric', 'between:0,1'],
            'style.color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'style.font' => ['nullable', Rule::in(PageBlock::STYLE_FONTS)],
            'style.size' => ['nullable', 'integer', 'between:12,72'],
            'style.bold' => ['nullable', 'boolean'],
            'style.italic' => ['nullable', 'boolean'],
            'style.underline' => ['nullable', 'boolean'],
            'style.align' => ['nullable', Rule::in(PageBlock::STYLE_ALIGNS)],
            'style.columns' => ['nullable', 'integer', 'between:2,6'],
            'style.rows' => ['nullable', 'integer', 'between:1,12'],
            'style.row_height' => ['nullable', 'integer', 'between:60,320'],
            'style.gap' => ['nullable', 'integer', 'between:0,32'],
            'style.radius' => ['nullable', 'integer', 'between:0,40'],
            'style.reveal' => ['nullable', Rule::in(PageBlock::STYLE_REVEALS)],
            'style.reveal_mode' => ['nullable', Rule::in(['scrub', 'enter'])],
            'style.reveal_effect' => ['nullable', Rule::in(['fade', 'rise', 'scale', 'flip'])],
            // The look of the section: width, background, inner space, alignment, hidden.
            'look' => ['sometimes', 'nullable', 'array'],
            'look.width' => ['nullable', Rule::in(PageBlock::LOOK_WIDTHS)],
            'look.bg' => ['nullable', Rule::in(PageBlock::LOOK_BACKGROUNDS)],
            'look.color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'look.pad' => ['nullable', Rule::in(PageBlock::LOOK_PADDINGS)],
            'look.align' => ['nullable', Rule::in(PageBlock::STYLE_ALIGNS)],
            'look.hidden' => ['nullable', 'boolean'],
            'look.mobile_hidden' => ['nullable', 'boolean'],
            'look.join' => ['nullable', 'boolean'],
            'look.nav' => ['nullable', 'string', 'max:40'],
            'data' => ['sometimes', 'nullable', 'array'],
            'data.url' => ['nullable', 'string', 'max:500', 'regex:/^(https?:\/\/|mailto:|tel:|\/)/i'],
            'data.heading' => ['nullable', 'string', 'max:100'],
            'data.rows' => ['nullable', 'array', 'max:' . PageBlock::MAX_PRICE_ROWS],
            'data.rows.*.label' => ['required', 'string', 'max:100'],
            'data.rows.*.note' => ['nullable', 'string', 'max:300'],
            'data.rows.*.price' => ['nullable', 'string', 'max:50'],
            'data.rows.*.featured' => ['nullable', 'boolean'],
            'video_url' => [
                'sometimes',
                'required',
                'url:https',
                'max:500',
                'regex:/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i',
            ],
        ], $this->designRules());
    }
}
