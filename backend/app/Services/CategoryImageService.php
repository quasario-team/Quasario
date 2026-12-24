<?php

namespace App\Services;

use App\Models\JobCategory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

// Phase 17: the default card picture of a job field.
// A profile with no picture of its own shows the picture of its field.
// Made pictures are SVG files (no GD needed): a colour and an icon chosen by words in the name.
class CategoryImageService
{
    // [words in the name, icon, colour]. The first match wins (food before health: مطبخ has طب in it).
    // Phase 18: one style for every field of JobCategorySeeder; a new field the admin adds gets 🧰.
    private const STYLES = [
        // Phase 27: the places and institutions (before the old styles: مطارات ومحطات نقل is not "نقل").
        // Phase 29: more fields.
        [['مكتبية', 'طباعة', 'printing'], '🖨️', '#455A64'],
        [['باعة', 'متجول', 'vendor', 'cart'], '🛺', '#E65100'],
        [['ورش', 'مهن فنية', 'workshop', 'trade'], '🛠️', '#5D4037'],
        [['طاقة', 'مياه', 'energy', 'water'], '⚡', '#F9A825'],
        [['عزاء', 'جنائز', 'funeral'], '🕯️', '#424242'],
        [['أمن', 'امن', 'سلامة', 'safety', 'security'], '🛡️', '#1A237E'],
        [['شخصية', 'personal'], '🧺', '#00897B'],
        [['مشافي', 'مستشف', 'hospital'], '🏥', '#C62828'],
        [['مطار', 'airport'], '✈️', '#0277BD'],
        [['مدارس', 'جامعات', 'معاهد', 'school', 'universit'], '🎓', '#283593'],
        [['محال', 'متجر', 'shop', 'store'], '🛍️', '#EF6C00'],
        [['أسواق', 'اسواق', 'تسوق', 'market', 'mall'], '🛒', '#6A1B9A'],
        [['مطاعم', 'مقاهي', 'restaurant', 'cafe'], '🍽️', '#BF360C'],
        [['متنقل', 'mobile'], '🚐', '#00838F'],
        [['عمل حر', 'فريلانس', 'freelanc', 'remote'], '💼', '#4527A0'],
        [['صناعة', 'معامل', 'مصانع', 'factor', 'industr'], '🏭', '#4E342E'],
        [['حكوم', 'government'], '🏛️', '#263238'],
        [['بنوك', 'صرافة', 'تأمين', 'bank', 'insur'], '🏦', '#1B5E20'],
        [['شركات', 'مكاتب', 'compan', 'office'], '🏢', '#37474F'],
        [['منظمات', 'جمعيات', 'ngo', 'charit'], '🤝', '#00695C'],
        [['عبادة', 'worship'], '🕊️', '#5D4037'],
        [['فنادق', 'إقامة', 'اقامة', 'hotel'], '🏨', '#AD1457'],
        [['ترفيه', 'ثقاف', 'entertain', 'cultur'], '🎭', '#7B1FA2'],
        [['برمج', 'تصميم', 'مواقع', 'تطبيق', 'program', 'design', 'web'], '💻', '#3D5AFE'],
        [['تعليم', 'مدرّس', 'مدرس', 'teach', 'educat'], '📚', '#00897B'],
        [['صيانة', 'كهرب', 'سباك', 'نجار', 'repair', 'mainten'], '🔧', '#F57C00'],
        [['بناء', 'إكساء', 'اكساء', 'build', 'construct'], '🏗️', '#795548'],
        [['تنظيف', 'clean'], '🧹', '#26A69A'],
        [['سيارات', 'سيارة', 'car', 'auto'], '🚗', '#455A64'],
        [['أجهزة', 'اجهزة', 'إلكترون', 'الكترون', 'electronic', 'device'], '📱', '#5E35B1'],
        [['لغات', 'ترجمة', 'language', 'translat'], '🌐', '#1E88E5'],
        [['تجميل', 'حلاق', 'beauty', 'hair'], '💇', '#D81B60'],
        [['رياضة', 'لياقة', 'sport', 'fitness'], '💪', '#43A047'],
        [['طعام', 'حلو', 'مطبخ', 'food', 'cook'], '🍰', '#8D6E63'],
        [['صحة', 'طب', 'health', 'medic'], '🩺', '#E53935'],
        [['مناسبات', 'أفراح', 'افراح', 'event', 'party'], '🎉', '#EC407A'],
        [['تصوير', 'فنون', 'photo', 'art'], '📷', '#6D4C41'],
        [['تسويق', 'إعلام', 'اعلام', 'marketing', 'media'], '📣', '#FB8C00'],
        [['قانون', 'محاسب', 'law', 'account'], '⚖️', '#37474F'],
        [['نقل', 'شحن', 'transport', 'moving'], '🚚', '#546E7A'],
        [['سفر', 'سياحة', 'travel', 'touris'], '✈️', '#039BE5'],
        [['زراعة', 'حدائق', 'garden', 'farm'], '🌱', '#2E7D32'],
        [['حيوان', 'pet', 'animal'], '🐾', '#8E24AA'],
        [['خياطة', 'أزياء', 'ازياء', 'sewing', 'fashion'], '🧵', '#AD1457'],
        [['حرف يدوي', 'craft', 'handmade'], '🏺', '#A1887F'],
        [['رعاية', 'أطفال', 'اطفال', 'مسنين', 'care', 'child'], '👶', '#F06292'],
        [['عقار', 'real estate', 'property'], '🏠', '#00796B'],
        // The later fields that matched nothing above (last, so the fields above keep their icons).
        [['توريد', 'جملة', 'wholesale'], '📦', '#6D4C41'],
        [['صحي'], '🩺', '#E53935'],
        [['يدوية'], '🏺', '#A1887F'],
        [['عمالة', 'labor'], '👷', '#F57C00'],
        [['إنساني', 'انساني', 'تنموي', 'humanitarian'], '🤝', '#00695C'],
        [['تجزئة', 'retail'], '🛍️', '#EF6C00'],
        [['أخرى', 'اخرى', 'other'], '✨', '#5C6BC0'],
    ];

