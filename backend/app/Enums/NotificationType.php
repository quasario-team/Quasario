<?php

namespace App\Enums;

// The 21 kinds of notification of the design (ERD notifications.type).
// The value is what the database keeps and what the frontend receives.
enum NotificationType: string
{
    // Chat
    case NewMessage = 'new_message';

        // Endorsements
    case EndorsementRequest = 'endorsement_request';
    case EndorsementAccepted = 'endorsement_accepted';
    case EndorsementRejected = 'endorsement_rejected';
    case EndorsementDeleted = 'endorsement_deleted';

        // Sections (phase 4)
    case SectionInvitation = 'section_invitation';
    case SectionDeleted = 'section_deleted';
    case RemovedFromSection = 'removed_from_section';
    case InvitationAccepted = 'invitation_accepted';
    case InvitationRejected = 'invitation_rejected';
    case MemberLeft = 'member_left';

        // Verification badge and account
    case TrustMarkRevoked = 'trust_mark_revoked';
    case AccountBanned = 'account_banned';
    case AccountUnbanned = 'account_unbanned';
    case VerificationAccepted = 'verification_accepted';
    case VerificationRejected = 'verification_rejected';

        // Events
    case EventAccepted = 'event_accepted';
    case EventRejected = 'event_rejected';
    case EventDeleted = 'event_deleted';

        // Reports
    case ContentDeleted = 'content_deleted';
    case ReportDismissed = 'report_dismissed';
}
