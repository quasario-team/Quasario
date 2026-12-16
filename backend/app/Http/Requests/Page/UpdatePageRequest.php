<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\PageBlock;
use App\Models\ProfilePage;
use Illuminate\Validation\Rule;

// PATCH /me/pages/{page} : rename the page, or turn its file box on / off.
class UpdatePageRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:100'],
            'has_file_box' => ['sometimes', 'boolean'],
            // A picture / moving file comes through POST /background; here only the plain ones.
            'bg_kind' => ['sometimes', Rule::in(['none', 'color', 'gradient'])],
            'bg_style' => ['sometimes', 'nullable', 'array'],
            'bg_style.color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'bg_style.colors' => ['nullable', 'array', 'min:2', 'max:4'],
            'bg_style.colors.*' => ['string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'bg_style.angle' => ['nullable', 'integer', 'between:0,360'],
            'bg_style.dim' => ['nullable', 'integer', 'between:0,80'],
            // The design of the page: colours, fonts, width, spacing, corners, header and cards.
            'theme' => ['sometimes', 'nullable', 'array'],
            'theme.preset' => ['nullable', 'string', 'max:30'],
            'theme.accent' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'theme.text' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'theme.muted' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'theme.surface' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'theme.page_bg' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'theme.heading_font' => ['nullable', Rule::in(PageBlock::STYLE_FONTS)],
            'theme.body_font' => ['nullable', Rule::in(PageBlock::STYLE_FONTS)],
            'theme.width' => ['nullable', Rule::in(ProfilePage::THEME_WIDTHS)],
            'theme.gap' => ['nullable', Rule::in(ProfilePage::THEME_GAPS)],
            'theme.header' => ['nullable', Rule::in(ProfilePage::THEME_HEADERS)],
            'theme.cards' => ['nullable', Rule::in(ProfilePage::THEME_CARDS)],
            'theme.radius' => ['nullable', 'integer', 'between:0,32'],
            'theme.base_size' => ['nullable', 'integer', 'between:14,20'],
            // Words placed freely on the cover (positions in % of the cover, size in % of its width).
            'cover_layers' => ['sometimes', 'nullable', 'array', 'max:20'],
            'cover_layers.*.id' => ['required', 'string', 'max:40'],
            'cover_layers.*.text' => ['nullable', 'string', 'max:300'],
            'cover_layers.*.x' => ['required', 'numeric', 'between:-50,150'],
            'cover_layers.*.y' => ['required', 'numeric', 'between:-50,150'],
            'cover_layers.*.w' => ['required', 'numeric', 'between:3,200'],
            'cover_layers.*.h' => ['required', 'numeric', 'between:3,200'],
            'cover_layers.*.r' => ['nullable', 'numeric', 'between:-180,180'],
            'cover_layers.*.size' => ['nullable', 'numeric', 'between:0.8,20'],
            'cover_layers.*.color' => ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'cover_layers.*.weight' => ['nullable', Rule::in([400, 700, 900])],
            'cover_layers.*.align' => ['nullable', Rule::in(['start', 'center', 'end'])],
            'cover_layers.*.font' => ['nullable', Rule::in(PageBlock::STYLE_FONTS)],
            'cover_layers.*.shadow' => ['nullable', 'boolean'],
            'cover_layers.*.opacity' => ['nullable', 'numeric', 'between:0.1,1'],
        ];
    }
}
