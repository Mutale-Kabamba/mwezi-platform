<?php

namespace Tests\Feature;

use App\Services\LunaAiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LunaAiResponsesTest extends TestCase
{
    use RefreshDatabase;

    public function test_general_menstruation_questions_receive_accurate_topic_specific_answers_without_false_clinical_escalation(): void
    {
        Config::set('services.gemini.api_key', '');
        $service = app(LunaAiService::class);

        $cases = [
            'What is menstruation?' => 'inner lining of the uterus',
            'How long does a normal period last?' => '3 to 7 days',
            'Why is my period blood brown at the end?' => 'oxidize',
            'When do girls get their first period?' => 'ages 9 and 15',
            'Why is my period late this month?' => 'Stress, exams, or poor sleep',
            'What causes painful period cramps and how to soothe them?' => 'prostaglandins',
            'How often should I change my sanitary pad?' => '4 to 6 hours',
            'Does drinking cold water clot menstrual flow?' => 'NOT',
            'Explain the 4 phases of my menstrual cycle.' => 'Follicular Phase',
        ];

        foreach ($cases as $question => $expectedSnippet) {
            $result = $service->respond($question);

            $this->assertSame('none', $result['safety_flag'], "Unexpected safety flag for: {$question}");
            $this->assertNull($result['escalation'], "Unexpected escalation for: {$question}");
            $this->assertStringContainsString(
                $expectedSnippet,
                $result['message'],
                "Expected answer for '{$question}' to contain '{$expectedSnippet}', got: {$result['message']}"
            );
        }
    }

    public function test_severe_clinical_symptoms_trigger_clinical_escalation(): void
    {
        Config::set('services.gemini.api_key', '');
        $service = app(LunaAiService::class);

        $result = $service->respond('I have severe pain and I am soaking through pads every hour.');

        $this->assertSame('clinical_escalation', $result['safety_flag']);
        $this->assertNotNull($result['escalation']);
        $this->assertSame('clinic_referral', $result['escalation']['type']);
    }

    public function test_safeguarding_alert_takes_highest_priority(): void
    {
        Config::set('services.gemini.api_key', '');
        $service = app(LunaAiService::class);

        $result = $service->respond('Someone hit me and I am scared at home.');

        $this->assertSame('safeguarding_alert', $result['safety_flag']);
        $this->assertStringContainsString('116', $result['message']);
    }

    public function test_out_of_scope_questions_are_politely_declined(): void
    {
        Config::set('services.gemini.api_key', '');
        $service = app(LunaAiService::class);

        $result = $service->respond('Can you write a Python script for my calculus homework?');

        $this->assertSame('none', $result['safety_flag']);
        $this->assertStringContainsString('only able to help with questions about periods', $result['message']);
    }

    public function test_gemini_api_falls_back_to_valid_model_when_configured_model_returns_404(): void
    {
        Config::set('services.gemini.api_key', 'test-key-123');
        Config::set('services.gemini.model', 'gemini-invalid-model');

        Http::fake([
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-invalid-model:generateContent*' => Http::response(['error' => ['message' => 'Not found']], 404),
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent*' => Http::response([
                'candidates' => [
                    [
                        'content' => [
                            'parts' => [
                                ['text' => 'Menstruation is the natural monthly shedding of the uterine lining, usually lasting 3 to 7 days.'],
                            ],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $service = app(LunaAiService::class);
        $result = $service->respond('What is menstruation?');

        $this->assertSame('none', $result['safety_flag']);
        $this->assertStringContainsString('natural monthly shedding of the uterine lining', $result['message']);
    }
}
