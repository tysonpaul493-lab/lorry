<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\EwaybillRecord;
use App\Models\LorryReceipt;
use App\Models\ProofOfDelivery;
use App\Models\Settlement;
use App\Models\ShipmentDocument;
use App\Models\SystemSetting;
use App\Models\TripAssignment;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DocumentComplianceService
{
    public function storageDisk(): string
    {
        $s3Bucket = (string) config('filesystems.disks.s3.bucket');

        return $s3Bucket !== '' && config('filesystems.default') === 's3' ? 's3' : 'public';
    }

    public function generateLorryReceiptForBooking(Booking $booking, TripAssignment $assignment, int $actorUserId): LorryReceipt
    {
        $existing = LorryReceipt::where('booking_id', $booking->id)->first();
        if ($existing) {
            return $existing;
        }

        $booking->loadMissing(['loadRecord', 'customer.businessProfile', 'transporter.businessProfile']);
        $assignment->loadMissing('vehicle');

        $lrNumber = 'LR-' . now()->format('ymd') . '-' . str_pad((string) $booking->id, 5, '0', STR_PAD_LEFT);

        $lr = LorryReceipt::create([
            'lr_number' => $lrNumber,
            'booking_id' => $booking->id,
            'consignor_name' => $booking->customer->company_name,
            'consignor_gstin' => $booking->customer->businessProfile?->gstin,
            'consignee_name' => $booking->loadRecord->drop_city . ' Consignee',
            'consignee_gstin' => null,
            'vehicle_registration' => $assignment->vehicle->registration_number,
            'origin_city' => $booking->loadRecord->pickup_city,
            'destination_city' => $booking->loadRecord->drop_city,
            'cargo_description' => $booking->loadRecord->cargo_type,
            'weight_tonnes' => $booking->loadRecord->cargo_weight_tonnes,
            'freight_charge' => $booking->base_freight_amount,
            'payment_basis' => 'paid',
            'issued_at' => now(),
        ]);

        ShipmentDocument::create([
            'booking_id' => $booking->id,
            'document_type' => 'lr',
            'title' => 'Lorry Receipt ' . $lrNumber,
            'file_path' => 'documents/lr/' . $lrNumber . '.json',
            'storage_disk' => $this->storageDisk(),
            'uploaded_by' => $actorUserId,
            'created_at' => now(),
        ]);

        Storage::disk($this->storageDisk())->put(
            'documents/lr/' . $lrNumber . '.json',
            json_encode($lr->toArray(), JSON_PRETTY_PRINT)
        );

        return $lr;
    }

    public function registerEwayBill(Booking $booking, array $data, int $userId): EwaybillRecord
    {
        $record = EwaybillRecord::create([
            'booking_id' => $booking->id,
            'eway_bill_number' => $data['eway_bill_number'],
            'generated_by_gstin' => $data['generated_by_gstin'] ?? $booking->customer?->businessProfile?->gstin,
            'part_b_vehicle_number' => $data['part_b_vehicle_number'] ?? $booking->activeAssignment?->vehicle?->registration_number,
            'invoice_value' => $data['invoice_value'] ?? $booking->loadRecord?->cargo_value,
            'valid_from' => $data['valid_from'] ?? now(),
            'valid_until' => $data['valid_until'] ?? now()->addDays(5),
            'status' => 'active',
            'raw_payload' => $data,
        ]);

        ShipmentDocument::create([
            'booking_id' => $booking->id,
            'document_type' => 'eway_bill',
            'title' => 'E-Way Bill ' . $record->eway_bill_number,
            'file_path' => 'documents/eway/' . $record->eway_bill_number . '.json',
            'storage_disk' => $this->storageDisk(),
            'uploaded_by' => $userId,
            'created_at' => now(),
        ]);

        return $record;
    }

    public function submitPod(
        TripAssignment $assignment,
        array $payload,
        ?UploadedFile $podPhoto,
        ?UploadedFile $signatureFile,
        int $driverUserId,
    ): ProofOfDelivery {
        return DB::transaction(function () use ($assignment, $payload, $podPhoto, $signatureFile, $driverUserId) {
            $disk = $this->storageDisk();
            $booking = $assignment->booking;

            $photoPath = $podPhoto
                ? $podPhoto->store("documents/pod/{$booking->id}", $disk)
                : ($payload['pod_photo_path'] ?? "documents/pod/{$booking->id}/pod_capture.jpg");

            $sigPath = $signatureFile
                ? $signatureFile->store("documents/pod/{$booking->id}", $disk)
                : ($payload['signature_path'] ?? "documents/pod/{$booking->id}/signature.png");

            if (! empty($payload['signature_base64']) && ! $signatureFile) {
                $raw = base64_decode(preg_replace('/^data:image\/\w+;base64,/', '', $payload['signature_base64']));
                if ($raw !== false) {
                    $sigPath = "documents/pod/{$booking->id}/signature_" . Str::random(6) . '.png';
                    Storage::disk($disk)->put($sigPath, $raw);
                }
            }

            $pod = ProofOfDelivery::updateOrCreate(
                ['booking_id' => $booking->id],
                [
                    'trip_assignment_id' => $assignment->id,
                    'driver_id' => $assignment->driver_id,
                    'receiver_name' => $payload['receiver_name'],
                    'receiver_phone' => $payload['receiver_phone'],
                    'pod_photo_path' => $photoPath,
                    'signature_path' => $sigPath,
                    'storage_disk' => $disk,
                    'delivered_lat' => $payload['delivered_lat'] ?? null,
                    'delivered_lng' => $payload['delivered_lng'] ?? null,
                    'damage_reported' => (bool) ($payload['damage_reported'] ?? false),
                    'remarks' => $payload['remarks'] ?? null,
                    'verification_status' => 'pending',
                    'submitted_at' => now(),
                ]
            );

            ShipmentDocument::updateOrCreate(
                ['booking_id' => $booking->id, 'document_type' => 'pod'],
                [
                    'title' => 'Proof of Delivery — ' . $booking->booking_number,
                    'file_path' => $photoPath,
                    'storage_disk' => $disk,
                    'uploaded_by' => $driverUserId,
                    'created_at' => now(),
                ]
            );

            $assignment->update([
                'current_stage' => 'delivered',
                'delivered_at' => now(),
            ]);

            $booking->update([
                'status' => 'delivered',
                'completed_at' => now(),
            ]);

            if ($booking->transporter_id) {
                $commission = $booking->commission;
                $netPayable = $commission
                    ? $commission->net_transporter_payable
                    : round($booking->base_freight_amount * (1 - ((float) SystemSetting::getValue('platform_commission_percent', 6.5) / 100)), 2);

                Settlement::firstOrCreate(
                    ['booking_id' => $booking->id],
                    [
                        'settlement_number' => 'SET-' . now()->format('ymd') . '-' . str_pad((string) $booking->id, 5, '0', STR_PAD_LEFT),
                        'transporter_id' => $booking->transporter_id,
                        'gross_payable' => $netPayable,
                        'deductions' => 0,
                        'net_amount' => $netPayable,
                        'status' => 'pending_pod',
                    ]
                );
            }

            return $pod;
        });
    }
}
