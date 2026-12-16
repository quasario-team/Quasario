<?php

namespace Database\Seeders;

use App\Enums\EndorsementStatus;
use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Conversation;
use App\Models\Endorsement;
use App\Models\EndorsementRequest;
use App\Models\Event;
use App\Support\EventPage;
use App\Models\JobTitle;
use App\Models\Message;
use App\Models\Profile;
use App\Models\Role;
use App\Models\User;
use App\Services\ProfileService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

// Demo data for the presentation: php artisan db:seed --class=DemoSeeder
// It ADDS to the database (nothing is deleted) and runs only once.
// Phase 18: it adds NO city, job field or job title. It uses the lists of
// CitySeeder, JobCategorySeeder and JobTitleSeeder (run them first).
// Every demo account: password "demo12345". Pictures are simple SVG files (no GD needed).
class DemoSeeder extends Seeder
{
    public const PASSWORD = 'demo12345';
    public const MARK = 'demo_sara'; // when this account exists, the demo data is already there

    // The cities the demo uses, with the center of each one (latitude, longitude).
    private const CITIES = [
        'دمشق' => [33.5138, 36.2765],
        'حلب' => [36.2021, 37.1343],
        'حمص' => [34.7324, 36.7137],
        'اللاذقية' => [35.5317, 35.7914],
        'حماة' => [35.1318, 36.7578],
        'طرطوس' => [34.8890, 35.8866],
        'ريف دمشق' => [33.5700, 36.4000],
        'درعا' => [32.6189, 36.1021],
        'السويداء' => [32.7090, 36.5695],
        'دير الزور' => [35.3359, 40.1408],
    ];

    private const COLORS = ['#1D2F6F', '#8390FA', '#FAC748', '#116754', '#C0392B', '#6C3483', '#D35400', '#2E86C1'];

    // username => [display name, job title, city, verified, bio]
    private const PEOPLE = [
        'demo_sara' => ['Sara Design', 'مصمّم جرافيك', 'دمشق', true, 'أصمّم الشعارات والهويات البصرية للمحلات والشركات الصغيرة. أكثر من 6 سنوات خبرة.'],
        'demo_ali' => ['Ali Plumbing', 'سبّاك', 'دمشق', true, 'تصليح تسريبات المياه، تركيب الحنفيات والسخانات. خدمة سريعة في كل أحياء دمشق.'],
        'demo_omar' => ['Omar Electric', 'كهربائي', 'دمشق', false, 'تمديدات كهربائية، تصليح القواطع والإنارة، تركيب أنظمة الطاقة الشمسية.'],
        'demo_lina' => ['Lina Math', 'مدرّس رياضيات', 'حلب', true, 'دروس خصوصية في الرياضيات لطلاب التاسع والبكالوريا، أونلاين أو في المنزل.'],
        'demo_khaled' => ['Khaled Wood', 'نجّار', 'حمص', false, 'صناعة وتصليح الأبواب والخزائن والمطابخ الخشبية حسب الطلب.'],
        'demo_rana' => ['Rana English', 'مدرّس لغة إنجليزية', 'اللاذقية', false, 'English lessons for all levels: conversation, grammar and IELTS preparation.'],
        'demo_yousef' => ['Yousef Web', 'مطوّر مواقع', 'دمشق', true, 'I build fast websites and online stores with Laravel and React.'],
        'demo_huda' => ['Dr. Huda Smile', 'طبيب أسنان', 'حماة', true, 'عيادة أسنان: تنظيف، حشوات، تقويم وتبييض. مواعيد مسائية متاحة.'],
        'demo_samer' => ['Samer Barber', 'حلّاق', 'طرطوس', false, 'حلاقة رجالية حديثة وتشذيب اللحية. أهلاً بكم في الصالون.'],
        'demo_nour' => ['Nour Sweets', 'حلواني', 'دمشق', false, 'حلويات شرقية وكاتو للمناسبات، توصيل داخل دمشق.'],
        'demo_tarek' => ['Tarek Moving', 'نقل أثاث', 'ريف دمشق', false, 'نقل الأثاث بين المحافظات مع الفك والتركيب والتغليف.'],
        'demo_maya' => ['Maya Apps', 'مطوّر تطبيقات', 'حلب', false, 'تطبيقات أندرويد وآيفون للمطاعم والمتاجر.'],
    ];

    // A second profile of the same account (multi-profile demo).
    private const SECOND_PROFILES = [
        'demo_sara' => ['Sara Prints', 'مصمّم جرافيك', 'حمص', 'طباعة البروشورات والكروت والبوسترات.'],
    ];

