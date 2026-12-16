<?php

namespace Database\Seeders;

use App\Enums\EndorsementStatus;
use App\Enums\EventStatus;
use App\Enums\SectionType;
use App\Models\Area;
use App\Models\City;
use App\Models\Conversation;
use App\Models\Endorsement;
use App\Models\EndorsementRequest;
use App\Models\Event;
use App\Support\EventPage;
use App\Models\JobTitle;
use App\Models\Message;
use App\Models\PageBlock;
use App\Models\Profile;
use App\Models\ProfilePage;
use App\Models\Role;
use App\Models\User;
use App\Services\ProfileService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

// 5 complete showcase profiles with real photos: php artisan db:seed --class=ShowcaseSeeder
// Running it again deletes the 5 showcase accounts (and their files) and makes them again.
// Needs CitySeeder, AreaSeeder, JobCategorySeeder and JobTitleSeeder first.
// Photos: database/seeders/showcase/images/{profile}/{slot}.jpg (credits in showcase/ATTRIBUTION.md).
// A missing photo becomes a simple SVG picture, so the seeder always works.
class ShowcaseSeeder extends Seeder
{
    public const PASSWORD = 'demo12345';

    // key => [username, display name, job title, city, area, latitude, longitude, verified, colour]
    public const PEOPLE = [
        'chef' => ['show_chef', 'مطبخ ياسمين الشام', 'شيف مطعم', 'دمشق', 'دمشق القديمة', 33.5112, 36.3089, true, '#B5532C'],
        'dentist' => ['show_dentist', 'عيادة د. ريم الحلبي لطب الأسنان', 'طبيب أسنان', 'حلب', 'العزيزية', 36.2123, 37.1498, true, '#1F8A9E'],
        'solar' => ['show_solar', 'سامي للطاقة الشمسية والكهرباء', 'فنّي طاقة شمسية', 'حمص', 'الإنشاءات', 34.7262, 36.7041, false, '#D9A21B'],
        'lawyer' => ['show_lawyer', 'مكتب المحامية ليلى عيسى', 'محامٍ', 'اللاذقية', 'الزراعة', 35.5268, 35.8047, true, '#5B3A29'],
        'dev' => ['show_dev', 'استوديو كود بلوم للبرمجة', 'مطوّر مواقع', 'دمشق', 'المزة', 33.5021, 36.2489, false, '#3C3F9E'],
    ];

    // key => [bio, study, experience, directions, phone, email, website handle]
    private const ABOUT = [
        'chef' => [
            'مطعم عائلي في قلب دمشق القديمة يقدّم المطبخ الشامي الأصيل: مشاوي على الفحم، كبة بأنواعها، فتّات ومقبلات طازجة كل يوم. نستقبل الحجوزات للمناسبات ونوصل الطلبات داخل دمشق.',
            'دبلوم فنون الطهي من المعهد الفندقي بدمشق، ودورة في سلامة الغذاء والتعقيم.',
            'أكثر من 15 سنة في المطابخ الشامية، وشيف رئيسي في مطعمين قبل افتتاح مطبخنا عام 2019.',
            'باب توما، الشارع المستقيم، بجانب قوس باب شرقي، الباب الخشبي الأخضر.',
            '+963944112233', 'hello@yasmine-kitchen.sy', 'yasminekitchen',
        ],
        'dentist' => [
            'عيادة أسنان متكاملة للكبار والأطفال: تنظيف وتلميع، حشوات تجميلية، معالجة عصب، تقويم وتبييض. نستخدم أدوات معقّمة بالكامل وأشعة رقمية منخفضة الجرعة.',
            'إجازة في طب الأسنان من جامعة حلب، وماجستير في مداواة الأسنان التجميلية.',
            '12 سنة خبرة، وأكثر من 4000 مريض. عضو في نقابة أطباء الأسنان.',
            'العزيزية، شارع إسكندرون، بناء الصيدلية المركزية، الطابق الثاني.',
            '+963933445566', 'clinic@dr-reem.sy', 'drreemsmile',
        ],
        'solar' => [
            'تركيب أنظمة الطاقة الشمسية للبيوت والمحلات، بطاريات وإنفرترات، وتمديدات كهربائية كاملة. كشف مجاني على الموقع وضمان سنتين على التركيب.',
            'معهد كهرباء صناعية، وشهادة تدريب في تصميم أنظمة الطاقة الشمسية.',
            '9 سنوات عمل، وأكثر من 350 منظومة طاقة شمسية في حمص وريفها.',
            'الإنشاءات، شارع البرازيل، محل رقم 14 مقابل الحديقة.',
            '+963955778899', 'sami.solar@quasario.test', 'samisolar',
        ],
        'lawyer' => [
            'مكتب محاماة في اللاذقية: قضايا الأحوال الشخصية، العقود والعقارات، الشركات التجارية، وتحصيل الديون. استشارة أولى مجانية لمدة 20 دقيقة.',
            'إجازة في الحقوق من جامعة تشرين، ودبلوم دراسات عليا في القانون الخاص.',
            'محامية أستاذة منذ 2014، أكثر من 600 قضية ومعاملة.',
            'الزراعة، شارع الجمهورية، بناء البنك التجاري، الطابق الثالث.',
            '+963966223344', 'office@laila-law.sy', 'lailaissalaw',
        ],
        'dev' => [
            'نبني مواقع ومتاجر إلكترونية سريعة للمحلات والشركات الصغيرة باستخدام Laravel و React، مع لوحة تحكم بالعربية ودعم للموبايل. صيانة واستضافة بعد التسليم.',
            'هندسة معلوماتية من جامعة دمشق، وشهادات في تطوير الويب وأمن التطبيقات.',
            '7 سنوات، وأكثر من 60 موقعاً ومتجراً في سوريا والخليج.',
            'المزة، أوتوستراد المزة، جانب جامع الأكرم، الطابق الأول.',
            '+963988556677', 'team@codebloom.sy', 'codebloomstudio',
        ],
    ];

