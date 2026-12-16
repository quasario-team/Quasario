<?php

namespace App\Services\Push;

enum PushResult
{
    case Sent;
    case InvalidToken; // delete this device
    case Failed;       // keep the device, try again next time
}