    public function run(): void
    {
        if (User::where('username', self::MARK)->exists()) {
            $this->command?->warn('The demo data is already there. Nothing was added.');

            return;
        }

        mt_srand(2027); // the same "random" places every time

        DB::transaction(function () {
            $cities = $this->lists();
            $this->admin();
            $profiles = $this->people($cities);
            $this->endorsements($profiles);
            $this->events($profiles, $cities);
            $this->chat($profiles);
            $this->saved($profiles);
            $this->banned($cities);
        });

        $this->command?->info('Demo data added. Password of every demo account: ' . self::PASSWORD);
        $this->command?->table(['username', 'email'], User::where('username', 'like', 'demo%')
            ->orderBy('id')->get(['username', 'email'])->toArray());
    }

    // Phase 18: the cities and the job titles must already be there (nothing is created here).
    private function lists(): array
    {
        $cities = City::whereIn('name', array_keys(self::CITIES))->get()->keyBy('name')->all();

        $titles = array_merge(
            array_column(self::PEOPLE, 1),
            array_column(self::SECOND_PROFILES, 1),
            ['كهربائي'], // the banned account
        );
        $foundTitles = JobTitle::whereIn('name', $titles)->pluck('name')->all();

        $missing = array_merge(
            array_diff(array_keys(self::CITIES), array_keys($cities)),
            array_diff(array_unique($titles), $foundTitles),
        );
        if ($missing !== []) {
            throw new RuntimeException('Run CitySeeder and JobTitleSeeder first. Missing: ' . implode('، ', $missing));
        }

        return $cities;
    }

    private function admin(): void
    {
        $adminRole = Role::where('name', Role::ADMIN)->value('id');
        if (User::where('role_id', $adminRole)->exists()) {
            return;
        }

        $this->user('admin', 'admin@quasario.test', $adminRole);
    }

    private function user(string $username, string $email, ?int $roleId = null): User
    {
        $user = new User([
            'username' => $username,
            'email' => $email,
            'phone' => '+9639' . str_pad((string) mt_rand(0, 99999999), 8, '0', STR_PAD_LEFT),
            'password' => self::PASSWORD,
        ]);
        $user->forceFill([
            'role_id' => $roleId ?? Role::where('name', Role::USER)->value('id'),
            'status' => User::STATUS_ACTIVE,
        ])->save();

        return $user;
    }

    // The accounts, their profiles, links, places and gallery pictures.
    private function people(array $cities): array
    {
        $service = app(ProfileService::class);
        $profiles = [];
        $index = 0;

        foreach (self::PEOPLE as $username => [$name, $title, $city, $verified, $bio]) {
            $user = $this->user($username, "{$username}@demo.quasario.test");
            $profiles[$username] = $this->profile($service, $user, $name, $title, $cities[$city], $bio, $verified, true, $index++);
        }

        foreach (self::SECOND_PROFILES as $username => [$name, $title, $city, $bio]) {
            $user = $profiles[$username]->user;
            $profiles["{$username}_2"] = $this->profile($service, $user, $name, $title, $cities[$city], $bio, false, false, $index++);
        }

        return $profiles;
    }

