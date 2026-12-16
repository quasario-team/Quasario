<?php

namespace App\Enums;

// What a report is about (ERD reports.target_type).
enum ReportTarget: string
{
    case Profile = 'profile'; // a page of a service provider
    case Event = 'event';     // an event or an offer

    // The column of the reports table that keeps the id of this kind of content.
    public function column(): string
    {
        return match ($this) {
            self::Profile => 'profile_id',
            self::Event => 'event_id',
        };
    }
}
