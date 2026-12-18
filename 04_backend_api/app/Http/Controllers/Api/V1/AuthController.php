<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\RegisterBusinessRequest;
use App\Http\Requests\RequestOtpRequest;
use App\Http\Requests\VerifyOtpRequest;
use App\Models\BusinessProfile;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\Role;
use App\Models\Transporter;
use App\Models\User;
use App\Services\AuditService;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Throwable;

class AuthController extends Controller
{
    public function requestOtp(RequestOtpRequest $request, OtpService $otpService): JsonResponse
    {
        $data = $otpService->requestOtp(
            $request->validated('phone'),
            $request->validated('role_hint', 'customer')
        );

        return response()->json([
            'message' => 'OTP dispatched successfully.',
            'data' => $data,
        ]);
    }

    public function verifyOtp(VerifyOtpRequest $request, OtpService $otpService, AuditService $audit): JsonResponse
    {
        $validated = $request->validated();

        try {
            $otpRecord = $otpService->verifyOtp($validated['phone'], $validated['otp']);
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $phone = $otpRecord->phone;
        $requestedRole = $validated['role'] ?? $otpRecord->role_hint ?? 'customer';

        $user = DB::transaction(function () use ($phone, $requestedRole, $validated) {
            $user = User::where('phone', $phone)->first();

            if (! $user) {
                $user = User::create([
                    'uuid' => (string) Str::uuid(),
                    'name' => $validated['name'] ?? ucfirst($requestedRole) . ' ' . substr($phone, -4),
                    'phone' => $phone,
                    'primary_role' => $requestedRole,
                    'status' => 'active',
                    'phone_verified_at' => now(),
                ]);

                $role = Role::where('slug', $requestedRole)->first();
                if ($role) {
                    $user->roles()->syncWithoutDetaching([$role->id]);
                }

                $this->ensureRoleEntity($user, $requestedRole);
            } else {
                if ($user->primary_role !== $requestedRole && in_array($requestedRole, ['customer', 'transporter'], true)) {
                    // Preserve existing role isolation: only grant explicit requested role if already assigned
                    if (! $user->hasRole($requestedRole)) {
                        abort(403, sprintf('This phone number is registered as %s and cannot switch to %s without admin authorization.', $user->primary_role, $requestedRole));
                    }
                }
                $user->update([
                    'phone_verified_at' => $user->phone_verified_at ?? now(),
                    'last_login_at' => now(),
                ]);
            }

            return $user;
        });

        $token = $user->createToken($validated['device_name'] ?? 'mobile-app')->plainTextToken;
        $audit->log($user->id, 'auth.otp_login', 'User', $user->id, null, ['role' => $user->primary_role], $request);

        return response()->json([
            'message' => 'Authenticated successfully.',
            'data' => [
                'token' => $token,
                'user' => $this->serializeUser($user),
            ],
        ]);
    }

    public function adminLogin(Request $request, AuditService $audit): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! $user->password || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'Invalid email or password.'], 401);
        }

        if (! $user->hasAnyRole(['admin', 'ops_manager', 'finance_admin'])) {
            return response()->json(['message' => 'Forbidden: administrative role required.'], 403);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('admin-dashboard')->plainTextToken;

        $audit->log($user->id, 'auth.admin_login', 'User', $user->id, null, null, $request);

        return response()->json([
            'message' => 'Admin login successful.',
            'data' => [
                'token' => $token,
                'user' => $this->serializeUser($user),
            ],
        ]);
    }

    public function registerBusiness(RegisterBusinessRequest $request, AuditService $audit): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (! $user->hasRole($data['role'])) {
            return response()->json([
                'message' => 'Forbidden: cannot register business profile for unauthorized role.',
            ], 403);
        }

        $profile = DB::transaction(function () use ($user, $data) {
            $profile = BusinessProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'legal_name' => $data['legal_name'],
                    'trade_name' => $data['trade_name'] ?? $data['legal_name'],
                    'gstin' => strtoupper($data['gstin']),
                    'pan' => isset($data['pan']) ? strtoupper($data['pan']) : substr(strtoupper($data['gstin']), 2, 10),
                    'business_type' => $data['business_type'],
                    'address_line1' => $data['address_line1'],
                    'city' => $data['city'],
                    'state' => $data['state'],
                    'pincode' => $data['pincode'],
                    'gst_verification_status' => 'pending',
                ]
            );

            $user->update(['name' => $data['trade_name'] ?? $data['legal_name']]);

            if ($data['role'] === 'customer') {
                Customer::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'business_profile_id' => $profile->id,
                        'company_name' => $data['legal_name'],
                        'kyc_status' => 'pending',
                    ]
                );
            } else {
                Transporter::updateOrCreate(
                    ['user_id' => $user->id],
                    [
                        'business_profile_id' => $profile->id,
                        'company_name' => $data['legal_name'],
                        'bank_account_name' => $data['bank_account_name'] ?? null,
                        'bank_account_number' => $data['bank_account_number'] ?? null,
                        'bank_ifsc' => $data['bank_ifsc'] ?? null,
                        'upi_id' => $data['upi_id'] ?? null,
                        'verification_status' => 'pending',
                    ]
                );
            }

            return $profile;
        });

        $audit->log($user->id, 'business.registered', 'BusinessProfile', $profile->id, null, ['gstin' => $profile->gstin], $request);

        return response()->json([
            'message' => 'Business and GST details submitted for verification.',
            'data' => [
                'business_profile' => $profile,
                'user' => $this->serializeUser($user->fresh()),
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $this->serializeUser($request->user()),
        ]);
    }

    public function updateFcmToken(Request $request): JsonResponse
    {
        $validated = $request->validate(['fcm_token' => ['required', 'string', 'max:500']]);
        $request->user()->update(['fcm_token' => $validated['fcm_token']]);

        return response()->json(['message' => 'FCM device token registered.']);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    protected function ensureRoleEntity(User $user, string $role): void
    {
        if ($role === 'customer') {
            Customer::firstOrCreate(
                ['user_id' => $user->id],
                ['company_name' => $user->name, 'kyc_status' => 'pending']
            );
        } elseif ($role === 'transporter') {
            Transporter::firstOrCreate(
                ['user_id' => $user->id],
                ['company_name' => $user->name, 'verification_status' => 'pending']
            );
        } elseif ($role === 'driver') {
            Driver::firstOrCreate(
                ['user_id' => $user->id],
                [
                    'full_name' => $user->name,
                    'phone' => $user->phone,
                    'license_number' => 'PEND-' . $user->id . '-' . strtoupper(Str::random(5)),
                    'license_expiry' => now()->addYears(3)->toDateString(),
                    'availability_status' => 'available',
                ]
            );
        }
    }

    protected function serializeUser(User $user): array
    {
        $user->loadMissing(['roles.permissions', 'businessProfile', 'customer', 'transporter', 'driver']);

        return [
            'id' => $user->id,
            'uuid' => $user->uuid,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'primary_role' => $user->primary_role,
            'status' => $user->status,
            'roles' => $user->roles->pluck('slug')->values()->all(),
            'permissions' => $user->allPermissionSlugs(),
            'business_profile' => $user->businessProfile,
            'customer' => $user->customer,
            'transporter' => $user->transporter,
            'driver' => $user->driver,
        ];
    }
}