    private function profile(ProfileService $service, User $user, string $name, string $title, City $city, string $bio, bool $verified, bool $active, int $index): Profile
    {
        // An area of the city when AreaSeeder added some (else no area).
        $areas = $city->areas()->orderBy('id')->pluck('id');
        $profile = $service->create($user, [
            'display_name' => $name,
            'job_title_id' => JobTitle::where('name', $title)->value('id'),
            'city_id' => $city->id,
            'area_id' => $areas->isEmpty() ? null : $areas[$index % $areas->count()],
        ], active: $active);

        $color = self::COLORS[$index % count(self::COLORS)];
        $profile->fill([
            'bio' => $bio,
            'study' => 'شهادة معهد متوسط، ودورات تدريبية في مجال ' . $title . '.',
            'experience' => (3 + $index % 8) . ' سنوات عمل مع أكثر من ' . (40 + $index * 15) . ' زبوناً.',
            'profile_image' => $this->picture("profiles/{$profile->id}", 'avatar', mb_substr($name, 0, 1), $color, 400, 400),
            'cover_image' => $this->picture("profiles/{$profile->id}", 'cover', $name, $color, 1200, 400),
        ]);
        if ($verified) {
            $profile->forceFill(['is_verified' => true, 'verified_at' => now()->subDays(10 + $index)]);
        }
        $profile->save();

        $handle = str_replace(' ', '', strtolower($name));
        $profile->socialLinks()->createMany([
            ['platform' => 'whatsapp', 'url' => 'https://wa.me/9639' . (11111111 + $index)],
            ['platform' => 'facebook', 'url' => "https://facebook.com/{$handle}"],
            ['platform' => 'instagram', 'url' => "https://instagram.com/{$handle}"],
        ]);

        [$latitude, $longitude] = self::CITIES[$city->name] ?? self::CITIES['دمشق'];
        $profile->location()->create([
            'latitude' => round($latitude + mt_rand(-200, 200) / 10000, 7),
            'longitude' => round($longitude + mt_rand(-200, 200) / 10000, 7),
            'directions' => 'قرب الجامع الكبير، الطابق الأرضي.',
        ]);

        for ($number = 1; $number <= 3; $number++) {
            $profile->galleryImages()->create([
                'image_path' => $this->picture("profiles/{$profile->id}/gallery", "work-{$number}", "{$title} {$number}", self::COLORS[($index + $number) % count(self::COLORS)], 800, 600),
                'description' => "نموذج عمل رقم {$number}",
            ]);
        }

        return $profile;
    }

    // Accepted endorsements (stars + comment), and one request still waiting.
    private function endorsements(array $profiles): void
    {
        $pairs = [
            // [the profile that gets the stars, the one who writes them, stars, comment]
            ['demo_ali', 'demo_sara', 5, 'صلّح تسريب الحمام بسرعة وبسعر ممتاز.'],
            ['demo_ali', 'demo_lina', 4, 'عمل نظيف ومواعيد دقيقة.'],
            ['demo_sara', 'demo_yousef', 5, 'صمّمت شعار متجري بشكل رائع.'],
            ['demo_sara', 'demo_nour', 5, 'هوية بصرية جميلة لمحل الحلويات.'],
            ['demo_huda', 'demo_lina', 5, 'طبيبة لطيفة جداً ومحترفة.'],
            ['demo_omar', 'demo_ali', 4, 'ركّب الطاقة الشمسية في بيتي، شغل ممتاز.'],
            ['demo_yousef', 'demo_maya', 5, 'Great website, delivered on time.'],
            ['demo_lina', 'demo_rana', 4, 'ابني تحسّن كثيراً في الرياضيات.'],
        ];

        foreach ($pairs as [$owner, $writer, $rating, $comment]) {
            $request = EndorsementRequest::create([
                'requester_profile_id' => $profiles[$owner]->id,
                'endorser_profile_id' => $profiles[$writer]->id,
                'status' => EndorsementStatus::Accepted->value,
                'message' => 'مرحباً، هل يمكنك كتابة تقييم لعملي؟',
                'responded_at' => now()->subDays(mt_rand(1, 20)),
            ]);
            Endorsement::create(['endorsement_request_id' => $request->id, 'comment' => $comment, 'rating' => $rating]);
        }

        // Waiting: Omar asks Sara (Sara sees it in Endorsements > Incoming).
        EndorsementRequest::create([
            'requester_profile_id' => $profiles['demo_omar']->id,
            'endorser_profile_id' => $profiles['demo_sara']->id,
            'status' => EndorsementStatus::Pending->value,
            'message' => 'مرحباً سارة، صلّحت لك الإنارة الشهر الماضي. هل تكتبين تقييماً؟',
        ]);
    }

    // Events of verified profiles: two accepted (public), one waiting for the admin.
    private function events(array $profiles, array $cities): void
    {
        $events = [
            ['demo_sara', 'معرض التصميم المحلي', 'معرض لأعمال المصممين الشباب مع ورشات مجانية.', 5, 3, EventStatus::Accepted],
            ['demo_huda', 'يوم فحص الأسنان المجاني', 'فحص مجاني للأطفال طوال اليوم في العيادة.', 12, 1, EventStatus::Accepted],
            ['demo_yousef', 'ورشة: متجرك على الإنترنت', 'كيف تفتح متجراً إلكترونياً لمحلك خطوة بخطوة.', 20, 2, EventStatus::Pending],
        ];

        foreach ($events as $index => [$owner, $name, $description, $inDays, $days, $status]) {
            $profile = $profiles[$owner];
            $location = $profile->location;
            $event = new Event([
                'name' => $name,
                'description' => $description,
                'start_date' => now()->addDays($inDays)->toDateString(),
                'end_date' => now()->addDays($inDays + $days - 1)->toDateString(),
                'latitude' => $location->latitude,
                'longitude' => $location->longitude,
            ]);
            $event->profile_id = $profile->id;
            $event->forceFill(['city_id' => $profile->city_id, 'status' => $status->value])->save();

            // The content of the event = its page: a text and two pictures.
            $pictures = [];
            for ($number = 1; $number <= 2; $number++) {
                $pictures[] = $this->picture("events/{$event->id}", "post-{$number}", $name, self::COLORS[($index * 2 + $number) % count(self::COLORS)], 1000, 700);
            }
            $event->forceFill(['card_image' => $pictures[0]])->save();
            EventPage::addPictures(EventPage::ensure($event), $pictures, 'نراكم هناك!');
        }
    }

