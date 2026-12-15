<?php

namespace App\Exceptions;

use RuntimeException;

/** Thrown when the payment provider for student payouts is not connected. */
class PayoutUnavailableException extends RuntimeException
{
}
