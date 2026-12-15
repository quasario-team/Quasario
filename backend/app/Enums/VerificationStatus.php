<?php

namespace App\Enums;

// Where a request for the Trust Mark is now (ERD verification_requests.status).
enum VerificationStatus: string
{
    case Pending = 'pending';   // sent, waiting for an admin
    case Accepted = 'accepted'; // an admin said yes: the profile is verified
    case Rejected = 'rejected'; // an admin said no: the profile can send a new request
}
