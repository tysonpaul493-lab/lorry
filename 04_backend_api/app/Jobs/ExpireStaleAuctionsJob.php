<?php

namespace App\Jobs;

use App\Models\Auction;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ExpireStaleAuctionsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        $expiredAuctions = Auction::where('status', 'live')
            ->where('ends_at', '<', now())
            ->with('loadRecord')
            ->get();

        foreach ($expiredAuctions as $auction) {
            $auction->update(['status' => 'closed']);
            if ($auction->loadRecord && $auction->loadRecord->status === 'bidding') {
                $auction->loadRecord->update(['status' => 'expired']);
            }
        }
    }
}
