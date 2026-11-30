<?php

namespace Tests\Feature;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\MythAndFact;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;
use ZipArchive;

class EStudioSmartUploadAndBuilderTest extends TestCase
{
    use RefreshDatabase;

    private function createAdminAndCategory(): array
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = EducationalCategory::create([
            'name' => 'Menstrual Hygiene',
            'slug' => 'menstrual-hygiene',
            'description' => 'Period care and cycle education.',
            'sort_order' => 1,
        ]);

        return [$admin, $category];
    }

    public function test_smart_upload_unpacks_master_json_into_linked_modules_quiz_and_myths(): void
    {
        [$admin, $category] = $this->createAdminAndCategory();

        $jsonPath = base_path('content-packs/menstrual-hygiene-course/menstrual-hygiene-MASTER-smart-upload.json');
        $upload = new UploadedFile($jsonPath, 'menstrual-hygiene-MASTER-smart-upload.json', 'application/json', null, true);

        $response = $this->actingAs($admin)->post(route('portal.admin.estudio.smart-upload'), [
            'file' => $upload,
            'category_id' => $category->id,
            'is_featured' => true,
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('estudio_summary');

        // 5 modules + 1 linked quiz = 6 standalone EducationalResources sharing the same course_group_slug
        $resources = EducationalResource::orderBy('module_order')->get();
        $this->assertCount(6, $resources);

        $groupSlugs = $resources->pluck('course_group_slug')->unique()->filter()->values();
        $this->assertCount(1, $groupSlugs);

        $quiz = $resources->firstWhere('format', 'quiz');
        $this->assertNotNull($quiz);
        $this->assertCount(12, $quiz->quiz_questions);

        // 10 Myth Busters unpacked
        $this->assertEquals(10, MythAndFact::count());

        // Opening one module in Learn/Show displays all 6 linked courseModules
        $learner = User::factory()->create(['role' => 'primary_user']);
        $firstModule = $resources->first();

        $this->actingAs($learner)
            ->get(route('learn.show', $firstModule->slug))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Learn/Show')
                ->has('courseModules', 6)
            );
    }

    public function test_smart_upload_unpacks_mixed_csv_file(): void
    {
        [$admin, $category] = $this->createAdminAndCategory();

        $csv = implode("\n", [
            'type,course_title,module_order,title,format,summary,body_content,read_time_minutes,question,option_a,option_b,option_c,option_d,correct_index,explanation,myth_statement,fact_explanation,locale',
            'module,"Hygiene 101",1,"Part 1: Basics",article,"Intro summary","Full body text here",4,,,,,,,,,,,en',
            'module,"Hygiene 101",2,"Part 2: Care",step_by_step_guide,"Care summary","Care steps body",5,,,,,,,,,,,en',
            'quiz_question,"Hygiene 101",3,"Hygiene 101 Quiz",quiz,"Check knowledge","",3,"Change pads how often?","Daily","Every 3-6 hours","Weekly","",1,"Change every 3-6 hours.",,,en',
            'myth,,,,,,,,,,,,,,, "Periods are a disease","Periods are a normal biological process",en',
        ]);

        $file = UploadedFile::fake()->createWithContent('estudio-pack.csv', $csv);

        $response = $this->actingAs($admin)->post(route('portal.admin.estudio.smart-upload'), [
            'file' => $file,
            'category_id' => $category->id,
        ]);

        $response->assertRedirect();

        $this->assertEquals(3, EducationalResource::count()); // 2 linked modules + 1 linked quiz
        $this->assertEquals(1, EducationalResource::distinct('course_group_slug')->count('course_group_slug'));
        $this->assertDatabaseHas('myths_and_facts', [
            'myth_statement' => 'Periods are a disease',
        ]);
    }

    public function test_smart_upload_unpacks_native_xlsx_workbook(): void
    {
        [$admin, $category] = $this->createAdminAndCategory();

        $tmpXlsx = tempnam(sys_get_temp_dir(), 'estudio_') . '.xlsx';
        $zip = new ZipArchive();
        $zip->open($tmpXlsx, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>type</t></si><si><t>course_title</t></si><si><t>title</t></si><si><t>body_content</t></si><si><t>module</t></si><si><t>Excel Course</t></si><si><t>Excel Module 1</t></si><si><t>Unpacked cleanly from Excel.</t></si></sst>');
        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row r="2"><c r="A2" t="s"><v>4</v></c><c r="B2" t="s"><v>5</v></c><c r="C2" t="s"><v>6</v></c><c r="D2" t="s"><v>7</v></c></row></sheetData></worksheet>');
        $zip->close();

        $upload = new UploadedFile($tmpXlsx, 'course.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);

        $response = $this->actingAs($admin)->post(route('portal.admin.estudio.smart-upload'), [
            'file' => $upload,
            'category_id' => $category->id,
        ]);

        @unlink($tmpXlsx);

        $response->assertRedirect();
        $this->assertDatabaseHas('educational_resources', [
            'title' => 'Excel Module 1',
            'course_title' => 'Excel Course',
        ]);
    }

    public function test_estudio_builder_creates_course_quiz_and_myth_from_scratch(): void
    {
        [$admin, $category] = $this->createAdminAndCategory();

        // 1. Course / Module
        $this->actingAs($admin)->post(route('portal.admin.estudio.create'), [
            'item_type' => 'course',
            'category_id' => $category->id,
            'title' => 'Builder Module 1',
            'format' => 'article',
            'course_title' => 'Builder Course',
            'module_order' => 1,
            'summary' => 'Built from scratch.',
            'body_content' => 'Detailed lesson content.',
        ])->assertRedirect();

        // 2. Interactive Quiz linked to same Builder Course
        $this->actingAs($admin)->post(route('portal.admin.estudio.create'), [
            'item_type' => 'quiz',
            'category_id' => $category->id,
            'title' => 'Builder Quiz',
            'course_title' => 'Builder Course',
            'module_order' => 2,
            'summary' => 'Quick quiz.',
            'quiz_questions' => [
                [
                    'question' => 'Is menstruation normal?',
                    'options' => ['Yes', 'No'],
                    'correct_index' => 0,
                    'explanation' => 'Yes, it is a normal biological process.',
                ],
            ],
        ])->assertRedirect();

        // 3. Myth Buster
        $this->actingAs($admin)->post(route('portal.admin.estudio.create'), [
            'item_type' => 'myth',
            'category_id' => $category->id,
            'myth_statement' => 'Reusable pads are unsafe.',
            'fact_explanation' => 'They are safe when washed and dried properly.',
            'locale' => 'en',
        ])->assertRedirect();

        $this->assertEquals(2, EducationalResource::where('course_title', 'Builder Course')->count());
        $this->assertEquals(1, EducationalResource::where('course_title', 'Builder Course')->distinct('course_group_slug')->count('course_group_slug'));
        $this->assertDatabaseHas('myths_and_facts', [
            'myth_statement' => 'Reusable pads are unsafe.',
        ]);
    }

    public function test_review_page_auto_populates_default_categories_and_reports_export_pdf_xlsx_csv(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->assertEquals(0, EducationalCategory::count());

        $this->actingAs($admin)
            ->get(route('portal.admin.review'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Portal/Admin/Review')
                ->has('categories', 7)
            );

        // PDF Export
        $pdfRes = $this->actingAs($admin)->get(route('portal.admin.reports.export', 'users') . '?format=pdf');
        $pdfRes->assertOk();
        $pdfRes->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-1.4', $pdfRes->getContent());

        // Excel (.xlsx) Export
        $xlsxRes = $this->actingAs($admin)->get(route('portal.admin.reports.export', 'donations') . '?format=xlsx');
        $xlsxRes->assertOk();
        $xlsxRes->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        $this->assertStringStartsWith('PK', $xlsxRes->getContent());

        // CSV Export
        $csvRes = $this->actingAs($admin)->get(route('portal.admin.reports.export', 'hubs') . '?format=csv');
        $csvRes->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csvRes->headers->get('Content-Type'));
    }
}
