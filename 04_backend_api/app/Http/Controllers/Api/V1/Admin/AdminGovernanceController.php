<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\CmsContent;
use App\Models\Dispute;
use App\Models\Permission;
use App\Models\PricingRule;
use App\Models\Review;
use App\Models\Role;
use App\Models\RouteCatalog;
use App\Models\SupportTicket;
use App\Models\SystemSetting;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AdminGovernanceController extends Controller
{
    public function tickets(): JsonResponse
    {
        return response()->json(SupportTicket::with(['user', 'booking'])->latest('id')->paginate(25));
    }

    public function updateTicket(Request $request, SupportTicket $ticket, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:open,in_progress,resolved,closed'],
            'resolution_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $ticket->update([
            'status' => $validated['status'],
            'resolution_notes' => $validated['resolution_notes'] ?? $ticket->resolution_notes,
            'resolved_at' => in_array($validated['status'], ['resolved', 'closed'], true) ? now() : null,
        ]);

        $audit->log($request->user()->id, 'ticket.updated', 'SupportTicket', $ticket->id, null, $validated, $request);

        return response()->json(['message' => 'Ticket updated.', 'data' => $ticket]);
    }

    public function disputes(): JsonResponse
    {
        return response()->json(Dispute::with(['booking', 'raisedBy'])->latest('id')->paginate(25));
    }

    public function resolveDispute(Request $request, Dispute $dispute, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:under_review,resolved_customer,resolved_transporter,settled,dismissed'],
            'resolution_summary' => ['required', 'string', 'max:2000'],
        ]);

        $dispute->update([
            'status' => $validated['status'],
            'resolution_summary' => $validated['resolution_summary'],
            'resolved_by' => $request->user()->id,
            'resolved_at' => now(),
        ]);

        $audit->log($request->user()->id, 'dispute.resolved', 'Dispute', $dispute->id, null, $validated, $request);

        return response()->json(['message' => 'Dispute updated.', 'data' => $dispute]);
    }

    public function reviews(): JsonResponse
    {
        return response()->json(Review::with(['booking', 'reviewer', 'reviewee'])->latest('id')->paginate(25));
    }

    public function toggleReview(Review $review): JsonResponse
    {
        $review->update(['is_published' => ! $review->is_published]);

        return response()->json(['message' => 'Review visibility updated.', 'data' => $review]);
    }

    public function cmsList(): JsonResponse
    {
        return response()->json(['data' => CmsContent::orderBy('section_key')->orderBy('sort_order')->get()]);
    }

    public function cmsUpsert(Request $request, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'id' => ['nullable', 'integer'],
            'section_key' => ['required', 'string', 'max:80'],
            'title' => ['required', 'string', 'max:200'],
            'subtitle' => ['nullable', 'string', 'max:300'],
            'body' => ['required', 'string'],
            'is_published' => ['sometimes', 'boolean'],
        ]);

        $cms = CmsContent::updateOrCreate(
            ['id' => $validated['id'] ?? 0],
            [
                'section_key' => $validated['section_key'],
                'slug' => Str::slug($validated['section_key'] . '-' . $validated['title']) . '-' . Str::lower(Str::random(4)),
                'title' => $validated['title'],
                'subtitle' => $validated['subtitle'] ?? null,
                'body' => $validated['body'],
                'is_published' => (bool) ($validated['is_published'] ?? true),
            ]
        );

        $audit->log($request->user()->id, 'cms.upserted', 'CmsContent', $cms->id, null, $cms->toArray(), $request);

        return response()->json(['message' => 'CMS block saved.', 'data' => $cms], 201);
    }

    public function pricingRules(): JsonResponse
    {
        return response()->json(['data' => PricingRule::with('vehicleType')->latest('id')->get()]);
    }

    public function storePricingRule(Request $request, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'vehicle_type_id' => ['required', 'integer', 'exists:vehicle_types,id'],
            'origin_city' => ['nullable', 'string', 'max:100'],
            'destination_city' => ['nullable', 'string', 'max:100'],
            'base_rate' => ['required', 'numeric', 'min:500'],
            'per_km_rate' => ['required', 'numeric', 'min:5'],
            'fuel_surcharge_percent' => ['sometimes', 'numeric', 'min:0', 'max:50'],
            'return_load_discount_percent' => ['sometimes', 'numeric', 'min:0', 'max:50'],
            'gst_percent' => ['sometimes', 'numeric', 'min:0', 'max:28'],
        ]);

        $rule = PricingRule::create($validated);
        $audit->log($request->user()->id, 'pricing_rule.created', 'PricingRule', $rule->id, null, $rule->toArray(), $request);

        return response()->json(['message' => 'Pricing rule added.', 'data' => $rule->load('vehicleType')], 201);
    }

    public function routes(): JsonResponse
    {
        return response()->json(['data' => RouteCatalog::orderByDesc('historical_trips_count')->get()]);
    }

    public function storeRoute(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'origin_city' => ['required', 'string', 'max:100'],
            'origin_state' => ['required', 'string', 'max:100'],
            'origin_lat' => ['required', 'numeric'],
            'origin_lng' => ['required', 'numeric'],
            'destination_city' => ['required', 'string', 'max:100'],
            'destination_state' => ['required', 'string', 'max:100'],
            'destination_lat' => ['required', 'numeric'],
            'destination_lng' => ['required', 'numeric'],
            'distance_km' => ['required', 'numeric', 'min:10'],
            'estimated_transit_hours' => ['required', 'integer', 'min:1'],
            'demand_level' => ['sometimes', 'in:normal,high,peak'],
        ]);

        $route = RouteCatalog::updateOrCreate(
            ['origin_city' => $validated['origin_city'], 'destination_city' => $validated['destination_city']],
            $validated
        );

        return response()->json(['message' => 'Route corridor saved.', 'data' => $route], 201);
    }

    public function rolesAndPermissions(): JsonResponse
    {
        return response()->json([
            'data' => [
                'roles' => Role::with('permissions')->get(),
                'permissions' => Permission::orderBy('module')->get(),
            ],
        ]);
    }

    public function syncRolePermissions(Request $request, Role $role, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'permission_ids' => ['required', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);

        $role->permissions()->sync($validated['permission_ids']);
        $audit->log($request->user()->id, 'role.permissions_updated', 'Role', $role->id, null, $validated, $request);

        return response()->json(['message' => 'Role permissions updated.', 'data' => $role->load('permissions')]);
    }

    public function auditLogs(): JsonResponse
    {
        return response()->json(AuditLog::with('actor:id,name,email,primary_role')->latest('id')->paginate(40));
    }

    public function settings(): JsonResponse
    {
        return response()->json(['data' => SystemSetting::all()]);
    }

    public function updateSettings(Request $request, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'settings' => ['required', 'array'],
            'settings.*.setting_key' => ['required', 'string'],
            'settings.*.setting_value' => ['required', 'string'],
        ]);

        foreach ($validated['settings'] as $item) {
            SystemSetting::where('setting_key', $item['setting_key'])->update([
                'setting_value' => $item['setting_value'],
                'updated_by' => $request->user()->id,
                'updated_at' => now(),
            ]);
        }

        $audit->log($request->user()->id, 'settings.updated', 'SystemSetting', null, null, $validated, $request);

        return response()->json(['message' => 'System settings saved.', 'data' => SystemSetting::all()]);
    }
}
