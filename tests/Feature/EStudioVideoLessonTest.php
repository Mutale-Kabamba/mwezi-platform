<?php

namespace Tests\Feature;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EStudioVideoLessonTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_publish_youtube_video_lesson_with_attachment_without_server_error(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create([
            'role' => 'admin',
            'onboarding_completed_at' => now(),
        ]);

        $category = EducationalCategory::create([
            'name' => 'Menstrual Health',
            'slug' => 'menstrual-health',
            'sort_order' => 1,
        ]);

        $pdf = UploadedFile::fake()->create('pad-care-sheet.pdf', 120, 'application/pdf');

        $this->actingAs($admin)
            ->post('/portal/admin/e-studio/create', [
                'item_type' => 'course',
                'category_id' => $category->id,
                'title' => 'Understanding Your Cycle',
                'format' => 'video',
                'summary' => 'A short animated YouTube guide to menstrual cycles.',
                'body_content' => '',
                'video_url' => 'youtu.be/dQw4w9WgXcQ',
                'read_time_minutes' => 4,
                'attachments' => [$pdf],
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $resource = EducationalResource::where('title', 'Understanding Your Cycle')->firstOrFail();
        $this->assertEquals('https://youtu.be/dQw4w9WgXcQ', $resource->video_url);
        $this->assertEquals('A short animated YouTube guide to menstrual cycles.', $resource->body_content);
        $this->assertDatabaseHas('educational_resource_attachments', [
            'resource_id' => $resource->id,
            'original_name' => 'pad-care-sheet.pdf',
            'uploaded_by' => $admin->id,
        ]);
    }

    public function test_admin_can_upload_video_file_lesson_and_stream_it(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create([
            'role' => 'admin',
            'onboarding_completed_at' => now(),
        ]);

        $category = EducationalCategory::create([
            'name' => 'Hygiene Basics',
            'slug' => 'hygiene-basics',
            'sort_order' => 1,
        ]);

        $mp4 = UploadedFile::fake()->create('reusable-pad-demo.mp4', 500, 'video/mp4');

        $this->actingAs($admin)
            ->post('/portal/admin/e-studio/create', [
                'item_type' => 'course',
                'category_id' => $category->id,
                'title' => 'Reusable Pad Washing Demo',
                'format' => 'video',
                'summary' => 'Step-by-step washing demonstration.',
                'video_file' => $mp4,
                'read_time_minutes' => 3,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $resource = EducationalResource::where('title', 'Reusable Pad Washing Demo')->firstOrFail();
        $this->assertStringStartsWith('/learn/video/', $resource->video_url);

        $this->actingAs($admin)
            ->get($resource->video_url)
            ->assertStatus(200);
    }

    public function test_video_lesson_requires_either_youtube_url_or_uploaded_video_file(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'onboarding_completed_at' => now(),
        ]);

        $category = EducationalCategory::create([
            'name' => 'Puberty',
            'slug' => 'puberty',
            'sort_order' => 1,
        ]);

        $this->actingAs($admin)
            ->post('/portal/admin/e-studio/create', [
                'item_type' => 'course',
                'category_id' => $category->id,
                'title' => 'Missing Video Lesson',
                'format' => 'video',
                'summary' => 'No video attached.',
            ])
            ->assertSessionHasErrors('video_url');
    }
}
