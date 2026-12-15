<?php

namespace App\Enums;

// The two kinds of section (ERD sections.type): "Our team" or "Contacts".
enum SectionType: string
{
    case Team = 'team';
    case Contacts = 'contacts';
}
