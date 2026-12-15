<?php

namespace App\Enums;

// Where an event is now (ERD events.status).
enum EventStatus: string
{
    case Pending = 'pending';   // new or changed, waiting for an admin
    case Accepted = 'accepted'; // public: visitors can see it
    case Rejected = 'rejected'; // an admin said no: only the owner sees it
}
