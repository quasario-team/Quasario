<?php

namespace App\Http\Requests\Page;

use App\Models\PageBlock;
use Illuminate\Validation\Rule;

// The rules of the look of a section and of the free (canvas) block, shared by add and change.
trait BlockDesignRules
{
    protected function designRules(): array
    {
        $color = 'regex:/^#[0-9a-fA-F]{6}$/';

        return [
            'data.btn' => ['nullable', 'array'],
            'data.btn.bg' => ['nullable', 'string', $color],
            'data.btn.text' => ['nullable', 'string', $color],
            'data.btn.bg_hover' => ['nullable', 'string', $color],
            'data.btn.text_hover' => ['nullable', 'string', $color],
            'data.btn.grad' => ['nullable', 'boolean'],
            'data.btn.bg2' => ['nullable', 'string', $color],
            'data.btn.bg2_hover' => ['nullable', 'string', $color],
            'data.btn.angle' => ['nullable', 'integer', 'between:0,360'],
            'data.btn.hover' => ['nullable', 'boolean'],
            'look.colors' => ['nullable', 'array', 'min:2', 'max:4'],
            'look.colors.*' => ['string', $color],
            'look.angle' => ['nullable', 'integer', 'between:0,360'],
            'look.dim' => ['nullable', 'integer', 'between:0,80'],
            'look.anim' => ['nullable', Rule::in(PageBlock::CANVAS_ANIMS)],
            'data.ratio' => ['nullable', Rule::in(PageBlock::CANVAS_RATIOS)],
            'data.bg' => ['nullable', 'array'],
            'data.bg.kind' => ['nullable', Rule::in(['none', 'color', 'gradient', 'image'])],
            'data.bg.color' => ['nullable', 'string', $color],
            'data.bg.colors' => ['nullable', 'array', 'min:2', 'max:4'],
            'data.bg.colors.*' => ['string', $color],
            'data.bg.angle' => ['nullable', 'integer', 'between:0,360'],
            'data.bg.item_id' => ['nullable', 'integer'],
            'data.layers' => ['nullable', 'array', 'max:' . PageBlock::MAX_LAYERS],
            'data.layers.*.id' => ['required', 'string', 'max:40'],
            'data.layers.*.kind' => ['required', Rule::in(['image', 'text', 'shape'])],
            'data.layers.*.item_id' => ['nullable', 'integer'],
            'data.layers.*.x' => ['required', 'numeric', 'between:-100,200'],
            'data.layers.*.y' => ['required', 'numeric', 'between:-100,200'],
            'data.layers.*.w' => ['required', 'numeric', 'between:1,300'],
            'data.layers.*.h' => ['required', 'numeric', 'between:1,300'],
            'data.layers.*.r' => ['nullable', 'numeric', 'between:-180,180'],
            'data.layers.*.opacity' => ['nullable', 'numeric', 'between:0,1'],
            'data.layers.*.text' => ['nullable', 'string', 'max:2000'],
            'data.layers.*.font' => ['nullable', Rule::in(PageBlock::STYLE_FONTS)],
            'data.layers.*.size' => ['nullable', 'numeric', 'between:0.5,30'],
            'data.layers.*.color' => ['nullable', 'string', $color],
            'data.layers.*.fill' => ['nullable', 'string', $color],
            'data.layers.*.weight' => ['nullable', Rule::in([400, 700, 900])],
            'data.layers.*.align' => ['nullable', Rule::in(PageBlock::STYLE_ALIGNS)],
            'data.layers.*.radius' => ['nullable', 'numeric', 'between:0,50'],
            'data.layers.*.shadow' => ['nullable', 'boolean'],
            'data.layers.*.fit' => ['nullable', Rule::in(['cover', 'contain'])],
            'data.layers.*.hover' => ['nullable', Rule::in(['none', 'lift', 'grow', 'glow', 'tilt', 'brighten', 'colour', 'sharpen', 'tint', 'underline'])],
            'data.layers.*.hover_color' => ['nullable', 'string', $color],
            'data.layers.*.anim' => ['nullable', Rule::in(PageBlock::CANVAS_ANIMS)],
        ];
    }
}
