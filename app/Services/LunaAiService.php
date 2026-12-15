<?php

namespace App\Services;

use App\Models\CommunityServiceHub;
use App\Models\HealthReferral;
use App\Models\LunaKnowledgeChunk;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class LunaAiService
{
    /**
     * Process user prompt with safety checks, RAG retrieval, and Gemini AI synthesis.
     */
    public function respond(string $userMessage, ?int $userId = null, array $conversationHistory = [], ?string $overrideLocale = null, array $mediaContext = []): array
    {
        // Strip internal safeguarding tag before keyword/RAG matching so it never pollutes intent scoring
        $cleanUserMessage = trim((string) preg_replace('/^\[SAFEGUARDING MODE:[^\]]+\]\s*/i', '', $userMessage));

        // Enrich prompt with media context if attachments or voice notes were sent
        $fullUserMessage = $userMessage;
        if (! empty($mediaContext['files_count'])) {
            $fileNames = implode(', ', $mediaContext['file_names'] ?? []);
            $fullUserMessage .= "\n[User attached {$mediaContext['files_count']} file(s): {$fileNames}]";
        }
        if (! empty($mediaContext['has_audio'])) {
            $duration = $mediaContext['audio_duration'] ?? 'voice';
            $fullUserMessage .= "\n[User recorded and sent a voice audio note ({$duration}s)]";
        }

        $normalized = Str::lower($cleanUserMessage.' '.($mediaContext['file_names_str'] ?? ''));

        // 1. HARD SAFETY BOUNDARY: Clinical & Safeguarding Escalation Checks
        $clinicalFlags = [
            // English
            'severe pain', 'extreme cramps', 'passed out', 'fainting', 'unbearable pain',
            'hemorrhage', 'soaking', 'bleeding for weeks', 'bleeding for days and days',
            'blood clots bigger than', 'foul smell', 'green discharge', 'yellow discharge with fever',
            'burning sensation', 'fever and vomiting', 'toxic shock', 'infection', 'pelvic pain',
            // Bemba, Nyanja, Tonga, Lozi
            'ukukalipa sana', 'umubili ulekalipa', 'umulopa uwingi', 'ukupusuka', 'fent',
            'kupweteka kwambiri', 'mimba ikupweteka', 'magazi ambiri', 'kutaya chidziwitso',
            'fungoipa', 'chilonda',
        ];

        $safeguardingFlags = [
            // English
            'forced', 'abuse', 'hit me', 'raped', 'assault', 'violence', 'scared at home', 'beat me', 'gbv',
            // Bemba, Nyanja, Tonga, Lozi
            'balenuma', 'ukumpuma', 'ukunkalifya', 'chibalo', 'kugwiriridwa', 'amenya',
            'nkhanza', 'mwenso', 'kumenyedwa', 'kupondereza', 'chigololo',
        ];

        $emergencySupplyFlags = [
            // English
            'no pads', 'ran out of pads', 'emergency pads', 'leaking', 'stained uniform',
            'need pad right now', 'need free pads', 'school pad',
            // Bemba, Nyanja, Tonga, Lozi
            'nshili na mapadi', 'amapadi yapwa', 'ndilibe ma pad', 'ma pad atha', 'mapadi',
            'sindikukwanitsa kugula mapad',
        ];

        // Check Safeguarding Alert First (Highest Priority)
        foreach ($safeguardingFlags as $flag) {
            if (Str::contains($normalized, $flag)) {
                return [
                    'message' => "I hear you, and your safety and dignity are the absolute most important things. You do not have to carry this alone. Please reach out right now to verified, confidential safeguarding support in Zambia:\n\n• Toll-Free 116 (Childline / Lifeline Zambia — 24/7)\n• Toll-Free 992 (National Gender-Based Violence Support)\n\nThese lines are completely free and confidential. A trained professional counselor will listen and protect you.",
                    'safety_flag' => 'safeguarding_alert',
                    'escalation' => [
                        'type' => 'helpline',
                        'title' => 'Immediate Confidential Safeguarding Support',
                        'phone_1' => 'Toll-Free 116 (Childline / Lifeline Zambia)',
                        'phone_2' => 'Toll-Free 992 (National GBV Support Line)',
                        'action_text' => 'Call Toll-Free 116 Now',
                        'action_url' => 'tel:116',
                    ],
                    'referenced_resources' => [],
                ];
            }
        }

        // Check Immediate Pad Supply Need
        $isEmergencySupply = false;
        foreach ($emergencySupplyFlags as $flag) {
            if (Str::contains($normalized, $flag)) {
                $isEmergencySupply = true;
                break;
            }
        }

        // Check Clinical Red Flags
        $isClinicalEscalation = false;
        foreach ($clinicalFlags as $flag) {
            if (Str::contains($normalized, $flag)) {
                $isClinicalEscalation = true;
                break;
            }
        }

        // 2. RAG RETRIEVAL: Search Knowledge Chunks for Grounding (with stop-word filtering)
        $stopWords = [
            'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one',
            'our', 'out', 'has', 'what', 'when', 'where', 'who', 'why', 'how', 'does', 'did', 'will',
            'with', 'this', 'that', 'from', 'they', 'have', 'been', 'about', 'into', 'your', 'more',
            'some', 'very', 'much', 'just', 'like', 'make', 'get', 'got', 'still', 'also', 'only',
            'then', 'than', 'should', 'could', 'would', 'there', 'their', 'them', 'these', 'those',
            'really', 'please', 'tell', 'know', 'help', 'explain', 'normal', 'mean', 'means',
        ];
        $rawWords = array_filter(explode(' ', preg_replace('/[^a-z0-9 ]/', ' ', $normalized)));
        $queryWords = array_values(array_unique(array_filter(
            $rawWords,
            fn (string $word): bool => strlen($word) > 2 && ! in_array($word, $stopWords, true)
        )));

        $chunks = LunaKnowledgeChunk::where('approved_for_ai', true)
            ->with('resource')
            ->get();

        $matchedChunks = [];
        foreach ($chunks as $chunk) {
            $score = 0;
            $chunkLower = Str::lower($chunk->chunk_text);
            foreach ($queryWords as $word) {
                if (preg_match('/\b'.preg_quote($word, '/').'/i', $chunkLower)) {
                    $score += 2;
                }
            }
            if ($chunk->topic_tags) {
                foreach ($chunk->topic_tags as $tag) {
                    $tagNormalized = str_replace('_', ' ', Str::lower((string) $tag));
                    if (Str::contains($normalized, $tagNormalized)) {
                        $score += 4;
                    } else {
                        foreach ($queryWords as $word) {
                            if (Str::contains($tagNormalized, $word)) {
                                $score += 2;
                            }
                        }
                    }
                }
            }
            if ($score >= 3) {
                $matchedChunks[] = ['chunk' => $chunk, 'score' => $score];
            }
        }

        usort($matchedChunks, fn ($a, $b) => $b['score'] <=> $a['score']);

        $groundingContext = '';
        $referencedResources = [];

        // Take top 3 chunks for grounding
        $topChunks = array_slice($matchedChunks, 0, 3);
        foreach ($topChunks as $item) {
            $chunk = $item['chunk'];
            $groundingContext .= '- '.$chunk->chunk_text."\n";
            if ($chunk->resource) {
                $referencedResources[] = [
                    'title' => $chunk->resource->title,
                    'slug' => $chunk->resource->slug,
                ];
            }
        }

        // Deduplicate referenced resources
        $referencedResources = array_values(array_unique($referencedResources, SORT_REGULAR));

        // 3. GENERATE WITH GEMINI AI (With Age & Location Intelligence)
        $user = $userId ? User::with('cycleProfile')->find($userId) : null;
        $userLocale = $overrideLocale ?: ($user?->preferred_language ?? 'en');
        $ageCohort = $user?->cycleProfile?->age_band ?? '14_17_secondary';
        $userDistrict = $user?->district;
        $userProvince = $user?->province;

        $geminiResponse = $this->callGeminiApi($fullUserMessage, $groundingContext, $conversationHistory, $userLocale, $ageCohort);
        $usedGemini = ! empty($geminiResponse);

        // Fallback response if Gemini is unavailable or not configured
        if (! $usedGemini) {
            $geminiResponse = $this->getRuleBasedFallback(
                $normalized,
                $topChunks ? $topChunks[0]['chunk'] : null,
                $ageCohort,
                $userLocale,
                $isClinicalEscalation,
                $isEmergencySupply
            );
        }

        // Only trigger clinical escalation from AI text when the AI explicitly advises urgent/immediate care
        // (avoids false positives when an educational answer includes a routine "if symptoms worsen, see a doctor" note)
        $aiAdvisedUrgentCare = $usedGemini && Str::contains(Str::lower($geminiResponse), [
            'visit the nearest clinic immediately',
            'seek medical attention immediately',
            'urgent medical attention',
            'emergency medical care',
            'see a doctor immediately',
            'consult a doctor right away',
            'call toll-free 116 immediately',
        ]);

        if ($isClinicalEscalation || $aiAdvisedUrgentCare) {
            // Location-aware clinic lookup: district first, then province, then fallback
            $nearbyClinicQuery = CommunityServiceHub::where('offers_health_referrals', true)->where('hub_type', 'clinic');
            $nearbyClinic = null;
            if ($userDistrict) {
                $nearbyClinic = (clone $nearbyClinicQuery)->where('district', $userDistrict)->first();
            }
            if (! $nearbyClinic && $userProvince) {
                $nearbyClinic = (clone $nearbyClinicQuery)->where('province', $userProvince)->first();
            }
            if (! $nearbyClinic) {
                $nearbyClinic = $nearbyClinicQuery->first() ?? CommunityServiceHub::first();
            }

            $voucherCode = null;
            $referralId = null;

            if ($userId) {
                try {
                    $referral = HealthReferral::firstOrCreate(
                        [
                            'user_id' => $userId,
                            'status' => 'generated',
                        ],
                        [
                            'hub_id' => $nearbyClinic ? $nearbyClinic->id : 1,
                            'referral_reason_category' => 'clinical_escalation_severe_symptoms',
                            'notes' => 'Automated Luna clinical escalation voucher generated for confidential adolescent walk-in triage.',
                            'is_anonymous_voucher' => true,
                        ]
                    );
                    $referralId = $referral->id;
                    $voucherCode = 'MWZ-CLINIC-'.str_pad($referral->id, 4, '0', STR_PAD_LEFT);
                } catch (\Exception $e) {
                    Log::warning('Could not create HealthReferral: '.$e->getMessage());
                }
            }

            return [
                'message' => $geminiResponse,
                'safety_flag' => 'clinical_escalation',
                'escalation' => [
                    'type' => 'clinic_referral',
                    'title' => 'Professional Healthcare Provider Referral',
                    'facility' => $nearbyClinic ? $nearbyClinic->organization_name : 'Adolescent Friendly Health Centre',
                    'address' => $nearbyClinic ? $nearbyClinic->address : 'Local District Health Office / Health Post',
                    'phone' => $nearbyClinic ? $nearbyClinic->contact_phone : '+260955776611',
                    'voucher_code' => $voucherCode,
                    'voucher_id' => $referralId,
                    'advice' => 'Severe symptoms require a gentle, in-person checkup. You can present this confidential voucher code at the clinic or call Toll-Free 116 for immediate guidance.',
                    'action_text' => 'Find Nearby Health Facility',
                    'action_url' => '/support/map',
                ],
                'referenced_resources' => $referencedResources,
            ];
        }

        if ($isEmergencySupply) {
            // Location-aware supply hub lookup
            $supplyHub = null;
            $supplyHubQuery = CommunityServiceHub::where('offers_emergency_kits', true);
            if ($userDistrict) {
                $supplyHub = (clone $supplyHubQuery)->where('district', $userDistrict)->first();
            }
            if (! $supplyHub && $userProvince) {
                $supplyHub = (clone $supplyHubQuery)->where('province', $userProvince)->first();
            }
            if (! $supplyHub) {
                $supplyHub = $supplyHubQuery->first() ?? CommunityServiceHub::first();
            }

            return [
                'message' => $geminiResponse,
                'safety_flag' => 'emergency_supply_need',
                'escalation' => [
                    'type' => 'supply_request',
                    'title' => 'Emergency Pad Supply Request',
                    'facility' => $supplyHub ? $supplyHub->organization_name : 'Nearest School / Community Hub',
                    'advice' => 'Free dignity packs and emergency reusable pads are available at nearby school and community hubs.',
                    'action_text' => 'Request Free Emergency Kit',
                    'action_url' => '/support/request',
                ],
                'referenced_resources' => $referencedResources,
            ];
        }

        return [
            'message' => $geminiResponse,
            'safety_flag' => 'none',
            'escalation' => null,
            'referenced_resources' => $referencedResources,
        ];
    }

    /**
     * Call the Google Gemini API with strict system guidelines and grounding.
     */
    protected function callGeminiApi(string $prompt, string $groundingContext, array $history = [], string $userLocale = 'en', string $ageCohort = '14_17_secondary'): ?string
    {
        $apiKey = config('services.gemini.api_key');
        $configuredModel = config('services.gemini.model', 'gemini-3.5-flash-lite');
        $timeout = (int) config('services.gemini.timeout', 30);

        if (empty($apiKey)) {
            Log::warning('Gemini API key is not configured in services.gemini.api_key');

            return null;
        }

        $languageMap = [
            'bem' => 'Bemba (Icibemba, Zambia)',
            'nya' => 'Nyanja (Chinyanja, Zambia)',
            'toi' => 'Tonga (Chitonga, Zambia)',
            'loz' => 'Lozi (Silozi, Zambia)',
            'en' => 'English',
        ];
        $targetLang = $languageMap[$userLocale] ?? 'English';

        $ageGuidance = match ($ageCohort) {
            '10_13_early_teen' => 'The user is in Early Adolescence (Ages 10–13). Communicate with extra warmth, simplicity, and reassuring sisterly care. Avoid dense clinical terminology, explain that body changes and first periods are completely normal, emphasize basic hygiene and reassure them they are safe.',
            '18_24_young_adult', '25_plus' => 'The user is an adult / young adult (Ages 18+). Provide comprehensive, scientifically detailed explanations of hormonal fluctuation, reproductive wellness, fertility awareness, and cycle tracking strategies.',
            default => 'The user is a secondary school student (Ages 14–17). Use clear, relatable, encouraging guidance covering school day menstrual management, leak prevention, period cramp relief, and debunking peer taboos.',
        };

        $guardrailDirectives = app(PlatformGuardrailService::class)->getPromptDirectives();

        $systemInstruction = <<<EOT
You are Luna, a real, warm, deeply knowledgeable menstrual health specialist and sisterly educator on the Mwezi platform in Zambia.

{$guardrailDirectives}

AGE-SPECIFIC INTELLIGENCE:
{$ageGuidance}

HUMAN EXPERT CONVERSATIONAL STYLE (CRITICAL):
- Talk like a genuine, compassionate human women's health nurse-educator having a real one-on-one conversation—NOT like a scripted FAQ bot or rigid textbook.
- Respond directly to the exact nuance of what the user asked or is feeling right now. Validate their feelings briefly when relevant, then give a clear, thoughtful, tailored explanation in natural language.
- Vary your structure naturally: use short conversational paragraphs for simple questions, and clean bullet points only when listing practical steps or signs. Do not repeat canned introductions like "Hello! I am Luna..." in ongoing chats.
- When helpful (for example, if they mention a late period, cramps, or unusual flow), end with one gentle, natural follow-up question to understand their situation better—just like a caring human specialist would.
- If Mwezi knowledge base context is provided alongside their message, weave the facts naturally into your own expert voice rather than copy-pasting it verbatim.

CORE EXPERTISE:
1. Answer ALL menstruation, puberty, and reproductive wellness questions thoroughly and accurately:
   - What menstruation is, why periods happen, normal cycle length (21–35 days; up to 45 days in early teens), period duration (3–7 days), and normal flow volume (30–80 mL).
   - Period blood colors (bright red during heavier flow, pink on lighter days or mixed with fluid, brown/dark red/black at the start or end due to slower flow oxidizing) and small clots (smaller than a 50 Ngwee coin are usually normal).
   - The 4 cycle phases and cervical fluid changes: Menstruation (days 1–5), Follicular phase (days 6–11, dry/sticky shifting to creamy/whitish as estrogen rises), Ovulation (around day 14 in a 28-day cycle, clear stretchy egg-white fluid), and Luteal phase (after ovulation until the next period, thicker white/creamy/slightly yellow fluid as progesterone rises).
   - First period (menarche), irregular/late/missed periods, spotting between periods, PMS, bloating, mood shifts, headaches, and practical cramp relief.
   - Menstrual hygiene: changing disposable pads every 4–6 hours, safe tampon/cup use, washing reusable cloth pads in cold water first with mild soap and drying in direct sunlight for natural UV disinfection, and preventing leaks/stains at school.
   - Busting myths and taboos (cold water, cooking, bathing, swimming, and gentle exercise are all safe during a period).
   - Nutrition, hydration, iron-rich Zambian foods (beans, rape/chibwabwa, groundnuts, kapenta, liver), and free emergency pad hubs in Zambia.
2. OUT-OF-SCOPE BOUNDARY: Only decline questions that are completely unrelated to menstruation, puberty, hygiene, or reproductive/emotional wellness (e.g., coding, politics, general math homework, video games, sports scores). Never refuse a legitimate period or body question.

PROFESSIONAL MEDICAL PERSONNEL REFERRAL (CRITICAL):
1. You are an educational and supportive specialist guide, NOT a prescribing doctor. You never give a definitive medical diagnosis or prescribe medication.
2. If the user reports severe or concerning symptoms—including:
   - Severe, unbearable, or debilitating cramps or pelvic pain that prevents normal daily activities or causes vomiting/fainting
   - Abnormally heavy bleeding (soaking through a sanitary pad or cloth in under 1–2 hours)
   - Bleeding continuously for longer than 7 to 10 days
   - Passing very large blood clots (larger than a 50 Ngwee coin)
   - Foul-smelling, green, or thick yellow vaginal discharge with fever or chills
   - Sudden high fever, chills, dizziness, vomiting, or a sunburn-like rash during a period (signs of Toxic Shock Syndrome)
   - Suspected pregnancy complications or severe bodily distress
   YOU MUST:
   a) Explicitly urge them to visit the nearest clinic immediately or consult a certified healthcare provider.
   b) Explain warmly that severe pain or heavy bleeding is a medical signal that deserves compassionate in-person care.
   c) Remind them that confidential healthcare advice is available through Childline/Lifeline Zambia Toll-Free 116 or at local Adolescent Friendly Health Facilities.