    private const OTHER = ['🧰', '#5C6BC0'];

    // Make (or make again) the picture of one field, unless the admin uploaded one.
    public function generate(JobCategory $category): void
    {
        if ($this->isUploaded($category)) {
            return;
        }

        $path = $this->generatedPath($category);
        Storage::disk('public')->put($path, $this->svg($category->name));
        $category->forceFill(['default_image' => $path])->save();
    }

    // Every field that has no picture yet (used by the seeder).
    public function generateMissing(): int
    {
        $categories = JobCategory::whereNull('default_image')->get();
        $categories->each(fn(JobCategory $category) => $this->generate($category));

        return $categories->count();
    }

    // The admin uploads a picture: it replaces the made one.
    public function upload(JobCategory $category, UploadedFile $file): void
    {
        $old = $category->default_image;
        $category->forceFill(['default_image' => $file->store('categories/uploads', 'public')])->save();

        Storage::disk('public')->delete(array_filter([$old]));
    }

    // The admin removes the uploaded picture: the made one comes back.
    public function reset(JobCategory $category): void
    {
        $old = $category->default_image;
        $category->forceFill(['default_image' => null])->save();
        if ($old !== $this->generatedPath($category)) {
            Storage::disk('public')->delete(array_filter([$old]));
        }

        $this->generate($category);
    }

    public function delete(JobCategory $category): void
    {
        Storage::disk('public')->delete(array_filter([$category->default_image, $this->generatedPath($category)]));
    }

    public function isUploaded(JobCategory $category): bool
    {
        return $category->default_image !== null && $category->default_image !== $this->generatedPath($category);
    }

    private function generatedPath(JobCategory $category): string
    {
        return "categories/{$category->id}.svg";
    }

    private function style(string $name): array
    {
        $name = mb_strtolower($name);
        foreach (self::STYLES as [$words, $icon, $color]) {
            foreach ($words as $word) {
                if (str_contains($name, $word)) {
                    return [$icon, $color];
                }
            }
        }

        return self::OTHER;
    }

    // A square picture: a colour that goes to the dark blue of the brand, and the icon in the middle.
    private function svg(string $name): string
    {
        [$icon, $color] = $this->style($name);

        $gradient = $this->tag(
            'linearGradient',
            ['id' => 'g', 'x1' => 0, 'y1' => 0, 'x2' => 1, 'y2' => 1],
            $this->tag('stop', ['offset' => 0, 'stop-color' => $color])
                . $this->tag('stop', ['offset' => 1, 'stop-color' => '#1D2F6F'])
        );

        return $this->tag('svg', [
            'xmlns' => 'http://www.w3.org/2000/svg',
            'width' => 256,
            'height' => 256,
            'viewBox' => '0 0 256 256',
        ], $this->tag('defs', [], $gradient)
            . $this->tag('rect', ['width' => 256, 'height' => 256, 'fill' => 'url(#g)'])
            . $this->tag('text', [
                'x' => 128,
                'y' => 128,
                'font-size' => 120,
                'text-anchor' => 'middle',
                'dominant-baseline' => 'central',
                'font-family' => 'Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif',
            ], $icon));
    }

    // One XML tag (chr(60) is the "less than" sign).
    private function tag(string $name, array $attributes, ?string $content = null): string
    {
        $text = '';
        foreach ($attributes as $key => $value) {
            $text .= ' ' . $key . '="' . htmlspecialchars((string) $value, ENT_XML1) . '"';
        }
        $open = chr(60) . $name . $text;

        return $content === null
            ? $open . '/>'
            : $open . '>' . $content . chr(60) . '/' . $name . '>';
    }
}