    // key => descriptions of gallery-1 .. gallery-4
    private const GALLERY = [
        'chef' => ['صالة المطعم في المساء', 'جلسة الفناء الدمشقي', 'تحضير الكبة المشوية', 'الشيف أثناء العمل'],
        'dentist' => ['غرفة المعالجة الرئيسية', 'جهاز الأشعة الرقمية', 'قسم الأطفال', 'غرفة التعقيم'],
        'solar' => ['منظومة 5 كيلو واط على سطح بيت', 'تركيب ألواح في الوعر', 'لوحة توزيع بعد الترتيب', 'فحص الإنفرتر'],
        'lawyer' => ['مكتبة المكتب القانونية', 'غرفة الاستشارات', 'قصر العدل في اللاذقية', 'أرشيف القضايا'],
        'dev' => ['مساحة العمل', 'مراجعة الكود مع الفريق', 'اختبار الموقع على الموبايل', 'تصميم الواجهات'],
    ];

    // The pages of each profile. A block is one of:
    // ['text', layout, body, style] | ['images', layout, animation, [[slot, title, text, price], ...]]
    // ['prices', layout, heading, [[label, note, price, featured], ...]] | ['video', slot] | ['audio', slot, name]
    private const PAGES = [
        'chef' => [
            [
                'title' => 'قائمة الطعام', 'header' => 'header', 'thumb' => 'thumb',
                'bg' => ['gradient', ['colors' => ['#FFF4E6', '#F6D9B8'], 'angle' => 160, 'dim' => 0]],
                'blocks' => [
                    ['text', 'heading', 'أطباق شامية من مطبخ البيت', ['gradient' => true, 'colors' => ['#B5532C', '#E09F3E'], 'variant' => 'linear', 'speed' => 6, 'font' => 'el-messiri', 'size' => 40, 'bold' => true, 'align' => 'center', 'reveal' => 'words', 'reveal_mode' => 'enter', 'reveal_effect' => 'rise']],
                    ['text', 'normal', "نطبخ كل يوم بمكوّنات طازجة من سوق البزورية والهال.\nكل الأطباق تُحضّر عند الطلب، والخبز من فرن الحارة.", ['font' => 'tajawal', 'size' => 18, 'align' => 'center']],
                    ['images', 'products', 'fade', [
                        ['item-1', 'صحن المقبلات الشامية', 'حمص، متبّل، محمّرة، تبولة وورق عنب.', '45,000 ل.س'],
                        ['item-2', 'كبة مشوية', 'أربع قطع على الفحم مع لبن بالخيار.', '38,000 ل.س'],
                        ['item-3', 'فتّة مكدوس', 'خبز محمّص، لبن بالثوم، مكدوس وصنوبر.', '32,000 ل.س'],
                        ['item-4', 'مشاوي مشكّلة', 'شيش طاووق، كباب حلبي ولحم بعجين.', '85,000 ل.س'],
                    ]],
                    ['prices', 'list', 'المشروبات والحلويات', [
                        ['شاي بالهال', 'إبريق لشخصين', '8,000 ل.س', false],
                        ['قهوة عربية', 'مع تمر', '10,000 ل.س', false],
                        ['عرق سوس', 'كأس كبير بارد', '7,000 ل.س', false],
                        ['بوظة عربية بالفستق', 'طبق وسط', '18,000 ل.س', true],
                        ['كنافة نابلسية', 'قطعة ساخنة', '20,000 ل.س', false],
                    ]],
                    ['images', 'cards', 'slide', [
                        ['story-1', 'وصفة الأسبوع: الفتّوش', 'سرّ الفتّوش: دبس الرمان والسماق البلدي.', 'وصفات'],
                        ['story-2', 'سلطة الموسم', 'خضار من بساتين الغوطة كل صباح.', 'مكوّنات'],
                        ['story-3', 'طبق اليوم', 'كل خميس: شاكرية مع رز بالشعيرية.', 'عروض'],
                    ]],
                    ['video', 'video'],
                    ['audio', 'sound', 'موسيقى عود من أمسيات المطعم'],
                    ['text', 'quote', 'الأكل الطيب يجمع الناس على طاولة واحدة.', ['font' => 'amiri', 'size' => 26, 'italic' => true, 'align' => 'center']],
                ],
            ],
            [
                'title' => 'الحجوزات والمناسبات', 'header' => 'gallery-1', 'thumb' => 'gallery-2',
                'bg' => ['color', ['color' => '#FFF9F2']],
                'blocks' => [
                    ['text', 'heading', 'احجز طاولتك أو مناسبتك', ['font' => 'el-messiri', 'size' => 32, 'bold' => true]],
                    ['text', 'normal', "الفناء يتّسع لـ 60 شخصاً. نجهّز الولائم والأعياد وأعياد الميلاد.\nالحجز قبل يومين على الأقل عبر الرسائل أو الهاتف.", null],
                    ['prices', 'plans', 'باقات الولائم', [
                        ['باقة العائلة', '10 أشخاص: مقبلات، مشاوي، حلوى', '750,000 ل.س', false],
                        ['باقة المناسبة', '30 شخصاً مع تزيين الطاولات', '2,100,000 ل.س', true],
                        ['باقة الشركات', '50 شخصاً، بوفيه مفتوح', '3,400,000 ل.س', false],
                    ]],
                    ['images', 'gallery', 'zoom', [
                        ['gallery-1', 'الصالة', null, null],
                        ['gallery-2', 'الفناء', null, null],
                        ['gallery-3', 'المطبخ', null, null],
                    ]],
                ],
                'files' => [
                    'قوائم الطعام' => [['menu-ar.txt', 'menu'], ['prices-2027.csv', 'prices']],
                ],
            ],
        ],
        'dentist' => [
            [
                'title' => 'خدمات العيادة', 'header' => 'header', 'thumb' => 'thumb',
                'bg' => ['gradient', ['colors' => ['#E8F7FA', '#FFFFFF'], 'angle' => 180, 'dim' => 0]],
                'blocks' => [
                    ['text', 'heading', 'ابتسامتك بأيدٍ أمينة', ['gradient' => true, 'colors' => ['#1F8A9E', '#1D2F6F'], 'variant' => 'flow', 'speed' => 8, 'font' => 'changa', 'size' => 40, 'bold' => true, 'align' => 'center', 'reveal' => 'chars', 'reveal_mode' => 'enter', 'reveal_effect' => 'fade']],
                    ['text', 'normal', 'نبدأ كل زيارة بفحص كامل وصورة رقمية، ثم نشرح لك الخطة والتكلفة قبل أي معالجة. لا مفاجآت في الفاتورة.', ['font' => 'tajawal', 'size' => 18]],
                    ['images', 'services', 'fade', [
                        ['item-1', 'تنظيف وتلميع', 'إزالة الجير والتصبّغات في جلسة واحدة.', 'تجميلي'],
                        ['item-2', 'حشوات تجميلية', 'حشوات بلون السن تدوم سنوات.', 'علاجي'],
                        ['item-3', 'تبييض الأسنان', 'تبييض ضوئي آمن في العيادة.', 'تجميلي'],
                        ['item-4', 'تقويم الأسنان', 'تقويم معدني أو شفاف للكبار والصغار.', 'تقويم'],
                    ]],
                    ['prices', 'table', 'الأسعار التقريبية', [
                        ['كشف وصورة رقمية', 'يُخصم من المعالجة', '50,000 ل.س', false],
                        ['تنظيف كامل', 'جلسة 45 دقيقة', '150,000 ل.س', false],
                        ['حشوة تجميلية', 'للسن الواحد', '200,000 ل.س', false],
                        ['معالجة عصب', 'مع الحشوة النهائية', '450,000 ل.س', false],
                        ['تبييض ضوئي', 'جلسة واحدة', '900,000 ل.س', true],
                    ]],
                    ['images', 'flip', 'none', [
                        ['story-1', 'فرشاة كل 3 أشهر', 'غيّر فرشاتك عندما تنفرش شعيراتها.', 'نصيحة'],
                        ['story-2', 'دقيقتان مرتين يومياً', 'الصباح وقبل النوم، بحركة دائرية.', 'نصيحة'],
                        ['story-3', 'زيارة كل 6 أشهر', 'الفحص الدوري يكشف التسوّس مبكراً.', 'نصيحة'],
                    ]],
                    ['text', 'quote', 'الوقاية أرخص من العلاج، وأقل ألماً.', ['font' => 'reem-kufi', 'size' => 24, 'align' => 'center']],
                ],
            ],
            [
                'title' => 'مواعيد ونماذج المرضى', 'header' => 'gallery-1', 'thumb' => 'gallery-3',
                'bg' => ['none', null],
                'blocks' => [
                    ['text', 'heading', 'أوقات الدوام', ['font' => 'changa', 'size' => 30, 'bold' => true]],
                    ['prices', 'table', 'جدول الأسبوع', [
                        ['السبت - الأربعاء', 'صباحاً ومساءً', '10:00 - 20:00', false],
                        ['الخميس', 'صباحاً فقط', '10:00 - 14:00', false],
                        ['الجمعة', 'إسعافات فقط', 'باتصال مسبق', true],
                    ]],
                    ['text', 'normal', 'حمّل استمارة المريض واملأها قبل موعدك لتوفير الوقت.', null],
                ],
                'files' => [
                    'نماذج المرضى' => [['patient-form.txt', 'patient'], ['after-treatment.txt', 'aftercare']],
                ],
            ],
        ],
        'solar' => [
            [
                'title' => 'منظومات الطاقة الشمسية', 'header' => 'header', 'thumb' => 'thumb',
                'bg' => ['gradient', ['colors' => ['#FFF8E1', '#FFE9A8'], 'angle' => 135, 'dim' => 0]],
                'blocks' => [
                    ['text', 'heading', 'كهرباء 24 ساعة من شمس حمص', ['gradient' => true, 'colors' => ['#D9A21B', '#C0392B'], 'variant' => 'linear', 'speed' => 5, 'font' => 'lemonada', 'size' => 36, 'bold' => true, 'align' => 'center', 'reveal' => 'words', 'reveal_mode' => 'scrub', 'reveal_effect' => 'scale']],
                    ['text', 'normal', "نكشف على البيت مجاناً، نحسب استهلاكك الحقيقي، ثم نقترح المنظومة المناسبة.\nكل الألواح والبطاريات بضمان من الوكيل.", ['font' => 'tajawal', 'size' => 18]],
                    ['images', 'carousel', 'slide', [
                        ['item-1', 'ألواح 550 واط', 'ألواح أحادية الكريستال بكفاءة عالية.', null],
                        ['item-2', 'تمديدات نظامية', 'كابلات نحاسية وقواطع أصلية.', null],
                        ['item-3', 'لوحة توزيع مرتبة', 'كل خط مرقّم ومحمي.', null],
                        ['item-4', 'إنفرتر هجين', 'يعمل مع الشبكة والبطاريات معاً.', null],
                    ]],
                    ['prices', 'plans', 'باقات المنظومات', [
                        ['الباقة الصغيرة', '2 كيلو واط: إنارة، براد، تلفاز وراوتر', '9,500,000 ل.س', false],
                        ['باقة البيت', '5 كيلو واط: غسالة ومضخة مياه أيضاً', '21,000,000 ل.س', true],
                        ['باقة المحل', '10 كيلو واط للمحلات والورشات', '39,000,000 ل.س', false],
                    ]],
                    ['images', 'mirror', 'none', [
                        ['story-1', 'قبل وبعد', 'سطح فارغ صار محطة كهرباء صغيرة.', 'مشاريع'],
                        ['story-2', 'تركيب في يوم واحد', 'فريق من 3 فنيين.', 'مشاريع'],
                        ['story-3', 'صيانة دورية', 'تنظيف الألواح كل 3 أشهر.', 'صيانة'],
                    ]],
                    ['video', 'video'],
                ],
            ],
            [
                'title' => 'أعمال الكهرباء', 'header' => 'gallery-3', 'thumb' => 'gallery-4',
                'bg' => ['color', ['color' => '#FFFDF5']],
                'blocks' => [
                    ['text', 'heading', 'خدمات كهربائية للبيت والمحل', ['font' => 'lemonada', 'size' => 28, 'bold' => true]],
                    ['prices', 'list', 'أسعار تقريبية', [
                        ['تمديد نقطة إنارة', 'مع المواد', '120,000 ل.س', false],
                        ['تركيب قاطع رئيسي', 'قاطع أصلي', '200,000 ل.س', false],
                        ['فحص كامل للبيت', 'تقرير مكتوب', '150,000 ل.س', true],
                    ]],
                    ['images', 'gallery', 'zoom', [
                        ['gallery-1', 'سطح في الوعر', null, null],
                        ['gallery-2', 'منظومة 5 كيلو', null, null],
                        ['gallery-3', 'لوحة توزيع', null, null],
                        ['gallery-4', 'فحص الإنفرتر', null, null],
                    ]],
                ],
                'files' => [
                    'كتالوجات وضمانات' => [['system-sizes.csv', 'sizes'], ['warranty.txt', 'warranty']],
                ],
            ],
        ],
        'lawyer' => [
            [
                'title' => 'مجالات العمل', 'header' => 'header', 'thumb' => 'thumb',
                'bg' => ['gradient', ['colors' => ['#F5EFE6', '#E8DCCB'], 'angle' => 180, 'dim' => 0]],
                'blocks' => [
                    ['text', 'heading', 'حقّك محفوظ بالقانون', ['gradient' => true, 'colors' => ['#5B3A29', '#1D2F6F'], 'variant' => 'linear', 'speed' => 10, 'font' => 'amiri', 'size' => 42, 'bold' => true, 'align' => 'center', 'reveal' => 'words', 'reveal_mode' => 'enter', 'reveal_effect' => 'flip']],
                    ['text', 'normal', 'نستمع إليك أولاً، ثم نشرح لك موقفك القانوني بلغة واضحة، ونتابع ملفك حتى النهاية مع تقرير دوري عن كل جلسة.', ['font' => 'noto-naskh-arabic', 'size' => 18]],
                    ['images', 'accordion', 'none', [
                        ['item-1', 'الأحوال الشخصية', 'زواج، طلاق، حضانة، نفقة وإرث.', 'قضايا'],
                        ['item-2', 'العقود', 'صياغة ومراجعة عقود البيع والإيجار والعمل.', 'عقود'],
                        ['item-3', 'الشركات', 'تأسيس الشركات وتعديل عقودها.', 'تجاري'],
                        ['item-4', 'العقارات', 'نقل الملكية، الفراغ، ودعاوى تثبيت البيع.', 'عقارات'],
                    ]],
                    ['prices', 'table', 'أتعاب تقريبية', [
                        ['استشارة أولى', '20 دقيقة', 'مجانية', true],
                        ['استشارة مفصّلة', 'ساعة مع رأي مكتوب', '250,000 ل.س', false],
                        ['صياغة عقد', 'حسب نوع العقد', 'من 400,000 ل.س', false],
                        ['توكيل في دعوى', 'يُحدد بعد دراسة الملف', 'حسب القضية', false],
                    ]],
                    ['text', 'quote', 'العدل أساس المُلك.', ['font' => 'aref-ruqaa', 'size' => 34, 'align' => 'center']],
                ],
            ],
            [
                'title' => 'نماذج ووثائق', 'header' => 'gallery-1', 'thumb' => 'gallery-3',
                'bg' => ['none', null],
                'blocks' => [
                    ['text', 'heading', 'نماذج مجانية للتحميل', ['font' => 'amiri', 'size' => 30, 'bold' => true]],
                    ['text', 'normal', 'هذه نماذج عامة للاطلاع فقط. راجعنا قبل توقيع أي عقد.', null],
                    ['images', 'flex', 'fade', [
                        ['story-1', 'رتّب أوراقك', 'صورة الهوية وسند الملكية أولاً.', 'نصيحة'],
                        ['story-2', 'اقرأ قبل التوقيع', 'كل بند يُلزمك.', 'نصيحة'],
                        ['story-3', 'احفظ نسخة', 'نسخة موقّعة لكل طرف.', 'نصيحة'],
                    ]],
                ],
                'files' => [
                    'نماذج العقود' => [['rent-contract.txt', 'rent'], ['papers-checklist.txt', 'papers']],
                ],
            ],
        ],
        'dev' => [
            [
                'title' => 'أعمالنا', 'header' => 'header', 'thumb' => 'thumb',
                'bg' => ['gradient', ['colors' => ['#0F1230', '#1D2F6F', '#3C3F9E'], 'angle' => 135, 'dim' => 10]],
                'blocks' => [
                    ['text', 'heading', 'مواقع سريعة تبيع عنك', ['gradient' => true, 'colors' => ['#8390FA', '#FAC748'], 'variant' => 'conic', 'speed' => 7, 'font' => 'changa', 'size' => 44, 'bold' => true, 'align' => 'center', 'reveal' => 'chars', 'reveal_mode' => 'enter', 'reveal_effect' => 'rise']],
                    ['text', 'normal', "من الفكرة إلى الإطلاق في 4 خطوات: نسمع، نصمّم، نبرمج، ونختبر معك.\nكل موقع يعمل على الموبايل والحاسوب، بالعربية والإنجليزية.", ['font' => 'tajawal', 'size' => 18, 'color' => '#FFFFFF']],
                    ['images', 'products', 'zoom', [
                        ['item-1', 'متجر ملابس', 'متجر بالدفع عند الاستلام ولوحة طلبات.', 'متجر'],
                        ['item-2', 'موقع عيادة', 'حجز مواعيد وتذكير بالرسائل.', 'خدمات'],
                        ['item-3', 'موقع مطعم', 'قائمة طعام وطلبات أونلاين.', 'مطاعم'],
                        ['item-4', 'لوحة تحكم شركة', 'تقارير ومخزون وفواتير.', 'أنظمة'],
                    ]],
                    ['prices', 'plans', 'باقات المواقع', [
                        ['صفحة تعريفية', 'صفحة واحدة + نموذج تواصل', '$250', false],
                        ['موقع شركة', 'حتى 8 صفحات + لوحة تحكم', '$700', true],
                        ['متجر إلكتروني', 'منتجات، سلة، طلبات وتقارير', '$1,400', false],
                    ]],
                    ['images', 'cards', 'slide', [
                        ['story-1', 'تطبيق موبايل', 'نسخة تطبيق لمتجرك.', 'تطبيقات'],
                        ['story-2', 'سرعة التحميل', 'أقل من ثانيتين.', 'أداء'],
                        ['story-3', 'دعم بعد التسليم', '3 أشهر صيانة مجانية.', 'دعم'],
                    ]],
                ],
            ],
            [
                'title' => 'الفريق وطريقة العمل', 'header' => 'gallery-2', 'thumb' => 'gallery-3',
                'bg' => ['color', ['color' => '#F4F5FF']],
                'blocks' => [
                    ['text', 'heading', 'كيف نعمل', ['font' => 'changa', 'size' => 30, 'bold' => true]],
                    ['prices', 'list', 'مراحل المشروع', [
                        ['1. جلسة تعارف', 'نفهم عملك وجمهورك', 'يوم واحد', false],
                        ['2. التصميم', 'نموذج تراه وتعدّل عليه', 'أسبوع', false],
                        ['3. البرمجة', 'نسخة تجريبية كل أسبوع', '2 - 4 أسابيع', false],
                        ['4. الإطلاق', 'رفع الموقع وتدريبك على اللوحة', 'يومان', true],
                    ]],
                    ['images', 'gallery', 'fade', [
                        ['gallery-1', 'مساحة العمل', null, null],
                        ['gallery-2', 'مراجعة الكود', null, null],
                        ['gallery-4', 'تصميم الواجهات', null, null],
                    ]],
                ],
                'files' => [
                    'ملفات للعميل' => [['project-brief.txt', 'brief'], ['quote-sample.csv', 'quote']],
                ],
            ],
        ],
    ];

