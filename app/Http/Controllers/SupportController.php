<?php

namespace App\Http\Controllers;

use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\Faq;
use App\Models\HealthReferral;
use App\Models\MeImpactEvent;
use App\Models\MenstrualProductCatalog;
use App\Models\ProductAndEmergencyRequest;
use App\Models\SponsorshipCampaign;
use App\Models\SupportTicket;
use App\Services\BroadPayLencoService;
use App\Services\PlatformGuardrailService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SupportController extends Controller
{
    /**
     * Display labels for partner categories, in directory order.
     *
     * @var array<string, string>
     */
    private const PARTNER_CATEGORY_LABELS = [
        'ngo' => 'NGOs',
        'clinic' => 'Clinics',
        'school' => 'Schools',
        'pharmacy' => 'Pharmacies',
        'youth_center' => 'Youth Centres',
        'safe_space' => 'Safe Spaces',
        'faith_based' => 'Faith-based Organisations',
        'community_group' => 'Community Groups',
        'other' => 'Other Organisations',
        'individual' => 'Individual Sponsors',
    ];

    public function index(Request $request): Response
    {
        $faqs = Faq::orderBy('sort_order')->get();
        $user = $request->user();

        $activeRequests = ProductAndEmergencyRequest::where('user_id', $user->id)
            ->with('hub')
            ->latest()
            ->get();

        $userReferrals = HealthReferral::where('user_id', $user->id)
            ->with('hub')
            ->latest()
            ->get();

        $userTickets = SupportTicket::where('user_id', $user->id)
            ->latest()
            ->get();

        $campaign = SponsorshipCampaign::where('active', true)->first();

        return Inertia::render('Support/Index', [
            'faqs' => $faqs,
            'activeRequests' => $activeRequests,
            'userReferrals' => $userReferrals,
            'userTickets' => $userTickets,
            'campaign' => $campaign,
            'partners' => $this->verifiedPartners(),
        ]);
    }

    /**
     * Full directory of admin-verified partners, grouped by category.
     */
    public function partnersView(): Response
    {
        $partners = collect($this->verifiedPartners());

        $categories = collect(self::PARTNER_CATEGORY_LABELS)
            ->map(fn (string $label, string $key) => [
                'key' => $key,
                'label' => $label,
                'partners' => $partners->where('category', $key)->values(),
            ])
            ->filter(fn (array $category) => $category['partners']->isNotEmpty())
            ->values();

        return Inertia::render('Support/Partners', [
            'categories' => $categories,
        ]);
    }

    /**
     * Admin-verified organisations and admin-approved individual sponsors.
     *
     * @return list<array{id: string, name: string, kind: string, category: string, category_label: string, logo_url: ?string, location: ?string, website_url: ?string, contact_phone: ?string, map_url: ?string, girls_supported: ?int}>
     */
    private function verifiedPartners(): array
    {
        $organisations = CommunityServiceHub::where('verification_status', 'verified')
            ->orderBy('organization_name')
            ->get(['id', 'organization_name', 'hub_type', 'province', 'district', 'logo_url', 'website_url', 'contact_phone'])
            ->map(function (CommunityServiceHub $hub) {
                $category = array_key_exists((string) $hub->hub_type, self::PARTNER_CATEGORY_LABELS) && $hub->hub_type !== 'individual'
                    ? $hub->hub_type
                    : 'other';

                return [
                    'id' => "org-{$hub->id}",
                    'name' => $hub->organization_name,
                    'kind' => 'organization',
                    'category' => $category,
                    'category_label' => self::PARTNER_CATEGORY_LABELS[$category],
                    'logo_url' => $hub->logo_url,
                    'location' => trim(($hub->district ? "{$hub->district}, " : '').($hub->province ?? 'Zambia')),
                    'website_url' => $hub->website_url,
                    'contact_phone' => $hub->contact_phone,
                    'map_url' => '/support/map?province='.urlencode((string) ($hub->province ?? '')),
                    'girls_supported' => null,
                ];
            });

        $individuals = Donation::fromNamedDonors()
            ->whereNotNull('listed_as_partner_at')
            ->orderBy('donor_name')
            ->get(['id', 'donor_name', 'girls_supported_count'])
            ->groupBy('donor_name')
            ->map(fn ($donations, string $donorName) => [
                'id' => 'person-'.$donations->first()->id,
                'name' => $donorName,
                'kind' => 'individual',
                'category' => 'individual',
                'category_label' => self::PARTNER_CATEGORY_LABELS['individual'],
                'logo_url' => null,
                'location' => null,
                'website_url' => null,
                'contact_phone' => null,
                'map_url' => null,
                'girls_supported' => (int) $donations->sum(fn (Donation $d) => $d->girls_supported_count ?? 0),
            ]);

        return $organisations->concat($individuals->values())->values()->all();
    }

    public function requestView(Request $request): Response
    {
        $user = $request->user();

        $hubs = CommunityServiceHub::where('verification_status', 'verified')
            ->where(function ($q) {
                $q->where('offers_free_pads', true)
                    ->orWhere('offers_emergency_kits', true);
            })
            ->get();

        // Location & Default Hub Intelligence: prioritize user's default hub or matching district/province
        $sortedHubs = $hubs->sortByDesc(function ($hub) use ($user) {
            if ($user && $user->default_hub_id === $hub->id) {
                return 30;
            }
            if ($user && $user->district && $user->district === $hub->district) {
                return 20;
            }
            if ($user && $user->province && $user->province === $hub->province) {
                return 10;
            }

            return 0;
        })->values();

        $isTier1 = $user && ($user->tierPolicy()['is_tier_1'] ?? false);
        $products = $isTier1
            ? collect([])
            : MenstrualProductCatalog::where('availability_status', 'available')->get();

        return Inertia::render('Support/RequestSupplies', [
            'hubs' => $sortedHubs,
            'defaultHubId' => $user?->default_hub_id ?: ($sortedHubs->first()?->id ?? ''),
            'products' => $products,
        ]);
    }

    public function storeRequest(Request $request)
    {
        $validated = $request->validate([
            'assigned_hub_id' => 'required|exists:community_service_hubs,id',
            'request_type' => 'required|in:emergency_kit,free_monthly_pack,affordable_order',
            'urgency' => 'required|in:immediate_emergency,within_24h,standard',
            'delivery_method' => 'required|in:hub_pickup,school_focal_point,discreet_community_drop',
            'discreet_location_notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();

        $distCheck = app(PlatformGuardrailService::class)
            ->evaluateSupplyDistribution($user, $validated['request_type']);
        if (! $distCheck['allowed']) {
            return back()->withErrors(['request_type' => $distCheck['warning']]);
        }

        // 21-day fair-use dignity quota check for free monthly packs
        if ($validated['request_type'] === 'free_monthly_pack') {
            $recentPack = ProductAndEmergencyRequest::where('user_id', $user->id)
                ->where('request_type', 'free_monthly_pack')
                ->where('created_at', '>=', now()->subDays(21))
                ->whereIn('status', ['submitted', 'approved', 'fulfilled'])
                ->first();

            if ($recentPack) {
                return back()->withErrors([
                    'request_type' => 'Monthly dignity quota reached: To ensure equitable distribution across Zambia, free monthly packs are limited to one per 21 days. If this is an urgent school emergency, please select Emergency Kit.',
                ]);
            }
        }

        $requestCode = 'MWEZI-REQ-'.strtoupper(Str::random(6));

        $req = ProductAndEmergencyRequest::create([
            'request_code' => $requestCode,
            'user_id' => $user->id,
            'assigned_hub_id' => $validated['assigned_hub_id'],
            'request_type' => $validated['request_type'],
            'urgency' => $validated['urgency'],
            'delivery_method' => $validated['delivery_method'],
            'discreet_location_notes' => $validated['discreet_location_notes'] ?? null,
            'status' => 'submitted',
        ]);

        // Record M&E Telemetry
        $hub = CommunityServiceHub::find($validated['assigned_hub_id']);
        MeImpactEvent::create([
            'event_type' => 'emergency_request_fulfilled',
            'province' => $hub ? $hub->province : 'Lusaka',
            'district' => $hub ? $hub->district : 'Lusaka',
            'anonymized_cohort' => 'Community-Request',
            'metadata' => [
                'type' => $validated['request_type'],
                'urgency' => $validated['urgency'],
            ],
            'created_at' => now(),
        ]);

        return redirect()->route('support.index')->with('success', "Request {$requestCode} submitted successfully! Your chosen hub has been notified.");
    }

    public function mapView(Request $request): Response
    {
        $province = (string) ($request->query('province') ?? '');
        $hubType = $request->query('hub_type');

        $query = CommunityServiceHub::where('verification_status', 'verified');

        if ($province !== '') {
            $query->where('province', $province);
        }
        if ($hubType) {
            $query->where('hub_type', $hubType);
        }

        $hubs = $query->get();

        return Inertia::render('Support/DirectoryMap', [
            'hubs' => $hubs,
            'selectedProvince' => $province,
            'selectedHubType' => $hubType,
        ]);
    }

    public function sponsorView(Request $request)
    {
        $user = $request->user();
        if ($user && ! ($user->tierPolicy()['can_view_sponsor_portal'] ?? true)) {
            return redirect()->route('dashboard')
                ->with('info', 'Sponsor a Girl financial tools are restricted to adult accounts (18+).');
        }

        $campaigns = SponsorshipCampaign::where('active', true)
            ->latest()
            ->get();

        $recentDonations = Donation::where('payment_status', 'completed')
            ->with(['campaign:id,title', 'targetHub:id,organization_name'])
            ->latest()
            ->take(8)
            ->get();

        $myDonations = $user
            ? Donation::where('donor_user_id', $user->id)->with(['campaign', 'targetHub'])->latest()->get()
            : [];

        $hubs = CommunityServiceHub::where('verification_status', 'verified')
            ->orderBy('organization_name')
            ->get([
                'id',
                'organization_name',
                'hub_type',
                'province',
                'district',
                'address',
                'google_maps_url',
                'latitude',
                'longitude',
                'contact_phone',
                'operating_hours',
            ]);

        $sponsorStats = [
            'total_donated_zmw' => (float) Donation::where('payment_status', 'completed')->sum('amount_zmw'),
            'girls_supported' => (int) Donation::where('payment_status', 'completed')->sum('girls_supported_count'),
            'completed_donations_count' => Donation::where('payment_status', 'completed')->count(),
            'materials_donated_count' => (int) Donation::where('payment_status', 'completed')->where('resource_category', 'materials')->sum('quantity'),
            'hubs_reached_count' => $hubs->count(),
            'my_total_zmw' => $user ? (float) Donation::where('donor_user_id', $user->id)->where('payment_status', 'completed')->sum('amount_zmw') : 0.0,
            'my_girls_supported' => $user ? (int) Donation::where('donor_user_id', $user->id)->where('payment_status', 'completed')->sum('girls_supported_count') : 0,
        ];

        return Inertia::render('Support/Sponsor', [
            'campaigns' => $campaigns,
            'campaign' => $campaigns->first(),
            'recentDonations' => $recentDonations,
            'myDonations' => $myDonations,
            'hubs' => $hubs,
            'sponsorStats' => $sponsorStats,
            'paymentResult' => session('payment_result'),
            'dropoffPledge' => session('dropoff_pledge'),
            'lencoPublicKey' => config('services.lenco.public_key'),
        ]);
    }

    public function storeDonation(Request $request, BroadPayLencoService $broadPayService)
    {
        $category = $request->input('resource_category', 'money');

        $rules = [
            'resource_category' => 'nullable|in:money,materials,other_resources',
            'campaign_id' => 'nullable|exists:sponsorship_campaigns,id',
            'donor_name' => 'nullable|string|max:100',
            'donor_email' => 'nullable|email',
            'donor_phone' => 'nullable|string|max:20',
            'target_hub_id' => 'nullable|exists:community_service_hubs,id',
        ];

        if ($category === 'money') {
            $rules = array_merge($rules, [
                'donation_type' => 'required|in:sponsor_a_girl_monthly,sponsor_a_girl_annual,emergency_kit_bundle,reusable_pad_pack,custom_amount',
                'amount_zmw' => 'required|numeric|min:10',
                'payment_method' => 'required|string|in:broadpay_momo,broadpay_card',
            ]);
        } else {
            $hasVerifiedHubs = CommunityServiceHub::where('verification_status', 'verified')->exists();
            $rules = array_merge($rules, [
                'item_description' => 'required|string|max:255',
                'quantity' => 'required|integer|min:1|max:100000',
                'unit' => 'required|string|max:50',
                'target_hub_id' => ($category === 'materials' && $hasVerifiedHubs ? 'required' : 'nullable').'|exists:community_service_hubs,id',
            ]);
        }

        $validated = $request->validate($rules);

        $user = $request->user();
        if ($user && ! $user->tierPolicy()['can_donate']) {
            abort(403, 'Direct sponsorships are restricted to adult accounts (18+).');
        }

        $campaign = ! empty($validated['campaign_id'])
            ? SponsorshipCampaign::where('id', $validated['campaign_id'])->where('active', true)->first()
            : SponsorshipCampaign::where('active', true)->latest()->first();

        $redirectRoute = $user ? 'support.sponsor' : 'public.sponsor';

        if ($category !== 'money') {
            $hub = ! empty($validated['target_hub_id'])
                ? CommunityServiceHub::find($validated['target_hub_id'])
                : null;

            $dropoffCode = 'MWZ-DROP-'.strtoupper(Str::random(6));
            $quantity = (int) $validated['quantity'];

            $donation = Donation::create([
                'campaign_id' => $campaign?->id,
                'donor_user_id' => $user?->id,
                'donor_name' => ($validated['donor_name'] ?? null) ?: ($user ? $user->name : 'Kind Supporter'),
                'donor_email' => ($validated['donor_email'] ?? null) ?: ($user ? $user->email : null),
                'donor_phone' => $validated['donor_phone'] ?? null,
                'donation_type' => $category === 'materials' ? 'reusable_pad_pack' : 'emergency_kit_bundle',
                'resource_category' => $category,
                'item_description' => $validated['item_description'],
                'quantity' => $quantity,
                'unit' => $validated['unit'],
                'amount_zmw' => 0,
                'girls_supported_count' => $category === 'materials' ? max(1, $quantity) : 1,
                'target_hub_id' => $hub?->id,
                'payment_reference' => 'ZMW-IN-KIND-'.strtoupper(Str::random(8)),
                'payment_method' => 'in_kind_dropoff',
                'payment_status' => 'pending',
                'dropoff_status' => 'awaiting_dropoff',
                'dropoff_code' => $dropoffCode,
                'allocated_count' => 0,
            ]);

            $dropoffPledge = [
                'id' => $donation->id,
                'dropoff_code' => $dropoffCode,
                'resource_category' => $category,
                'item_description' => $donation->item_description,
                'quantity' => $donation->quantity,
                'unit' => $donation->unit,
                'campaign_title' => $campaign?->title,
                'hub' => $hub ? [
                    'id' => $hub->id,
                    'organization_name' => $hub->organization_name,
                    'hub_type' => $hub->hub_type,
                    'province' => $hub->province,
                    'district' => $hub->district,
                    'address' => $hub->address,
                    'contact_phone' => $hub->contact_phone,
                    'operating_hours' => $hub->operating_hours,
                    'google_maps_url' => $hub->google_maps_url,
                    'latitude' => $hub->latitude,
                    'longitude' => $hub->longitude,
                ] : null,
            ];

            $hubLabel = $hub ? $hub->organization_name : 'your nearest verified Mwezi hub';

            return redirect()->route($redirectRoute)->with([
                'success' => "Drop-off pledge {$dropoffCode} registered! Deliver to {$hubLabel} so they can confirm receipt and sync your contribution.",
                'dropoff_pledge' => $dropoffPledge,
            ]);
        }

        // Calculate girls supported estimate based on amount
        // ~ZMW 150 supports 1 girl with reusable pad kit & hygiene supplies
        $girlsSupported = max(1, (int) floor($validated['amount_zmw'] / 150));

        $donation = Donation::create([
            'campaign_id' => $campaign?->id,
            'donor_user_id' => $user?->id,
            'donor_name' => ($validated['donor_name'] ?? null) ?: ($user ? $user->name : 'Kind Supporter'),
            'donor_email' => ($validated['donor_email'] ?? null) ?: ($user ? $user->email : null),
            'donor_phone' => $validated['donor_phone'] ?? null,
            'donation_type' => $validated['donation_type'],
            'resource_category' => 'money',
            'amount_zmw' => $validated['amount_zmw'],
            'girls_supported_count' => $girlsSupported,
            'target_hub_id' => $validated['target_hub_id'] ?? null,
            'payment_reference' => 'ZMW-SPON-'.strtoupper(Str::random(8)),
            'payment_method' => $validated['payment_method'],
            'payment_status' => 'pending',
            'allocated_count' => 0,
        ]);

        // Process through Lenco by BroadPay payment gateway
        $paymentResult = $broadPayService->initiatePayment($donation, [
            'phone' => $validated['donor_phone'] ?? null,
        ]);

        $msg = "Thank you deeply! Your sponsorship of ZMW {$validated['amount_zmw']} helps keep {$girlsSupported} schoolgirls learning with dignity. {$paymentResult['instruction']}";

        return redirect()->route($redirectRoute)->with([
            'success' => $msg,
            'payment_result' => $paymentResult,
        ]);
    }

    /**
     * Webhook Handler for BroadPay / Lenco Payment Gateway
     */
    public function handleBroadPayWebhook(Request $request, BroadPayLencoService $broadPayService)
    {
        $signature = $request->header('X-BroadPay-Signature') ?? $request->header('X-Lenco-Signature');
        $result = $broadPayService->handleWebhook($request->all(), $signature);

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Real-time Payment Status Checker (Polling for mobile USSD approval)
     */
    public function verifyDonationStatus(Request $request, string $reference, BroadPayLencoService $broadPayService)
    {
        $widgetRef = $request->query('lenco_reference');
        $status = $broadPayService->verifyPaymentStatus(
            $reference,
            is_string($widgetRef) && trim($widgetRef) !== '' ? trim($widgetRef) : null
        );

        return response()->json($status);
    }

    public function storeTicket(Request $request)
    {
        $validated = $request->validate([
            'subject' => 'required|string|max:200',
            'description' => 'required|string|max:2000',
            'channel' => 'required|in:live_chat,email_support,helpline_callback',
            'priority' => 'required|in:emergency,urgent,normal',
        ]);

        $user = $request->user();
        $guardrail = app(PlatformGuardrailService::class)
            ->evaluateContent($validated['subject']."\n".$validated['description'], 'support_ticket');
        if ($guardrail['status'] === 'blocked') {
            return back()->withErrors(['description' => $guardrail['reason']]);
        }

        $ticket = SupportTicket::create([
            'ticket_number' => 'TICK-'.strtoupper(Str::random(8)),
            'user_id' => $user->id,
            'subject' => $validated['subject'],
            'description' => $validated['description'],
            'channel' => $validated['channel'],
            'priority' => $validated['priority'],
            'status' => 'open',
        ]);

        return back()->with('success', "Support ticket {$ticket->ticket_number} created. Our safeguarding team will respond promptly.");
    }

    /**
     * Update an active pending product/emergency request.
     */
    public function updateRequest(Request $request, ProductAndEmergencyRequest $productRequest)
    {
        if ($productRequest->user_id !== $request->user()->id || $productRequest->status !== 'submitted') {
            abort(403, 'Only newly submitted requests can be modified.');
        }

        $validated = $request->validate([
            'assigned_hub_id' => 'required|exists:community_service_hubs,id',
            'request_type' => 'required|in:emergency_kit,free_monthly_pack,affordable_order',
            'urgency' => 'required|in:immediate_emergency,within_24h,standard',
            'delivery_method' => 'required|in:hub_pickup,school_focal_point,discreet_community_drop',
            'discreet_location_notes' => 'nullable|string|max:500',
        ]);

        $productRequest->update($validated);

        return back()->with('success', 'Supply request updated successfully.');
    }

    /**
     * Cancel or delete a supply request while submitted.
     */
    public function destroyRequest(Request $request, ProductAndEmergencyRequest $productRequest)
    {
        if ($productRequest->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(403);
        }

        if ($productRequest->status === 'submitted') {
            $productRequest->delete();

            return back()->with('success', 'Supply request cancelled and removed.');
        }

        $productRequest->update(['status' => 'cancelled']);

        return back()->with('success', 'Supply request marked as cancelled.');
    }

    /**
     * Create Clinical Referral Voucher.
     */
    public function storeReferral(Request $request)
    {
        $validated = $request->validate([
            'hub_id' => 'required|exists:community_service_hubs,id',
            'referral_reason_category' => 'required|in:severe_pain,irregular_bleeding,infection_concern,counseling_support,clinical_escalation_severe_symptoms',
            'notes' => 'nullable|string|max:500',
            'is_anonymous_voucher' => 'required|boolean',
        ]);

        $user = $request->user();
        $referral = HealthReferral::create([
            'user_id' => $user->id,
            'hub_id' => $validated['hub_id'],
            'referral_reason_category' => $validated['referral_reason_category'],
            'notes' => $validated['notes'] ?? 'Self-service clinical triage voucher',
            'status' => 'generated',
            'is_anonymous_voucher' => $validated['is_anonymous_voucher'],
        ]);

        $code = 'MWZ-CLINIC-'.str_pad($referral->id, 4, '0', STR_PAD_LEFT);

        return back()->with('success', "Referral voucher {$code} generated successfully.");
    }

    /**
     * Update Clinical Referral Voucher.
     */
    public function updateReferral(Request $request, HealthReferral $referral)
    {
        $user = $request->user();
        if ($referral->user_id !== $user->id && ! in_array($user->role, ['health_reviewer', 'admin'], true)) {
            abort(403);
        }

        $validated = $request->validate([
            'notes' => 'nullable|string|max:500',
            'status' => 'nullable|in:generated,appointment_requested,completed',
        ]);

        $referral->update($validated);

        return back()->with('success', 'Referral voucher updated.');
    }

    /**
     * Delete Clinical Referral Voucher.
     */
    public function destroyReferral(Request $request, HealthReferral $referral)
    {
        $user = $request->user();
        if ($referral->user_id !== $user->id && $user->role !== 'admin') {
            abort(403);
        }

        $referral->delete();

        return back()->with('success', 'Referral voucher removed.');
    }

    /**
     * Update Support Ticket.
     */
    public function updateTicket(Request $request, SupportTicket $ticket)
    {
        $user = $request->user();
        if ($ticket->user_id !== $user->id) {
            abort(403);
        }
        if ($ticket->status === 'resolved') {
            abort(403, 'Resolved tickets cannot be updated.');
        }

        $validated = $request->validate([
            'description' => 'required|string|max:2000',
            'priority' => 'nullable|in:emergency,urgent,normal',
        ]);

        $ticket->update($validated);

        return back()->with('success', 'Support ticket updated.');
    }

    /**
     * Close or Delete Support Ticket.
     */
    public function destroyTicket(Request $request, SupportTicket $ticket)
    {
        $user = $request->user();
        if ($ticket->user_id !== $user->id && $user->role !== 'admin') {
            abort(403);
        }

        $ticket->delete();

        return back()->with('success', 'Support ticket closed and deleted.');
    }

    /**
     * Update Donation Attribution (Donor Sponsor).
     */
    public function updateDonation(Request $request, Donation $donation)
    {
        $user = $request->user();
        if ($donation->donor_user_id !== $user->id) {
            abort(403);
        }

        $validated = $request->validate([
            'donor_name' => 'required|string|max:100',
            'donor_email' => 'nullable|email',
            'target_hub_id' => 'nullable|exists:community_service_hubs,id',
        ]);

        $donation->update($validated);

        return back()->with('success', 'Donation attribution updated.');
    }

    /**
     * Cancel / Delete Pending Donation (Donor Sponsor).
     */
    public function destroyDonation(Request $request, Donation $donation)
    {
        $user = $request->user();
        if ($donation->donor_user_id !== $user->id && $user->role !== 'admin') {
            abort(403);
        }

        if ($donation->payment_status === 'completed') {
            abort(403, 'Completed donations cannot be removed.');
        }

        $donation->delete();

        return back()->with('success', 'Pending donation pledge cancelled.');
    }
}
