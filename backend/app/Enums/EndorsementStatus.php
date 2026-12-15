<?php

namespace App\Enums;

// Where a request for an endorsement is now (ERD endorsement_requests.status).
enum EndorsementStatus: string
{
    case Pending = 'pending';   // sent, waiting for the endorser
    case Accepted = 'accepted'; // the endorser wrote stars + a comment (an endorsement was made)
    case Rejected = 'rejected'; // the endorser said no
}