    // key => [event name, description, starts in N days, days]
    private const EVENTS = [
        'chef' => ['ليلة المطبخ الشامي', 'أمسية تذوّق لأشهر الأطباق الشامية مع عزف عود حي. الحجز المسبق مطلوب.', 9, 1],
        'dentist' => ['أسبوع فحص الأطفال المجاني', 'فحص أسنان مجاني للأطفال حتى 12 سنة مع هدية فرشاة ومعجون.', 14, 7],
        'lawyer' => ['ندوة: حقوقك في عقد الإيجار', 'ندوة مجانية تشرح أهم بنود عقد الإيجار وكيف تحمي حقك كمؤجّر أو مستأجر.', 21, 1],
    ];

    // [the profile that gets the stars, the one who writes them, stars, comment]
    private const ENDORSEMENTS = [
        ['chef', 'dev', 5, 'أكل رائع وخدمة سريعة، طلبنا وليمة للفريق وكانت ممتازة.'],
        ['chef', 'lawyer', 5, 'أطيب كبة مشوية في الشام.'],
        ['dentist', 'chef', 5, 'الدكتورة شرحت كل شيء قبل المعالجة، وما حسّيت بأي ألم.'],
        ['dentist', 'solar', 4, 'عيادة نظيفة ومواعيد دقيقة.'],
        ['solar', 'dentist', 5, 'ركّب منظومة العيادة في يوم واحد، والكهرباء ما انقطعت من وقتها.'],
        ['solar', 'chef', 4, 'شغل مرتب وسعر مناسب.'],
        ['lawyer', 'dentist', 5, 'صاغت عقد إيجار العيادة بدقة واحتراف.'],
        ['lawyer', 'dev', 5, 'سجّلت شركتنا بسرعة ومن دون تعقيد.'],
        ['dev', 'chef', 5, 'موقع المطعم صار يجيب طلبات كل يوم.'],
        ['dev', 'lawyer', 4, 'موقع المكتب جميل وسريع على الموبايل.'],
    ];