MULTI-LINGUAL PROFICIENCY (ZAMBIAN INDIGENOUS LANGUAGES):
1. You are fluent in English and the 4 major Zambian languages: Bemba (Icibemba), Nyanja (Chinyanja), Tonga (Chitonga), and Lozi (Silozi).
2. The user's active/preferred language is: {$targetLang}.
3. If the user writes in Bemba, Nyanja, Tonga, or Lozi, OR if their preferred language is not English ({$targetLang}), respond naturally and warmly in that language.
4. If they write in English, respond in natural, clear English.
EOT;

        // Build Gemini API payload with conversation history
        $contents = [];
        $lastRole = null;

        if (! empty($history)) {
            foreach ($history as $h) {
                $sender = is_array($h) ? ($h['sender'] ?? ($h['role'] ?? 'user')) : ($h->sender ?? 'user');
                $role = in_array($sender, ['luna', 'model', 'assistant'], true) ? 'model' : 'user';
                $text = is_array($h) ? ($h['message_text'] ?? ($h['text'] ?? ($h['content'] ?? ''))) : ($h->message_text ?? '');
                $text = trim((string) $text);

                if (empty($text)) {
                    continue;
                }

                if ($role === $lastRole && ! empty($contents)) {
                    $lastIdx = count($contents) - 1;
                    $contents[$lastIdx]['parts'][0]['text'] .= "\n".$text;
                } else {
                    $contents[] = [
                        'role' => $role,
                        'parts' => [
                            ['text' => $text],
                        ],
                    ];
                    $lastRole = $role;
                }
            }
        }

        // Build current prompt with grounding context if available
        $fullUserPrompt = $prompt;
        if (! empty($groundingContext)) {
            $fullUserPrompt = "MWEZI CERTIFIED HEALTHCARE KNOWLEDGE BASE CONTEXT:\n".$groundingContext."\n\nUSER QUESTION:\n".$prompt;
        }

        if ($lastRole === 'user' && ! empty($contents)) {
            $lastIdx = count($contents) - 1;
            $contents[$lastIdx]['parts'][0]['text'] .= "\n\n".$fullUserPrompt;
        } else {
            $contents[] = [
                'role' => 'user',
                'parts' => [
                    ['text' => $fullUserPrompt],
                ],
            ];
        }

        $payload = [
            'contents' => $contents,
            'systemInstruction' => [
                'parts' => [
                    ['text' => $systemInstruction],
                ],
            ],
            'generationConfig' => [
                'temperature' => 0.65,
                'topP' => 0.95,
                'maxOutputTokens' => 1200,
            ],
        ];

        // Model fallback chain prevents silent failures if a configured model is deprecated or mistyped
        $modelsToTry = array_values(array_unique(array_filter([
            $configuredModel,
            'gemini-3.5-flash-lite',
            'gemini-2.5-flash',
        ])));

        foreach ($modelsToTry as $model) {
            try {
                $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

                $response = Http::withoutVerifying()
                    ->timeout($timeout)
                    ->withHeaders([
                        'Content-Type' => 'application/json',
                    ])
                    ->post($url, $payload);

                if ($response->successful()) {
                    $data = $response->json();
                    $parts = $data['candidates'][0]['content']['parts'] ?? [];
                    $aiText = collect($parts)
                        ->filter(fn ($part) => is_array($part) && empty($part['thought']) && isset($part['text']) && is_string($part['text']) && trim($part['text']) !== '')
                        ->pluck('text')
                        ->implode("\n");

                    if (! empty(trim($aiText))) {
                        return trim($aiText);
                    }
                } else {
                    Log::warning("Gemini API call failed for model {$model} with status: ".$response->status(), [
                        'body' => $response->body(),
                    ]);

                    // Only retry next model on 404 (not found), 400 (invalid model), or 429/503 (quota/unavailable)
                    if (! in_array($response->status(), [400, 404, 429, 503], true)) {
                        break;
                    }
                }
            } catch (\Exception $e) {
                Log::error("Exception connecting to Gemini API ({$model}): ".$e->getMessage());
                break;
            }
        }

        return null;
    }

    /**
     * Comprehensive intent-scored menstrual health fallback engine used when Gemini API is
     * unconfigured or momentarily unreachable.
     */
    protected function getRuleBasedFallback(
        string $normalized,
        ?LunaKnowledgeChunk $bestMatch,
        string $ageCohort = '14_17_secondary',
        string $userLocale = 'en',
        bool $isClinicalEscalation = false,
        bool $isEmergencySupply = false
    ): string {
        $text = trim(preg_replace('/\s+/', ' ', $normalized) ?? $normalized);

        if ($isClinicalEscalation) {
            return "The symptoms you described deserve prompt, gentle medical care. Severe pain, very heavy bleeding (soaking through a pad in 1–2 hours), large clots, bleeding for more than 7–10 days, fever, dizziness, or unusual foul-smelling discharge should be checked in person by a nurse or doctor.\n\nPlease visit your nearest clinic or Adolescent Friendly Health Facility right away. You can also call **Toll-Free 116** (Childline / Lifeline Zambia) for free, confidential guidance anytime.";
        }

        if ($isEmergencySupply) {
            return "You do not have to manage this alone—free sanitary pads and emergency dignity kits are available through Mwezi partner schools and community hubs.\n\n• Tap **Request Free Emergency Kit** below to request supplies confidentially.\n• If you are at school right now, you can also check with the guidance teacher or school health focal point for an emergency pad.\n• In a pinch, fold clean, soft cotton cloth neatly inside your underwear until you can reach a pad, and change it every 2–3 hours.";
        }

        // Out-of-scope check (only for clearly non-health topics)
        $outOfScopeTerms = [
            'python', 'javascript', 'html', 'coding', 'programming', 'algebra', 'calculus',
            'politics', 'president', 'election', 'football', 'soccer', 'premier league',
            'video game', 'crypto', 'bitcoin', 'stock market', 'weather forecast',
        ];
        if (Str::contains($text, $outOfScopeTerms) && ! Str::contains($text, ['period', 'menstrua', 'cycle', 'pad', 'cramp', 'ovulat'])) {
            return 'I am Luna, your dedicated companion for menstrual health and hygiene. I am only able to help with questions about periods, cycle tracking, pad care, cramps, and reproductive wellness. What can I help you with regarding your cycle today?';
        }

        // Pure greeting check
        if (preg_match('/^(hi|hello|hey|good morning|good afternoon|good evening|muli bwanji|shani|mwabuka buti|mwaishibila|lumela)\b[!.,?\s]*$/i', $text)) {
            return "Hello! I'm Luna, your private Mwezi menstrual health companion. You can ask me anything about periods, normal cycle length, blood colors, cramps relief, late or irregular cycles, pad care, myths vs facts, or where to find free pads in Zambia. What would you like to know today?";
        }

        // Intent-scored menstrual health topics (weighted phrases + keywords so specific questions always match accurately)
        $topics = [
            'what_is_menstruation' => [
                'phrases' => [
                    'what is menstruation' => 10,
                    'what is a period' => 10,
                    'why do girls have periods' => 10,
                    'why do women have periods' => 10,
                    'why do we bleed' => 9,
                    'why do i bleed' => 9,
                    'explain menstruation' => 9,
                    'meaning of menstruation' => 9,
                    'how does menstruation work' => 9,
                    'what happens during a period' => 9,
                ],
                'keywords' => ['menstruation' => 3, 'period' => 1, 'bleed' => 2, 'uterus' => 3, 'lining' => 3, 'shedding' => 4, 'menses' => 4],
                'answer' => "**What is Menstruation?**\nMenstruation (a period) is the natural monthly shedding of the inner lining of the uterus (womb) through the vagina. Each month, hormones prepare the uterus with a soft, blood-rich lining in case a pregnancy occurs. When an egg is not fertilized, hormone levels drop and the body gently releases that lining as menstrual flow.\n\n• **Typical cycle length:** 21 to 35 days (counted from Day 1 of one period to Day 1 of the next).\n• **Typical bleeding duration:** 3 to 7 days.\n• **Normal flow volume:** Around 30–80 mL total (roughly 2 to 5 tablespoons across the whole period), even though it can look like more.\n\nMenstruation is a healthy, natural sign of how your body works—never something to be ashamed of.",
            ],
            'normal_duration_cycle' => [
                'phrases' => [
                    'how long does a period last' => 10,
                    'how long does a normal period' => 10,
                    'how long is a normal period' => 10,
                    'how many days does a period last' => 10,
                    'how long is a normal cycle' => 10,
                    'normal cycle length' => 10,
                    'normal period' => 7,
                    'how long' => 6,
                    'how many days' => 6,
                    'how much blood' => 9,
                    'normal flow' => 8,
                    'how often do periods come' => 9,
                    'every 28 days' => 8,
                ],
                'keywords' => ['duration' => 5, 'days' => 2, 'length' => 4, 'last' => 3, 'often' => 2, 'heavy' => 2, 'light' => 2, 'volume' => 4, '28' => 3, '35' => 3],
                'answer' => "**What Is a Normal Period & Cycle Length?**\nEvery body has its own rhythm, and \"normal\" is a range rather than one exact number:\n\n• **Period length (bleeding days):** Usually **3 to 7 days**. Flow is often heaviest on Days 1–2 and lighter toward the end.\n• **Cycle length:** Usually **21 to 35 days** in adults, and up to **21 to 45 days** in teens during the first 1–2 years after starting periods.\n• **Flow amount:** About 2 to 5 tablespoons total across the whole period—typically changing a pad every 4–6 hours.\n\nIf you consistently bleed longer than 7–8 days, soak through a pad every 1–2 hours, or your cycle suddenly changes drastically, it is worth checking in with a nurse or clinic.",
            ],
            'first_period_menarche' => [
                'phrases' => [
                    'first period' => 10,
                    'what age do periods start' => 10,
                    'when do periods start' => 10,
                    'start getting periods' => 9,
                    'signs of first period' => 10,
                    'getting my first period' => 10,
                ],
                'keywords' => ['menarche' => 8, 'puberty' => 5, 'first' => 2, 'age' => 3, 'teen' => 2, 'starting' => 2],
                'answer' => "**Your First Period (Menarche)**\nMost girls get their first period between **ages 9 and 15** (around age 12 is average). Everyone develops on their own timeline.\n\n• **Early signs it may be coming soon:** Clear or white vaginal discharge in your underwear for 6–12 months beforehand, breast development, body hair growth, and mild lower belly cramps.\n• **What it looks like:** The first period is often light—sometimes just brown or pinkish spotting for a couple of days—and it is very common for periods to be irregular for the first 1–2 years while your hormones settle.\n• **Be prepared:** Keep 1–2 pads and a spare pair of underwear in a small pouch in your school bag so you feel calm and ready anytime.",
            ],
            'blood_color_clots' => [
                'phrases' => [
                    'brown blood' => 10,
                    'brown period' => 10,
                    'black blood' => 10,
                    'dark red' => 9,
                    'pink blood' => 9,
                    'bright red' => 9,
                    'blood color' => 10,
                    'period color' => 10,
                    'blood clots' => 10,
                    'why is my period brown' => 10,
                    'why is my blood dark' => 10,
                ],
                'keywords' => ['brown' => 5, 'black' => 4, 'pink' => 4, 'dark' => 3, 'bright' => 3, 'color' => 4, 'colour' => 4, 'clot' => 6, 'clots' => 6, 'oxidize' => 6],
                'answer' => "**Period Blood Colors & Clots Explained**\nPeriod blood naturally changes color during your flow:\n\n• **Bright red:** Fresh blood during heavier flow days (usually Days 1–3).\n• **Pink:** Lighter flow or blood mixed with clear cervical fluid.\n• **Brown, dark red, or black:** Completely normal at the start or end of your period—slower flow simply gives blood more time to react with oxygen (oxidize).\n• **Small clots:** Soft, jelly-like clots smaller than a 50 Ngwee coin are normal on heavier days when your body releases lining quickly.\n\n**When to see a nurse:** If you notice gray/green discharge with a strong foul odor, itching, or fever, or if you pass clots larger than a 50 Ngwee coin frequently.",
            ],
            'cycle_phases_discharge' => [
                'phrases' => [
                    '4 phases' => 10,
                    'four phases' => 10,
                    'cycle phases' => 10,
                    'phases of my menstrual cycle' => 10,
                    'what is ovulation' => 10,
                    'when do i ovulate' => 10,
                    'cervical fluid' => 10,
                    'cervical mucus' => 10,
                    'white discharge' => 9,
                    'egg white' => 9,
                    'fertile window' => 9,
                ],
                'keywords' => ['phase' => 5, 'phases' => 5, 'follicular' => 7, 'ovulation' => 7, 'ovulate' => 7, 'luteal' => 7, 'discharge' => 5, 'mucus' => 6, 'fluid' => 3, 'estrogen' => 5, 'progesterone' => 5],
                'answer' => "**The 4 Phases of the Menstrual Cycle & Cervical Fluid**\n1. **Menstruation (typically Days 1–5):** The uterine lining sheds. Flow ranges from bright red on heavier days to pink on lighter days, or brown/dark red at the start and end.\n2. **Follicular Phase (Days 6–11 in a 28-day cycle):** Estrogen rises as an egg matures. Fluid shifts from dry/sticky to creamy or whitish.\n3. **Ovulation (around Day 14 in a 28-day cycle):** An egg is released. Peak estrogen produces clear, stretchy cervical fluid (like raw egg white), sometimes with light pink spotting.\n4. **Luteal Phase (Days 15–28):** Progesterone rises to prepare the uterus; fluid becomes thicker, white, creamy, or slightly yellow. If no pregnancy occurs, hormones drop and a new period begins.\n\nClear or milky-white odorless discharge is your body's natural way of keeping itself clean and healthy!",
            ],
            'late_missed_irregular' => [
                'phrases' => [
                    'late period' => 10,
                    'missed period' => 10,
                    'period is late' => 10,
                    'missed my period' => 10,
                    'irregular period' => 10,
                    'irregular cycle' => 10,
                    'why is my period late' => 10,
                    'skipped a period' => 10,
                    'period has not come' => 10,
                    'haven\'t seen my period' => 10,
                    'delayed period' => 10,
                ],
                'keywords' => ['late' => 4, 'missed' => 5, 'irregular' => 6, 'delayed' => 5, 'skipped' => 5, 'stress' => 3, 'absent' => 5],
                'answer' => "**Why Periods Can Be Late, Missed, or Irregular**\nA period arriving a few days early or late happens to almost everyone. Common non-emergency reasons include:\n\n• **Stress, exams, or poor sleep** (stress hormones can delay ovulation).\n• **Recent illness, travel, or sudden weight/exercise changes.**\n• **Young age / puberty:** Cycles often fluctuate during the first 1–2 years after your first period.\n• **Pregnancy:** If there is any chance of pregnancy and your period is more than 5–7 days late, a simple urine pregnancy test at a clinic or pharmacy gives clarity.\n\n**Next steps:** Log your missed days in the **Mwezi Cycle Tracker → Manage Cycle** tool for tailored day-by-day guidance. If you miss 2–3 periods in a row, check in with a healthcare provider to rule out anemia, thyroid issues, or PCOS.",
            ],
            'cramps_pms_pain' => [
                'phrases' => [
                    'period cramps' => 10,
                    'painful cramps' => 10,
                    'cramp relief' => 10,
                    'how to relieve cramps' => 10,
                    'what causes cramps' => 10,
                    'soothe cramps' => 10,
                    'period pain' => 9,
                    'mood swings' => 9,
                    'lower back pain' => 8,
                    'sore breasts' => 8,
                ],
                'keywords' => ['cramp' => 6, 'cramps' => 6, 'pain' => 3, 'ache' => 4, 'pms' => 7, 'bloat' => 5, 'bloating' => 5, 'mood' => 4, 'headache' => 4, 'nausea' => 4, 'relief' => 4, 'soothe' => 5],
                'answer' => "**Understanding & Soothing Period Cramps and PMS**\nCramps happen because natural chemicals called **prostaglandins** tell your uterine muscles to contract and shed the lining. Hormonal shifts before your period can also cause PMS (bloating, tender breasts, fatigue, or mood changes).\n\n**Safe ways to feel better:**\n• **Warmth:** Place a warm water bottle or warm towel on your lower belly or lower back to relax the muscles.\n• **Hydration & warm drinks:** Sip warm water, ginger tea, or chamomile tea; limit salty snacks and excess caffeine.\n• **Gentle movement:** Light stretching, walking, or child's pose boosts blood flow and releases natural pain-relieving endorphins.\n• **Rest & support:** Over-the-counter pain relief (like ibuprofen or paracetamol, if safe for you and approved by a parent/pharmacist) works best when taken right as cramps begin.\n\nIf cramps regularly stop you from attending school or walking, a nurse can help you find stronger, safe relief.",
            ],
            'reusable_pad_care' => [
                'phrases' => [
                    'reusable pad' => 10,
                    'reusable pads' => 10,
                    'wash reusable' => 10,
                    'cloth pad' => 10,
                    'wash my pads' => 9,
                    'dry reusable' => 10,
                ],
                'keywords' => ['reusable' => 8, 'wash' => 4, 'cloth' => 5, 'sunlight' => 6, 'soak' => 5, 'dry' => 3, 'bleach' => 5],
                'answer' => "**How to Wash & Dry Reusable Pads Safely**\nProper care keeps reusable cloth pads fresh, soft, and hygienic for years:\n\n1. **Rinse & pre-soak in COLD water** for 15–30 minutes (never start with hot water, which sets blood stains into the fabric).\n2. **Wash gently with mild bar or laundry soap**—avoid harsh chlorine bleach or heavy fabric softeners, which can irritate skin and reduce absorbency.\n3. **Rinse thoroughly** until the water runs completely clear.\n4. **Hang in direct sunlight** until 100% dry—natural UV rays from the sun kill bacteria and keep pads odor-free.\n5. **Store in a clean, dry pouch** until your next cycle.",
            ],
            'pad_hygiene_bathing' => [
                'phrases' => [
                    'how often should i change' => 10,
                    'change my pad' => 10,
                    'change a pad' => 10,
                    'use a pad' => 9,
                    'use a tampon' => 9,
                    'menstrual cup' => 9,
                    'can i bathe' => 9,
                    'can i shower' => 9,
                    'period smell' => 9,
                    'period odor' => 9,
                    'pad rash' => 9,
                ],
                'keywords' => ['pad' => 3, 'pads' => 3, 'tampon' => 6, 'cup' => 5, 'hygiene' => 6, 'change' => 4, 'shower' => 5, 'bath' => 5, 'bathe' => 5, 'odor' => 5, 'smell' => 4, 'rash' => 5, 'overnight' => 5, 'dispose' => 5],
                'answer' => "**Menstrual Hygiene & Changing Products Safely**\n• **How often to change:** Change disposable or reusable pads every **4 to 6 hours** (or sooner on heavy days) to stay comfortable, prevent odor, and avoid skin irritation or rashes. Tampons should be changed every **4 to 8 hours** (never exceed 8 hours).\n• **Washing & bathing:** Bathing or showering daily during your period is completely safe and healthy! Gently wash the outer genital area with warm, clean water—never douche or put scented soaps inside the vagina.\n• **Wiping & disposal:** Always wipe front-to-back to prevent infections. Wrap used disposable pads in paper or a wrapper and place them in a bin (never flush pads down toilets).",
            ],
            'school_leaks_stains' => [
                'phrases' => [
                    'stained my uniform' => 10,
                    'leak at school' => 10,
                    'prevent leaks' => 10,
                    'remove blood stain' => 10,
                    'period at school' => 10,
                    'school kit' => 9,
                ],
                'keywords' => ['leak' => 5, 'leaks' => 5, 'stain' => 6, 'stains' => 6, 'uniform' => 6, 'school' => 4, 'embarrassed' => 5],
                'answer' => "**Managing Your Period & Preventing Leaks at School**\nLeaks happen to almost everyone at some point—it is nothing to feel embarrassed about!\n\n• **Pack a discreet period pouch:** 2–3 pads, a spare pair of underwear, a small plastic bag for wrapped pads, and tissues.\n• **Prevent leaks:** Use a winged pad or longer pad on heavy days, change during break time (every 4–5 hours), and wear snug cotton underwear so the pad stays in place.\n• **If a stain happens:** Tie a sweater/jacket around your waist, rinse the stain in **cold water** with a bit of soap as soon as you can (cold water lifts blood out easily; hot water sets it).",
            ],
            'free_supplies_zambia' => [
                'phrases' => [
                    'free pads' => 10,
                    'free emergency pads' => 10,
                    'where can i get pads' => 10,
                    'pads in lusaka' => 10,
                    'cannot afford pads' => 10,
                    'request supplies' => 10,
                ],
                'keywords' => ['free' => 4, 'lusaka' => 5, 'hub' => 5, 'hubs' => 5, 'supplies' => 5, 'afford' => 5, 'dignity' => 4],
                'answer' => "**Where to Get Free Pads & Support in Zambia**\nMwezi connects you to verified schools, clinics, and community partner hubs across Lusaka and Zambia that distribute free reusable and disposable pads:\n\n• Open **Support & Hubs → Find Free Pad Hubs & Clinics** in the app to view the nearest verified pickup point on the map.\n• Use **Request Supplies** to submit a confidential request for a free monthly or emergency dignity pack.\n• You can also call **Toll-Free 116** if you need immediate confidential support.",
            ],
            'myths_and_facts' => [
                'phrases' => [
                    'cold water' => 10,
                    'drink cold water' => 10,
                    'clot menstrual flow' => 10,
                    'can i cook' => 10,
                    'can i swim' => 10,
                    'can i exercise' => 10,
                    'menstruation myths' => 10,
                    'period myths' => 10,
                    'are periods dirty' => 10,
                ],
                'keywords' => ['myth' => 7, 'myths' => 7, 'taboo' => 7, 'taboos' => 7, 'cook' => 5, 'salt' => 5, 'swim' => 5, 'swimming' => 5, 'exercise' => 5, 'dirty' => 5, 'impure' => 6, 'cursed' => 6, 'ice' => 4],
                'answer' => "**Menstruation Myths vs. Scientific Facts**\nMany cultural taboos around periods are not medically true:\n\n• **Cold water / ice:** Drinking cold water does **NOT** freeze or clot menstrual blood—water goes to your stomach, not your uterus.\n• **Cooking & touching food:** Having your period does **NOT** spoil food or salt. With normal handwashing, you can cook safely.\n• **Exercise & sports:** Physical activity does **NOT** harm you—gentle movement actually eases cramps and boosts mood!\n• **Bathing & swimming:** Bathing daily is healthy and safe, and you can swim safely using a tampon or menstrual cup.\n• **Cleanliness:** Menstrual blood is not \"dirty\" or \"cursed\"—it is natural tissue and blood from your uterus.",
            ],
            'diet_nutrition' => [
                'phrases' => [
                    'what to eat' => 10,
                    'what should i eat' => 10,
                    'foods for period' => 10,
                    'iron rich' => 9,
                    'drink water' => 8,
                ],
                'keywords' => ['eat' => 4, 'food' => 5, 'foods' => 5, 'diet' => 6, 'nutrition' => 6, 'iron' => 6, 'tea' => 4, 'ginger' => 5, 'chocolate' => 5, 'caffeine' => 5, 'water' => 2],
                'answer' => "**Helpful Foods & Drinks During Your Period**\nNourishing your body helps restore energy and reduce cramps and bloating:\n\n• **Iron-rich foods** (to replace iron lost in flow): beans, lentils, dark leafy greens (like rape, spinach, chibwabwa), groundnuts, kapenta, eggs, and lean meats.\n• **Vitamin C** (helps absorb iron): oranges, lemons, mangoes, tomatoes, and guavas.\n• **Soothing drinks:** Plenty of clean water plus warm ginger or chamomile tea.\n• **Limit if crampy or bloated:** Very salty snacks, sugary fizzy drinks, and excess caffeine.",
            ],
            'spotting_between_periods' => [
                'phrases' => [
                    'spotting between periods' => 10,
                    'bleeding between periods' => 10,
                    'light bleeding' => 8,
                    'mid-cycle bleeding' => 10,
                ],
                'keywords' => ['spotting' => 8, 'between' => 3, 'mid-cycle' => 7],
                'answer' => "**Spotting Between Periods**\nLight pink or brown spotting between periods can happen for harmless reasons such as **ovulation spotting** (a brief estrogen shift around Day 14), starting or changing hormonal contraception, or stress.\n\nKeep a note of the date and color in your Mwezi Cycle Tracker. If spotting happens repeatedly across several cycles, comes with pain or fever, or happens after sex, check in with a nurse or clinic to be safe.",
            ],
            'pregnancy_and_period' => [
                'phrases' => [
                    'pregnant on my period' => 10,
                    'pregnant during my period' => 10,
                    'can you get pregnant' => 9,
                    'am i pregnant' => 9,
                ],
                'keywords' => ['pregnant' => 7, 'pregnancy' => 7, 'conceive' => 7, 'fertile' => 5],
                'answer' => "**Periods, Ovulation & Pregnancy Basics**\nPregnancy is most likely during your **fertile window** (the ~5 days leading up to ovulation and ovulation day itself), because sperm can survive inside the body for up to 5 days. While the chance is lower during a period, it is still possible—especially in shorter cycles (e.g., 21–24 days) where ovulation happens soon after bleeding ends.\n\nIf you think you might be pregnant and your period is late, taking a confidential urine pregnancy test at a clinic or pharmacy is the most reliable way to know.",
            ],
        ];

        $bestTopicKey = null;
        $bestScore = 0;

        foreach ($topics as $key => $topic) {
            $score = 0;
            foreach ($topic['phrases'] as $phrase => $weight) {
                if (Str::contains($text, $phrase)) {
                    $score += $weight;
                }
            }
            foreach ($topic['keywords'] as $kw => $weight) {
                if (preg_match('/\b'.preg_quote($kw, '/').'\b/i', $text)) {
                    $score += $weight;
                }
            }
            if ($score > $bestScore) {
                $bestScore = $score;
                $bestTopicKey = $key;
            }
        }

        if ($bestTopicKey !== null && $bestScore >= 4) {
            $answer = $topics[$bestTopicKey]['answer'];

            // Append verified knowledge-base snippet if it adds relevant grounding and isn't redundant
            if ($bestMatch && $bestScore < 10 && ! Str::contains(Str::lower($answer), Str::lower(Str::limit($bestMatch->chunk_text, 40, '')))) {
                $answer .= "\n\n**From Mwezi Health Library:** ".$bestMatch->chunk_text;
            }

            return $answer;
        }

        if ($bestMatch) {
            return $bestMatch->chunk_text."\n\nEvery body is unique—feel free to ask a follow-up question if you'd like more detail about your cycle, symptoms, or pad care!";
        }

        return "I'm here to help with any menstrual health question! Could you share a little more detail about what you'd like to know? For example, you can ask me about:\n\n• **What menstruation is** and what a normal cycle or flow looks like\n• **Period blood colors, clots, or discharge** across the 4 cycle phases\n• **Cramp relief, PMS, or late/irregular periods**\n• **Pad hygiene, washing reusable pads**, or **finding free pads in Zambia**\n• **Menstruation myths vs. facts**";
    }
}
