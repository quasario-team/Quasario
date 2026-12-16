<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\PageBlock;
use Illuminate\Validation\Rule;

// POST /me/pages/{page}/blocks : add a block at the end of the page.
// text: body (+ layout normal|heading|quote). images: layout + animation (the pictures come after).
// video: a YouTube / Vimeo address OR a video file (mp4, webm, mov).
// audio: a sound file (mp3, wav, ogg, m4a, aac) + an optional name in body.
class StoreBlockRequest extends ApiFormRequest
{
    use BlockDesignRules;

    public function rules(): array
    {
        $type = $this->input('type');
        $layouts = PageBlock::layoutsFor((string) $type);

        return array_merge([
            'type' => ['required', Rule::in(PageBlock::TYPES)],
            'layout' => ['nullable', Rule::in($layouts)],
            'animation' => ['nullable', Rule::in(PageBlock::ANIMATIONS)],
            'body' => ['nullable', 'required_if:type,text', 'required_if:type,button', 'string', $type === 'audio' ? 'max:200' : 'max:10000'],
            'video_url' => [
                'nullable',
                Rule::requiredIf(fn() => $type === 'video' && ! $this->hasFile('video')),
                'url:https',
                'max:500',
                'regex:/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i',
            ],
            'video' => [
                'nullable',
                'file',
                'mimetypes:video/mp4,video/webm,video/quicktime',
                'max:' . PageBlock::VIDEO_MAX_KB,
            ],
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
            'audio' => [
                'nullable',
                'required_if:type,audio',
                'file',
                'mimetypes:' . PageBlock::AUDIO_TYPES,
                'max:' . PageBlock::AUDIO_MAX_KB,
            ],
        ], $this->designRules());
    }
}