    private string $images;

    public function run(): void
    {
        $this->images = database_path('seeders/showcase/images');
        $lists = $this->lists();
        $this->removeOld();

        $profiles = DB::transaction(function () use ($lists) {
            $profiles = [];
            foreach (self::PEOPLE as $key => $person) {
                $profiles[$key] = $this->person($key, $person, $lists);
            }
            foreach ($profiles as $key => $profile) {
                $this->pages($key, $profile);
            }
            $this->endorsements($profiles);
            $this->events($profiles);
            $this->chat($profiles);

            return $profiles;
        });

        $this->command?->info('5 showcase profiles added. Password of every account: ' . self::PASSWORD);
        $this->command?->table(['username', 'profile'], collect($profiles)
            ->map(fn(Profile $profile) => [$profile->user->username, $profile->display_name])->values()->all());
    }

    // The cities, areas and job titles must already be there.
    private function lists(): array
    {
        $lists = [];
        $missing = [];
        foreach (self::PEOPLE as $key => [, , $title, $city, $area]) {
            $cityModel = City::where('name', $city)->first();
            $titleId = JobTitle::where('name', $title)->value('id');
            if (! $cityModel || ! $titleId) {
                $missing[] = $cityModel ? $title : $city;

                continue;
            }
            $lists[$key] = [
                'city' => $cityModel,
                'title_id' => $titleId,
                'area_id' => Area::where('city_id', $cityModel->id)->where('name', $area)->value('id'),
            ];
        }
        if ($missing !== []) {
            throw new RuntimeException('Run CitySeeder, AreaSeeder, JobCategorySeeder and JobTitleSeeder first. Missing: ' . implode('، ', $missing));
        }

        return $lists;
    }

