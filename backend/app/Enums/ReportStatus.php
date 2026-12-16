<?php

namespace App\Enums;

// Where a report is now (ERD reports.status).
enum ReportStatus: string
{
    case Pending = 'pending';     // waiting for an admin
    case Resolved = 'resolved';   // an admin acted on it
    case Dismissed = 'dismissed'; // an admin found nothing wrong
}
