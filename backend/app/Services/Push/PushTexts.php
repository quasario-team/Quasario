<?php

namespace App\Services\Push;

use App\Enums\NotificationType;

// The sentence and the page of each push notification, in Arabic and English.
// The same sentences and links as front/src/lib/notificationTexts.js.
class PushTexts
{
    public static function title(string $locale): string
    {
        return 'Quasario';
    }

    public static function body(NotificationType $type, array $data, string $locale): string
    {
        $ar = $locale === 'ar';
        $actor = (string) ($data['actor_name'] ?? '');
        $section = (string) ($data['section_name'] ?? '');
        $event = (string) ($data['event_name'] ?? '');
        $target = (string) ($data['target_name'] ?? '');

        return match ($type) {
            NotificationType::NewMessage => $ar ? "أرسل لك {$actor} رسالة." : "{$actor} sent you a message.",
            NotificationType::SectionInvitation => $ar ? "دعاك {$actor} إلى القسم «{$section}»." : "{$actor} invited you to the section \"{$section}\".",
            NotificationType::InvitationAccepted => $ar ? "انضم {$actor} إلى قسمك «{$section}»." : "{$actor} joined your section \"{$section}\".",
            NotificationType::InvitationRejected => $ar ? "رفض {$actor} الانضمام إلى قسمك «{$section}»." : "{$actor} said no to your section \"{$section}\".",
            NotificationType::MemberLeft => $ar ? "غادر {$actor} قسمك «{$section}»." : "{$actor} left your section \"{$section}\".",
            NotificationType::RemovedFromSection => $ar ? "أزالك {$actor} من القسم «{$section}»." : "{$actor} removed you from the section \"{$section}\".",
            NotificationType::SectionDeleted => $ar ? "حذف {$actor} القسم «{$section}»." : "{$actor} deleted the section \"{$section}\".",
            NotificationType::EndorsementRequest => $ar ? "طلب منك {$actor} تزكية عمله." : "{$actor} asked you to endorse their work.",
            NotificationType::EndorsementAccepted => $ar
                ? "زكّى {$actor} عملك بـ " . (int) ($data['rating'] ?? 0) . ' نجوم.'
                : "{$actor} endorsed your work with " . (int) ($data['rating'] ?? 0) . ' star' . ((int) ($data['rating'] ?? 0) > 1 ? 's' : '') . '.',
            NotificationType::EndorsementRejected => $ar ? "رفض {$actor} طلب التزكية." : "{$actor} said no to your endorsement request.",
            NotificationType::EndorsementDeleted => $ar ? "أزال {$actor} تزكيتك من صفحته." : "{$actor} removed your endorsement from their page.",
            NotificationType::VerificationAccepted => $ar
                ? 'ملفك موثّق. يرى الناس الآن شارة الثقة بجانب اسمك.'
                : 'Your profile is verified. People now see the Trust Mark next to your name.',
            NotificationType::VerificationRejected => $ar
                ? 'لم يُقبل طلب التوثيق. يمكنك إرسال صورة جديدة.'
                : 'Your verification request was not accepted. You can send a new photo.',
            NotificationType::EventAccepted => $ar ? "قُبلت فعاليتك «{$event}». يستطيع الجميع رؤيتها الآن." : "Your event \"{$event}\" was accepted. Everyone can see it now.",
            NotificationType::EventRejected => $ar ? "لم تُقبل فعاليتك «{$event}». يمكنك تعديلها وإرسالها من جديد." : "Your event \"{$event}\" was not accepted. You can edit it and send it again.",
            NotificationType::EventDeleted => $ar ? "حذف المشرف فعاليتك «{$event}»." : "An admin deleted your event \"{$event}\".",
            NotificationType::TrustMarkRevoked => $ar
                ? 'سحب المشرف شارة الثقة من ملفك. يمكنك إرسال صورة هوية جديدة.'
                : 'An admin withdrew the Trust Mark of your profile. You can send a new ID photo.',
            NotificationType::AccountBanned => $ar ? 'تم حظر حسابك.' : 'Your account was banned.',
            NotificationType::AccountUnbanned => $ar ? 'عاد حسابك نشطاً.' : 'Your account is active again.',
            NotificationType::ContentDeleted => ($data['target_type'] ?? '') === 'post'
                ? ($ar ? "حذف المشرف منشوراً من فعاليتك «{$target}» لأنه يخالف القواعد." : "An admin deleted a post of your event \"{$target}\" because it broke the rules.")
                : ($ar ? "حذف المشرف محتواك «{$target}» لأنه يخالف القواعد." : "An admin deleted your content \"{$target}\" because it broke the rules."),
            NotificationType::ReportDismissed => $ar
                ? "راجع المشرف بلاغك عن «{$target}» ولم يجد فيه ما يخالف القواعد."
                : "An admin checked your report about \"{$target}\" and found nothing against the rules.",
        };
    }

    // The page that opens on click ("/" when the notification has no page).
    public static function link(NotificationType $type, array $data): string
    {
        return match ($type) {
            NotificationType::NewMessage => '/messages/' . ($data['conversation_id'] ?? ''),
            NotificationType::SectionInvitation => '/sections/requests',
            NotificationType::InvitationAccepted,
            NotificationType::InvitationRejected,
            NotificationType::MemberLeft,
            NotificationType::RemovedFromSection,
            NotificationType::EndorsementDeleted => '/p/' . ($data['actor_profile_id'] ?? ''),
            NotificationType::EndorsementRequest,
            NotificationType::EndorsementAccepted,
            NotificationType::EndorsementRejected => '/endorsements/requests/' . ($data['request_id'] ?? ''),
            NotificationType::VerificationAccepted,
            NotificationType::VerificationRejected,
            NotificationType::TrustMarkRevoked => '/verification',
            NotificationType::EventAccepted => '/events/' . ($data['event_id'] ?? ''),
            NotificationType::EventRejected => '/my-events',
            NotificationType::ContentDeleted => ($data['target_type'] ?? '') === 'post' ? '/my-events' : '/notifications',
            default => '/notifications',
        };
    }
}