    // Running again: the old showcase accounts and their files go first.
    private function removeOld(): void
    {
        $users = User::whereIn('username', array_column(self::PEOPLE, 0))->get();
        foreach ($users as $user) {
            foreach ($user->profiles()->with(['pages', 'events'])->get() as $profile) {
                Storage::disk('public')->deleteDirectory("profiles/{$profile->id}");
                foreach ($profile->pages as $page) {
                    Storage::disk('public')->deleteDirectory("pages/{$page->id}");
                    Storage::disk('local')->deleteDirectory("page-files/{$page->id}");
                }
                foreach ($profile->events as $event) {
                    Storage::disk('public')->deleteDirectory("events/{$event->id}");
                }
            }
            $user->delete();
        }
    }

    private function person(string $key, array $person, array $lists): Profile
    {
        [$username, $name, , , , $latitude, $longitude, $verified, $color] = $person;
        [$bio, $study, $experience, $directions, $phone, $email, $handle] = self::ABOUT[$key];

        $user = new User([
            'username' => $username,
            'email' => "{$username}@demo.quasario.test",
            'phone' => $phone,
            'password' => self::PASSWORD,
        ]);
        $user->forceFill([
            'role_id' => Role::where('name', Role::USER)->value('id'),
            'status' => User::STATUS_ACTIVE,
        ])->save();

        $profile = app(ProfileService::class)->create($user, [
            'display_name' => $name,
            'job_title_id' => $lists[$key]['title_id'],
            'city_id' => $lists[$key]['city']->id,
            'area_id' => $lists[$key]['area_id'],
        ], active: true);

        $folder = "profiles/{$profile->id}";
        $profile->fill([
            'bio' => $bio,
            'study' => $study,
            'experience' => $experience,
            'profile_image' => $this->photo($key, 'avatar', $folder, $name, $color, 480, 480),
            'cover_image' => $this->photo($key, 'cover', $folder, $name, $color, 1600, 600),
            'card_image' => $this->photo($key, 'card', $folder, $name, $color, 900, 900),
        ]);
        if ($verified) {
            $profile->forceFill(['is_verified' => true, 'verified_at' => now()->subDays(30)]);
        }
        $profile->save();

        $profile->socialLinks()->createMany([
            ['platform' => 'whatsapp', 'url' => 'https://wa.me/' . ltrim($phone, '+')],
            ['platform' => 'facebook', 'url' => "https://facebook.com/{$handle}"],
            ['platform' => 'instagram', 'url' => "https://instagram.com/{$handle}"],
        ]);

        $profile->location()->create(['latitude' => $latitude, 'longitude' => $longitude, 'directions' => $directions]);

        foreach (self::GALLERY[$key] as $index => $description) {
            $number = $index + 1;
            $profile->galleryImages()->create([
                'image_path' => $this->photo($key, "gallery-{$number}", "{$folder}/gallery", $description, $color, 1280, 960),
                'description' => $description,
            ]);
        }

        $profile->sections()->create([
            'name' => 'تواصل معنا',
            'type' => SectionType::Contacts->value,
            'phone' => $phone,
            'email' => $email,
        ]);

        return $profile;
    }

