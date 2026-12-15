<?php

namespace App\Enums;

// Where an invitation to a section is now (ERD section_invitations.status).
enum InvitationStatus: string
{
    case Pending = 'pending';   // sent, waiting for an answer
    case Accepted = 'accepted'; // the invited profile said yes (it became a member)
    case Rejected = 'rejected'; // the invited profile said no
}
