<?php

namespace App\Http\Controllers;

use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\MenstrualProductCatalog;
use App\Models\PartnerCommunication;
use App\Models\PartnerMou;
use App\Models\ProductAndEmergencyRequest;
use App\Services\ReportExportService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class PartnerPortalController extends Controller
{
    protected function resolveHub(Request $request): ?CommunityServiceHub
    {
        $user = $request->user();
        if ($user->role === 'admin') {
            return CommunityServiceHub::first();
        }
        return CommunityServiceHub::where('manager_user_id', $user->id)->first();
    }

    /**
     * 1. HOME -> OVERVIEW (KPIs, Verification Status, Urgent Requests & Awaiting Drop-Offs)
     */
    public function overview(Request $request): Response
    {
        $hub = $this->resolveHub($request);

        $requests = $hub
            ? ProductAndEmergencyRequest::where('assigned_hub_id', $hub->id)
                ->with('user:id,name,phone')
                ->latest()
                ->get()
            : collect();

        $donations = $hub
            ? Donation::where('target_hub_id', $hub->id)
                ->whereIn('resource_category', ['materials', 'other_resources'])
                ->with('campaign:id,title')
                ->latest()
                ->get()
            : collect();

        $kpis = [
            'pending_requests' => $requests->whereIn('status', ['submitted', 'acknowledged', 'ready_for_pickup'])->count(),
            'fulfilled_requests' => $requests->where('status', 'fulfilled')->count(),
            'awaiting_dropoffs' => $donations->where('dropoff_status', 'awaiting_dropoff')->count(),
            'confirmed_dropoffs' => $donations->where('dropoff_status', 'confirmed')->count(),
            'free_pads_qty' => (int) ($hub?->free_pads_qty ?? 0),
            'emergency_kits_qty' => (int) ($hub?->emergency_kits_qty ?? 0),
            'reusable_pads_stock' => (int) ($hub?->current_reusable_pads_stock ?? 0),
            'free_pad_stock_level' => $hub?->free_pad_stock_level ?? 'out_of_stock',
            'emergency_kit_stock_level' => $hub?->emergency_kit_stock_level ?? 'out_of_stock',
        ];

        $urgentRequests = $requests
            ->where('status', '!=', 'fulfilled')
            ->sortByDesc(fn ($r) => $r->urgency === 'immediate_emergency' ? 2 : 1)
            ->take(4)
            ->values();

        $awaitingDropoffs = $donations
            ->where('dropoff_status', 'awaiting_dropoff')
            ->take(4)
            ->values();

        return Inertia::render('Portal/Partner/Overview', [
            'hub' => $hub,
            'kpis' => $kpis,
            'urgentRequests' => $urgentRequests,
            'awaitingDropoffs' => $awaitingDropoffs,
        ]);
    }

    /**
     * 2. SUPPLIES (Incoming Supply Requests + Physical Donor Drop-Off Confirmations)
     */
    public function supplies(Request $request): Response
    {
        $hub = $this->resolveHub($request);

        $requests = $hub
            ? ProductAndEmergencyRequest::where('assigned_hub_id', $hub->id)
                ->with('user:id,name,phone')
                ->latest()
                ->get()
            : collect();

        $incomingDonations = $hub
            ? Donation::where('target_hub_id', $hub->id)
                ->whereIn('resource_category', ['materials', 'other_resources'])
                ->with('campaign:id,title')
                ->orderByRaw("CASE WHEN dropoff_status = 'awaiting_dropoff' THEN 0 ELSE 1 END")
                ->latest()
                ->get()
            : collect();

        return Inertia::render('Portal/Partner/Supplies', [
            'hub' => $hub,
            'requests' => $requests,
            'incomingDonations' => $incomingDonations,
        ]);
    }

    /**
     * 3. STOCK (Live Hub Inventory Quantities + Affordable Product Catalog)
     */
    public function stock(Request $request): Response
    {
        $hub = $this->resolveHub($request);

        $catalogProducts = $hub
            ? MenstrualProductCatalog::where('hub_id', $hub->id)->latest()->get()
            : collect();

        return Inertia::render('Portal/Partner/Stock', [
            'hub' => $hub,
            'catalogProducts' => $catalogProducts,
        ]);
    }

    /**
     * 4. HUB (Organization Details, Active MOUs, Admin Comms & Hub Exports)
     */
    public function hub(Request $request): Response
    {
        $hub = $this->resolveHub($request);

        $mous = $hub
            ? PartnerMou::where('hub_id', $hub->id)->latest()->get()
            : collect();

        $communications = $hub
            ? PartnerCommunication::where('hub_id', $hub->id)
                ->with('author:id,name')
                ->latest('communicated_at')
                ->latest()
                ->get()
            : collect();

        return Inertia::render('Portal/Partner/Hub', [
            'hub' => $hub,
            'mous' => $mous,
            'communications' => $communications,
        ]);
    }

    /**
     * Export Hub Fulfillment or Drop-Off Report (PDF, CSV, XLSX)
     */
    public function exportReport(Request $request, string $type, ReportExportService $exporter): HttpResponse
    {
        $hub = $this->resolveHub($request);
        $format = strtolower((string) $request->query('format', 'pdf'));
        if (!in_array($format, ['pdf', 'csv', 'xlsx', 'excel'], true)) {
            $format = 'pdf';
        }

        $hubName = $hub?->organization_name ?? 'Support Organization';

        if ($type === 'dropoffs') {
            $title = "{$hubName} — Material Drop-Offs";
            $headers = ['Code', 'Category', 'Donor', 'Item', 'Qty', 'Unit', 'Status', 'Date'];
            $rows = $hub
                ? Donation::where('target_hub_id', $hub->id)
                    ->whereIn('resource_category', ['materials', 'other_resources'])
                    ->latest()
                    ->get()
                    ->map(fn ($d) => [
                        $d->dropoff_code ?: $d->payment_reference,
                        $d->resource_category,
                        $d->donor_name,
                        $d->item_description ?? '-',
                        $d->quantity ?? 1,
                        $d->unit ?? 'items',
                        $d->dropoff_status ?? $d->payment_status,
                        optional($d->created_at)->toDateString(),
                    ])->all()
                : [];
        } else {
            $title = "{$hubName} — Supply Fulfillments";
            $headers = ['Code', 'Type', 'Urgency', 'Delivery', 'Status', 'Date'];
            $rows = $hub
                ? ProductAndEmergencyRequest::where('assigned_hub_id', $hub->id)
                    ->latest()
                    ->get()
                    ->map(fn ($r) => [
                        $r->request_code,
                        str_replace('_', ' ', (string) $r->request_type),
                        str_replace('_', ' ', (string) $r->urgency),
                        str_replace('_', ' ', (string) $r->delivery_method),
                        str_replace('_', ' ', (string) $r->status),
                        optional($r->created_at)->toDateString(),
                    ])->all()
                : [];
        }

        return $exporter->export($title, "hub-{$type}", $headers, $rows, $format);
    }
}