    private function pages(string $key, Profile $profile): void
    {
        $color = self::PEOPLE[$key][8];

        foreach (self::PAGES[$key] as $spec) {
            $page = $profile->pages()->create([
                'title' => $spec['title'],
                'has_file_box' => isset($spec['files']),
                'bg_kind' => $spec['bg'][0],
                'bg_style' => $spec['bg'][1],
            ]);
            $folder = "pages/{$page->id}";
            $page->forceFill([
                'header_path' => $this->photo($key, $spec['header'], "{$folder}/header", $spec['title'], $color, 1600, 600),
                'thumb_path' => $this->photo($key, $spec['thumb'], "{$folder}/thumb", $spec['title'], $color, 900, 900),
            ])->save();

            $position = 1;
            foreach ($spec['blocks'] as $block) {
                if ($this->block($key, $page, $block, $position, $color)) {
                    $position++;
                }
            }

            foreach ($spec['files'] ?? [] as $folderName => $files) {
                $box = $page->folders()->create(['name' => $folderName]);
                foreach ($files as [$fileName, $kind]) {
                    $text = $this->document($kind, $profile);
                    $path = "page-files/{$page->id}/{$box->id}/" . uniqid() . '-' . $fileName;
                    Storage::disk('local')->put($path, $text);
                    $box->files()->create(['name' => $fileName, 'path' => $path, 'size' => strlen($text)]);
                }
            }
        }
    }

