<?php

namespace App\Http\Controllers\Api\V1\Webhook;

use App\Http\Controllers\Controller;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class RazorpayWebhookController extends Controller
{
    public function handle(Request $request, RazorpayService $razorpay): JsonResponse
    {
        $signature = (string) $request->header('X-Razorpay-Signature', '');
        $rawBody = $request->getContent();

        try {
            $result = $razorpay->handleWebhook($rawBody, $signature, $request->all());
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 400);
        }

        return response()->json(['status' => 'ok', 'data' => $result]);
    }
}
