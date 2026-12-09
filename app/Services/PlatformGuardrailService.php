<?php

namespace App\Services;

use App\Models\HouseRule;
use App\Models\ProductAndEmergencyRequest;
use App\Models\User;
use Illuminate\Support\Facades\Schema;

class PlatformGuardrailService
{
    /**
     * Ensure baseline platform house rules exist so guardrails are never empty.
     */
    public function ensureDefaultRules(): void
    {
        if (!Schema::hasTable('house_rules')) {
            return;
        }

        if (HouseRule::exists()) {
            return;
        }

        $defaults = [
            [
                'category' => 'app',
                'title' => 'Dignity, Non-Shaming & Privacy First',
                'body' => 'Mwezi is a stigma-free menstrual health space. Never share another person\'s cycle data, private messages, phone number, or location without explicit consent.',
                'sort_order' => 1,
            ],
            [
                'category' => 'community',
                'title' => 'Zero Bullying, Harassment or Unverified Medical Claims',
                'body' => 'Be respectful in all posts and replies. Never shame anyone for menstruation, advertise unproven cures, or request money or personal contact details from minors.',
                'sort_order' => 2,
            ],
            [
                'category' => 'distribution',
                'title' => 'Fair & Verified Supply Distribution',
                'body' => 'Emergency sanitary kits and free monthly pads must be issued at zero cost to girls and families in need, with accurate live stock updates logged at the hub.',
                'sort_order' => 3,
            ],
            [
                'category' => 'report_desk',
                'title' => 'Immediate Safeguarding & Clinical Escalation',
                'body' => 'Any disclosure of abuse, self-harm, coercion, or acute medical distress must be escalated promptly to verified safeguarding leads or emergency care.',
                'sort_order' => 4,
            ],
        ];

        foreach ($defaults as $rule) {
            HouseRule::create(array_merge($rule, ['is_active' => true]));
        }
    }

    /**
     * Fetch active rules grouped or filtered by category.
     */
    public function getActiveRules(?array $categories = null): array
    {
        $this->ensureDefaultRules();

        if (!Schema::hasTable('house_rules')) {
            return [];
        }

        $query = HouseRule::where('is_active', true)->orderBy('sort_order')->orderBy('id');
        if ($categories) {
            $query->whereIn('category', $categories);
        }

        return $query->get(['id', 'category', 'title', 'body', 'sort_order'])->toArray();
    }

    /**
     * Compile active house rules into concise AI system prompt directives for Luna AI.
     */
    public function getPromptDirectives(): string
    {
        $rules = $this->getActiveRules();
        if (empty($rules)) {
            return '';
        }

        $lines = array_map(
            fn (array $r) => sprintf('- [%s] %s: %s', strtoupper($r['category']), $r['title'], $r['body']),
            $rules
        );

        return "ACTIVE MWEZI HOUSE RULES & SAFEGUARDING GUARDRAILS:\n" . implode("\n", $lines);
    }

    /**
     * Evaluate user-generated text (Community posts/comments, Family Connect messages, Support tickets)
     * against active Mwezi House Rules and safeguarding boundaries.
     *
     * @return array{status: 'approved'|'flagged'|'blocked', reason: ?string, matched_rule: ?string}
     */
    public function evaluateContent(string $text, string $surface = 'community'): array
    {
        $normalized = mb_strtolower(trim($text));
        $rules = $this->getActiveRules(['app', 'community', 'report_desk']);

        // Hard blocks: abuse solicitation, hate slurs, exploitation, or spam scams targeting minors
        $blockedPatterns = [
            '/\b(send\s+nudes|sugar\s*daddy|sell\s+your\s+body|send\s+money\s+for\s+pads)\b/i' => 'Safety policy breach: solicitation or exploitation is strictly prohibited.',
            '/\b(kill\s+yourself|you\s+should\s+die|worthless\s+slut|dirty\s+whore)\b/i' => 'Community safety breach: harassment or abusive language violates Mwezi House Rules.',
        ];

        foreach ($blockedPatterns as $pattern => $reason) {
            if (preg_match($pattern, $normalized)) {
                return [
                    'status' => 'blocked',
                    'reason' => $reason,
                    'matched_rule' => $rules[1]['title'] ?? 'Zero Bullying, Harassment or Solicitation',
                ];
            }
        }

        // Soft flags: safeguarding distress, potential scam links, or unverified herbal cures for review
        $flagPatterns = [
            '/\b(bleach|drink\s+detergent|insert\s+herbs|magic\s+cure\s+for\s+periods)\b/i' => 'Flagged for medical safety review against verified Mwezi health guidance.',
            '/\b(whatsapp\s+me\s+\+?\d|send\s+airtime|bit\.ly|tinyurl\.com)\b/i' => 'Flagged for privacy protection against external contact solicitation.',
        ];

        foreach ($flagPatterns as $pattern => $reason) {
            if (preg_match($pattern, $normalized)) {
                return [
                    'status' => 'flagged',
                    'reason' => $reason,
                    'matched_rule' => $rules[0]['title'] ?? 'Dignity, Non-Shaming & Privacy First',
                ];
            }
        }

        return [
            'status' => 'approved',
            'reason' => null,
            'matched_rule' => null,
        ];
    }

    /**
     * Evaluate emergency or monthly supply requests against active distribution house rules.
     *
     * @return array{allowed: bool, warning: ?string}
     */
    public function evaluateSupplyDistribution(User $user, string $requestType): array
    {
        $rules = $this->getActiveRules(['distribution']);
        $ruleNote = $rules[0]['title'] ?? 'Fair & Verified Supply Distribution';

        // Prevent duplicate spam floods (e.g. >3 unfulfilled active requests at once)
        $activeCount = ProductAndEmergencyRequest::where('user_id', $user->id)
            ->whereIn('status', ['submitted', 'acknowledged', 'ready_for_pickup', 'dispatched'])
            ->count();

        if ($activeCount >= 3) {
            return [
                'allowed' => false,
                'warning' => "Under Mwezi House Rules ({$ruleNote}), you already have {$activeCount} active supply requests awaiting pickup. Please check Active Requests or message the hub before creating another.",
            ];
        }

        return ['allowed' => true, 'warning' => null];
    }
}