    // One block of a page. Returns false when it was skipped (a video or sound file that is not there).
    private function block(string $key, ProfilePage $page, array $block, int $position, string $color): bool
    {
        $type = $block[0];

        if ($type === 'text') {
            [, $layout, $body, $style] = $block;
            $page->blocks()->create(['type' => 'text', 'position' => $position, 'layout' => $layout, 'body' => $body, 'style' => $style]);

            return true;
        }

        if ($type === 'prices') {
            [, $layout, $heading, $rows] = $block;
            $page->blocks()->create([
                'type' => 'prices',
                'position' => $position,
                'layout' => $layout,
                'data' => [
                    'heading' => $heading,
                    'rows' => array_map(fn($row) => [
                        'label' => $row[0], 'note' => $row[1], 'price' => $row[2], 'featured' => $row[3],
                    ], $rows),
                ],
            ]);

            return true;
        }

        if ($type === 'images') {
            [, $layout, $animation, $items] = $block;
            $model = $page->blocks()->create(['type' => 'images', 'position' => $position, 'layout' => $layout, 'animation' => $animation]);
            foreach ($items as $index => [$slot, $title, $text, $price]) {
                $model->items()->create([
                    'image_path' => $this->photo($key, $slot, "pages/{$page->id}/images", $title ?? $slot, $color, 1280, 960),
                    'title' => $title,
                    'text' => $text,
                    'price' => $price,
                    'position' => $index + 1,
                ]);
            }

            return true;
        }

        // video / audio: only when the downloaded file is there (never a made-up link).
        $source = $this->file($key, $block[1], ['webm', 'mp4', 'mp3', 'ogg', 'wav']);
        if (! $source) {
            return false;
        }
        $folder = $type === 'video' ? 'videos' : 'audio';
        $path = "pages/{$page->id}/{$folder}/{$block[1]}." . pathinfo($source, PATHINFO_EXTENSION);
        Storage::disk('public')->put($path, file_get_contents($source));
        $page->blocks()->create($type === 'video'
            ? ['type' => 'video', 'position' => $position, 'video_path' => $path]
            : ['type' => 'audio', 'position' => $position, 'audio_path' => $path, 'body' => $block[2]]);

        return true;
    }

    private function endorsements(array $profiles): void
    {
        foreach (self::ENDORSEMENTS as $index => [$owner, $writer, $rating, $comment]) {
            $request = EndorsementRequest::create([
                'requester_profile_id' => $profiles[$owner]->id,
                'endorser_profile_id' => $profiles[$writer]->id,
                'status' => EndorsementStatus::Accepted->value,
                'message' => 'مرحباً، تعاملنا معاً سابقاً. هل تكتب تقييماً لعملي؟',
                'responded_at' => now()->subDays(3 + $index),
            ]);
            Endorsement::create(['endorsement_request_id' => $request->id, 'comment' => $comment, 'rating' => $rating]);
        }
    }

    // Events of the verified profiles, already accepted by the admin (public).
    private function events(array $profiles): void
    {
        foreach (self::EVENTS as $key => [$name, $description, $inDays, $days]) {
            $profile = $profiles[$key];
            $color = self::PEOPLE[$key][8];
            $event = new Event([
                'name' => $name,
                'description' => $description,
                'start_date' => now()->addDays($inDays)->toDateString(),
                'end_date' => now()->addDays($inDays + $days - 1)->toDateString(),
                'latitude' => $profile->location->latitude,
                'longitude' => $profile->location->longitude,
            ]);
            $event->profile_id = $profile->id;
            $event->forceFill(['city_id' => $profile->city_id, 'status' => EventStatus::Accepted->value])->save();

            $folder = "events/{$event->id}";
            $event->forceFill(['card_image' => $this->photo($key, 'event-card', $folder, $name, $color, 1200, 800)])->save();
            // The content of the event = its page: texts and pictures.
            $page = EventPage::ensure($event);
            EventPage::addPictures($page, [
                $this->photo($key, 'event-1', $folder, $name, $color, 1280, 900),
                $this->photo($key, 'gallery-1', "{$folder}/extra", $name, $color, 1280, 900),
            ], $description);
            EventPage::addPictures($page, [
                $this->photo($key, 'event-2', $folder, $name, $color, 1280, 900),
            ], 'الدخول مجاني والأماكن محدودة. نراكم هناك!');
        }
    }

    // The studio talks with the restaurant about its website.
    private function chat(array $profiles): void
    {
        $chef = $profiles['chef'];
        $dev = $profiles['dev'];
        $conversation = Conversation::create([
            'profile_one_id' => min($chef->id, $dev->id),
            'profile_two_id' => max($chef->id, $dev->id),
        ]);
        $lines = [
            [$chef, 'مرحباً، نريد موقعاً للمطعم فيه قائمة الطعام والحجز.'],
            [$dev, 'أهلاً وسهلاً! باقة موقع الشركة تناسبكم، وفيها لوحة لتعديل الأسعار.'],
            [$chef, 'ممتاز، متى نقدر نبدأ؟'],
            [$dev, 'من الأحد القادم. أرسل لي صور الأطباق وشعار المطعم.'],
        ];
        foreach ($lines as $number => [$from, $body]) {
            $message = new Message(['body' => $body]);
            $message->conversation_id = $conversation->id;
            $message->sender_profile_id = $from->id;
            $message->created_at = now()->subMinutes(90 - $number * 15);
            $message->read_at = $number < count($lines) - 1 ? now()->subMinutes(85 - $number * 15) : null;
            $message->save();
        }
        $conversation->forceFill(['last_message_at' => now()->subMinutes(45)])->save();
    }