    // A conversation between Sara and Ali (Sara has one unread message).
    private function chat(array $profiles): void
    {
        $sara = $profiles['demo_sara'];
        $ali = $profiles['demo_ali'];
        $conversation = Conversation::create([
            'profile_one_id' => min($sara->id, $ali->id),
            'profile_two_id' => max($sara->id, $ali->id),
        ]);

        $lines = [
            [$sara, 'مرحباً، عندي تسريب مي تحت المجلى. هل تستطيع المجيء اليوم؟'],
            [$ali, 'أهلاً سارة، نعم بعد الساعة 5 مساءً.'],
            [$sara, 'ممتاز، شكراً لك.'],
            [$ali, 'العفو، أرسلي لي الموقع من فضلك.'],
        ];
        foreach ($lines as $number => [$from, $body]) {
            $message = new Message(['body' => $body]);
            $message->conversation_id = $conversation->id;
            $message->sender_profile_id = $from->id;
            $message->created_at = now()->subMinutes(60 - $number * 10);
            // Everything is read except Ali's last message.
            $message->read_at = $number < count($lines) - 1 ? now()->subMinutes(55 - $number * 10) : null;
            $message->save();
        }
        $conversation->forceFill(['last_message_at' => now()->subMinutes(30)])->save();
    }

    private function saved(array $profiles): void
    {
        foreach (['demo_ali', 'demo_huda', 'demo_yousef'] as $username) {
            $profiles['demo_sara']->savedProfiles()->create(['saved_profile_id' => $profiles[$username]->id]);
        }
    }

    // One banned account (the admin sees it in Accounts; visitors never see its profile).
    private function banned(array $cities): void
    {
        $user = $this->user('demo_banned', 'demo_banned@demo.quasario.test');
        app(ProfileService::class)->create($user, [
            'display_name' => 'Spam Shop',
            'job_title_id' => JobTitle::where('name', 'كهربائي')->value('id'),
            'city_id' => $cities['دمشق']->id,
        ], active: true);
        $user->forceFill(['status' => User::STATUS_BANNED])->save();
    }

    // A simple picture (SVG = text, so PHP needs no GD) on the public disk. Returns its path.
    private function picture(string $folder, string $name, string $label, string $color, int $width, int $height): string
    {
        $size = (int) min($height * 0.45, $width / max(mb_strlen($label), 1) * 1.4);

        $gradient = $this->tag(
            'linearGradient',
            ['id' => 'g', 'x1' => 0, 'y1' => 0, 'x2' => 1, 'y2' => 1],
            $this->tag('stop', ['offset' => 0, 'stop-color' => $color])
                . $this->tag('stop', ['offset' => 1, 'stop-color' => '#1D2F6F'])
        );
        $svg = $this->tag('svg', [
            'xmlns' => 'http://www.w3.org/2000/svg',
            'width' => $width,
            'height' => $height,
            'viewBox' => "0 0 {$width} {$height}",
        ], $this->tag('defs', [], $gradient)
            . $this->tag('rect', ['width' => '100%', 'height' => '100%', 'fill' => 'url(#g)'])
            . $this->tag('text', [
                'x' => '50%',
                'y' => '50%',
                'dominant-baseline' => 'middle',
                'text-anchor' => 'middle',
                'font-family' => 'Arial, sans-serif',
                'font-size' => $size,
                'font-weight' => 'bold',
                'fill' => '#ffffff',
            ], htmlspecialchars($label, ENT_XML1)));

        $path = "{$folder}/{$name}.svg";
        Storage::disk('public')->put($path, $svg);

        return $path;
    }

    // One SVG tag: tag('rect', ['width' => 10]) or tag('text', [...], 'Hello').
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