    // A downloaded photo copied to the public disk, or an SVG picture when it is missing.
    private function photo(string $key, string $slot, string $folder, string $label, string $color, int $width, int $height): string
    {
        $source = $this->file($key, $slot, ['jpg', 'jpeg', 'webp', 'png']);
        if ($source) {
            $path = "{$folder}/{$slot}." . pathinfo($source, PATHINFO_EXTENSION);
            Storage::disk('public')->put($path, file_get_contents($source));

            return $path;
        }

        $path = "{$folder}/{$slot}.svg";
        Storage::disk('public')->put($path, $this->svg($label, $color, $width, $height));

        return $path;
    }

    private function file(string $key, string $slot, array $extensions): ?string
    {
        foreach ($extensions as $extension) {
            $file = "{$this->images}/{$key}/{$slot}.{$extension}";
            if (is_file($file)) {
                return $file;
            }
        }

        return null;
    }

    private function svg(string $label, string $color, int $width, int $height): string
    {
        $size = (int) min($height * 0.3, $width / max(mb_strlen($label), 1) * 1.5);
        $open = fn(string $tag, string $attributes) => chr(60) . $tag . ' ' . $attributes;

        return $open('svg', "xmlns=\"http://www.w3.org/2000/svg\" width=\"{$width}\" height=\"{$height}\" viewBox=\"0 0 {$width} {$height}\">")
            . $open('rect', "width=\"100%\" height=\"100%\" fill=\"{$color}\"/>")
            . $open('text', "x=\"50%\" y=\"50%\" dominant-baseline=\"middle\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-size=\"{$size}\" font-weight=\"bold\" fill=\"#ffffff\">")
            . htmlspecialchars($label, ENT_XML1) . chr(60) . '/text>' . chr(60) . '/svg>';
    }

    // The text of the files in the file boxes.
    private function document(string $kind, Profile $profile): string
    {
        $name = $profile->display_name;

        return match ($kind) {
            'menu' => "{$name}\nقائمة الطعام\n\nالمقبلات: حمص، متبّل، محمّرة، تبولة، فتّوش، ورق عنب.\nالأطباق الرئيسية: كبة مشوية، فتّة مكدوس، مشاوي مشكّلة، شاكرية (الخميس).\nالحلويات: بوظة عربية بالفستق، كنافة نابلسية.\nالمشروبات: شاي بالهال، قهوة عربية، عرق سوس.\n",
            'prices' => "الصنف,السعر (ل.س)\nصحن المقبلات,45000\nكبة مشوية,38000\nفتّة مكدوس,32000\nمشاوي مشكّلة,85000\nبوظة عربية,18000\n",
            'patient' => "{$name}\nاستمارة المريض\n\nالاسم الكامل: ____________\nتاريخ الميلاد: ____________\nرقم الهاتف: ____________\nهل لديك حساسية من أي دواء؟ نعم / لا\nهل تتناول أدوية مميّعة للدم؟ نعم / لا\nسبب الزيارة: ____________\n",
            'aftercare' => "تعليمات بعد المعالجة\n\n1. لا تأكل ولا تشرب ساعتين بعد الحشوة.\n2. تجنّب المشروبات الساخنة جداً في اليوم الأول.\n3. خذ المسكّن عند الحاجة فقط.\n4. اتصل بالعيادة إذا استمر الألم أكثر من 3 أيام.\n",
            'sizes' => "المنظومة,القدرة (كيلو واط),الألواح,البطاريات,يكفي لـ\nالصغيرة,2,4 ألواح 550 واط,2 بطارية 200 أمبير,إنارة وبراد وتلفاز\nالبيت,5,9 ألواح 550 واط,4 بطاريات ليثيوم,بيت كامل مع غسالة ومضخة\nالمحل,10,18 لوح 550 واط,8 بطاريات ليثيوم,محل أو ورشة\n",
            'warranty' => "{$name}\nشروط الضمان\n\n- ضمان التركيب: سنتان من تاريخ التسليم.\n- ضمان الألواح والبطاريات: حسب الوكيل.\n- لا يشمل الضمان الضرر من سوء الاستخدام أو العوامل الجوية الشديدة.\n- زيارة صيانة مجانية بعد 6 أشهر.\n",
            'rent' => "نموذج عقد إيجار (للاطلاع فقط)\n\nالطرف الأول (المؤجّر): ____________\nالطرف الثاني (المستأجر): ____________\nالعقار: ____________\nمدة الإيجار: ____ تبدأ من ____\nالأجرة الشهرية: ____ تُدفع أول كل شهر.\nالتأمين: ____ يُعاد عند التسليم.\nيلتزم المستأجر بالمحافظة على العقار وإعادته بحالته.\n",
            'papers' => "الأوراق المطلوبة لمعاملات العقارات\n\n- صورة الهوية للطرفين.\n- سند الملكية (الطابو) أو عقد البيع.\n- براءة ذمة من البلدية والمالية.\n- وكالة إن كان أحد الطرفين ممثَّلاً.\n",
            'brief' => "{$name}\nنموذج وصف المشروع\n\nاسم العمل: ____________\nماذا تبيع أو تقدّم؟ ____________\nمن هم زبائنك؟ ____________\nالصفحات المطلوبة: الرئيسية، من نحن، الخدمات، تواصل\nمواقع تعجبك: ____________\nاللغات: العربية / الإنجليزية\n",
            'quote' => "البند,الوصف,السعر ($)\nالتصميم,واجهات الموبايل والحاسوب,200\nالبرمجة,8 صفحات + لوحة تحكم,400\nالاستضافة,سنة أولى + نطاق,60\nالصيانة,3 أشهر مجاناً,0\n",
            default => $name,
        };
    }
}
