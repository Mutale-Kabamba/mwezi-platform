<?php

namespace App\Services;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\MythAndFact;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;
use ZipArchive;

class EStudioImportService
{
    /**
     * Unpack a JSON, CSV, or XLSX file into standalone linked course modules,
     * interactive quizzes, and myth busters.
     */
    public function unpackAndPublish(
        UploadedFile $file,
        User $actor,
        int $defaultCategoryId,
        ?string $courseTitleOverride = null,
        bool $isFeatured = false,
        string $reviewStatus = 'approved'
    ): array {
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        $summary = [
            'modules_created' => 0,
            'quizzes_created' => 0,
            'myths_created' => 0,
            'course_titles' => [],
            'items' => [],
        ];

        $context = [
            'actor' => $actor,
            'default_category_id' => $defaultCategoryId,
            'course_title_override' => $courseTitleOverride ? trim($courseTitleOverride) : null,
            'is_featured' => $isFeatured,
            'review_status' => $reviewStatus,
        ];

        if ($ext === 'json') {
            $raw = file_get_contents($path);
            $decoded = json_decode((string) $raw, true);
            if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
                throw new RuntimeException('Invalid JSON file: ' . json_last_error_msg());
            }
            $this->processJsonPayload($decoded, $context, $summary);
        } elseif ($ext === 'csv' || $ext === 'txt') {
            $rows = $this->parseCsv($path);
            $this->processTabularRows($rows, $context, $summary);
        } elseif ($ext === 'xlsx') {
            $sheets = $this->parseXlsx($path);
            foreach ($sheets as $rows) {
                $this->processTabularRows($rows, $context, $summary);
            }
        } else {
            throw new RuntimeException("Unsupported file extension .{$ext}. Please upload .json, .csv, or .xlsx.");
        }

        $summary['course_titles'] = array_values(array_unique(array_filter($summary['course_titles'])));

        return $summary;
    }

    protected function processJsonPayload(array $payload, array $context, array &$summary): void
    {
        // Case 1: Flat list of items (array of myth objects, quiz questions, or modules)
        if (array_is_list($payload) && !empty($payload) && is_array($payload[0])) {
            $first = $payload[0];

            // Flat list of myth busters
            if (isset($first['myth_statement']) || isset($first['myth'])) {
                foreach ($payload as $myth) {
                    $this->createMyth($myth, $context, $summary);
                }
                return;
            }

            // Flat list of quiz questions -> create one interactive quiz resource
            if (isset($first['question']) && isset($first['options'])) {
                $courseTitle = $context['course_title_override'];
                $this->createQuizResource([
                    'title' => $courseTitle ? "{$courseTitle} — Knowledge Check" : 'Imported Interactive Quiz',
                    'course_title' => $courseTitle,
                    'summary' => 'Interactive knowledge check quiz unpacked via E-Studio Smart Upload.',
                    'questions' => $payload,
                ], $context, $summary);
                return;
            }

            // Flat list of modules/courses
            foreach ($payload as $idx => $item) {
                if (is_array($item)) {
                    $this->createModuleResource($item, $idx + 1, $context, $summary);
                }
            }
            return;
        }

        // Case 2: Structured master object
        $courseTitle = $context['course_title_override']
            ?: ($payload['course_title'] ?? $payload['course']['title'] ?? null);
        $courseGroupSlug = $courseTitle ? Str::slug($courseTitle) . '-' . strtolower(Str::random(4)) : null;

        $baseContext = array_merge($context, [
            'course_title' => $courseTitle,
            'course_group_slug' => $courseGroupSlug,
            'default_category_id' => $this->resolveCategoryId($payload['category'] ?? null, $context['default_category_id']),
            'is_featured' => (bool) ($payload['is_featured'] ?? $context['is_featured']),
        ]);

        // Unpack modules / sections
        $modules = $payload['modules'] ?? $payload['sections'] ?? $payload['course']['modules'] ?? [];
        if (is_array($modules) && !empty($modules)) {
            foreach ($modules as $idx => $module) {
                if (!is_array($module)) {
                    continue;
                }
                $module['course_title'] = $module['course_title'] ?? $courseTitle;
                $module['course_group_slug'] = $module['course_group_slug'] ?? $courseGroupSlug;
                $this->createModuleResource($module, (int) ($module['module_order'] ?? ($idx + 1)), $baseContext, $summary);
            }
        } elseif (!empty($payload['body_content']) && is_string($payload['body_content'])) {
            // Single course body with ## Module / ## Section headings -> auto-split!
            $splitModules = $this->splitMarkdownIntoModules($payload['body_content'], $courseTitle ?: ($payload['title'] ?? 'Course'));
            foreach ($splitModules as $idx => $mod) {
                $mod['course_title'] = $courseTitle ?: ($payload['title'] ?? null);
                $mod['course_group_slug'] = $courseGroupSlug ?: ($mod['course_title'] ? Str::slug($mod['course_title']) . '-' . strtolower(Str::random(4)) : null);
                $this->createModuleResource($mod, $idx + 1, $baseContext, $summary);
            }
        }

        // Multiple courses array
        if (!empty($payload['courses']) && is_array($payload['courses'])) {
            foreach ($payload['courses'] as $courseObj) {
                if (is_array($courseObj)) {
                    $this->processJsonPayload($courseObj, $context, $summary);
                }
            }
        }

        // Unpack quizzes
        $quizzes = [];
        if (!empty($payload['quizzes']) && is_array($payload['quizzes'])) {
            $quizzes = $payload['quizzes'];
        } elseif (!empty($payload['quiz']) && is_array($payload['quiz'])) {
            $quizzes = array_is_list($payload['quiz']) && isset($payload['quiz'][0]['question'])
                ? [['title' => $courseTitle ? "{$courseTitle} — Final Quiz" : 'Course Quiz', 'questions' => $payload['quiz']]]
                : [$payload['quiz']];
        } elseif (!empty($payload['quiz_questions']) && is_array($payload['quiz_questions'])) {
            $quizzes = [['title' => $courseTitle ? "{$courseTitle} — Final Quiz" : 'Course Quiz', 'questions' => $payload['quiz_questions']]];
        }

        $nextOrder = count($modules) + 1;
        foreach ($quizzes as $quiz) {
            if (!is_array($quiz)) {
                continue;
            }
            $quiz['course_title'] = $quiz['course_title'] ?? $courseTitle;
            $quiz['course_group_slug'] = $quiz['course_group_slug'] ?? $courseGroupSlug;
            $quiz['module_order'] = $quiz['module_order'] ?? $nextOrder++;
            $this->createQuizResource($quiz, $baseContext, $summary);
        }

        // Unpack myth busters
        $myths = $payload['myths'] ?? $payload['myth_busters'] ?? $payload['myths_and_facts'] ?? [];
        if (is_array($myths)) {
            foreach ($myths as $myth) {
                if (is_array($myth)) {
                    $this->createMyth($myth, $baseContext, $summary);
                }
            }
        }
    }

    protected function processTabularRows(array $rows, array $context, array &$summary): void
    {
        if (empty($rows)) {
            return;
        }

        $courseGroupSlugs = [];
        $moduleCounters = [];
        $groupedQuizQuestions = [];

        foreach ($rows as $row) {
            $type = strtolower(trim((string) ($row['type'] ?? $row['content_type'] ?? '')));

            // Auto-detect row type when no explicit `type` column is present
            if ($type === '') {
                if (!empty($row['myth_statement']) || !empty($row['myth'])) {
                    $type = 'myth';
                } elseif (!empty($row['question']) && (!empty($row['option_a']) || !empty($row['options']))) {
                    $type = 'quiz_question';
                } elseif (!empty($row['title']) || !empty($row['body_content']) || !empty($row['content'])) {
                    $type = 'module';
                } else {
                    continue;
                }
            }

            if (in_array($type, ['myth', 'myth_buster', 'myths'], true)) {
                $this->createMyth($row, $context, $summary);
                continue;
            }

            if (in_array($type, ['quiz_question', 'quiz', 'question'], true)) {
                $courseTitle = $context['course_title_override'] ?: trim((string) ($row['course_title'] ?? $row['course'] ?? ''));
                $quizTitle = trim((string) ($row['quiz_title'] ?? $row['title'] ?? ($courseTitle ? "{$courseTitle} — Knowledge Check" : 'Interactive Quiz')));
                $key = strtolower($quizTitle . '|' . $courseTitle);

                if (!isset($groupedQuizQuestions[$key])) {
                    $groupedQuizQuestions[$key] = [
                        'title' => $quizTitle,
                        'course_title' => $courseTitle ?: null,
                        'summary' => trim((string) ($row['summary'] ?? 'Interactive quiz unpacked via E-Studio Smart Upload.')),
                        'category' => $row['category'] ?? null,
                        'read_time_minutes' => (int) ($row['read_time_minutes'] ?? 5),
                        'module_order' => !empty($row['module_order']) ? (int) $row['module_order'] : null,
                        'questions' => [],
                    ];
                }

                $q = $this->extractQuestionFromRow($row);
                if ($q) {
                    $groupedQuizQuestions[$key]['questions'][] = $q;
                }
                continue;
            }

            // Default: module / course / lesson / article / step_by_step_guide
            $courseTitle = $context['course_title_override'] ?: trim((string) ($row['course_title'] ?? $row['course'] ?? ''));
            $groupSlug = null;
            $order = null;

            if ($courseTitle !== '') {
                $courseKey = strtolower($courseTitle);
                if (!isset($courseGroupSlugs[$courseKey])) {
                    $courseGroupSlugs[$courseKey] = Str::slug($courseTitle) . '-' . strtolower(Str::random(4));
                    $moduleCounters[$courseKey] = 0;
                }
                $groupSlug = $courseGroupSlugs[$courseKey];
                $moduleCounters[$courseKey]++;
                $order = !empty($row['module_order']) ? (int) $row['module_order'] : $moduleCounters[$courseKey];
            }

            $this->createModuleResource([
                'title' => trim((string) ($row['title'] ?? $row['module_title'] ?? 'Untitled Module')),
                'course_title' => $courseTitle ?: null,
                'course_group_slug' => $groupSlug,
                'module_order' => $order,
                'format' => $row['format'] ?? ($type === 'step_by_step_guide' ? 'step_by_step_guide' : 'article'),
                'summary' => trim((string) ($row['summary'] ?? '')),
                'body_content' => (string) ($row['body_content'] ?? $row['content'] ?? ''),
                'video_url' => $row['video_url'] ?? null,
                'read_time_minutes' => (int) ($row['read_time_minutes'] ?? 5),
                'category' => $row['category'] ?? null,
            ], $order ?? 1, $context, $summary);
        }

        // Flush grouped quiz questions into standalone Quiz EducationalResources
        foreach ($groupedQuizQuestions as $quizGroup) {
            if (empty($quizGroup['questions'])) {
                continue;
            }
            $courseTitle = $quizGroup['course_title'];
            if ($courseTitle) {
                $courseKey = strtolower($courseTitle);
                if (!isset($courseGroupSlugs[$courseKey])) {
                    $courseGroupSlugs[$courseKey] = Str::slug($courseTitle) . '-' . strtolower(Str::random(4));
                    $moduleCounters[$courseKey] = 0;
                }
                $quizGroup['course_group_slug'] = $courseGroupSlugs[$courseKey];
                $moduleCounters[$courseKey]++;
                $quizGroup['module_order'] = $quizGroup['module_order'] ?: $moduleCounters[$courseKey];
            }
            $this->createQuizResource($quizGroup, $context, $summary);
        }
    }

    protected function createModuleResource(array $item, int $order, array $context, array &$summary): void
    {
        $title = trim((string) ($item['title'] ?? ''));
        $body = trim((string) ($item['body_content'] ?? $item['content'] ?? ''));
        if ($title === '' && $body === '') {
            return;
        }
        if ($title === '') {
            $title = "Module {$order}";
        }
        if ($body === '') {
            $body = $item['summary'] ?? $title;
        }

        $format = strtolower((string) ($item['format'] ?? 'article'));
        if (!in_array($format, ['article', 'step_by_step_guide', 'video', 'infographic', 'quiz'], true)) {
            $format = 'article';
        }

        $courseTitle = $item['course_title'] ?? $context['course_title'] ?? null;
        $courseGroupSlug = $item['course_group_slug'] ?? $context['course_group_slug'] ?? null;
        if ($courseTitle && !$courseGroupSlug) {
            $courseGroupSlug = Str::slug($courseTitle) . '-' . strtolower(Str::random(4));
        }

        $categoryId = $this->resolveCategoryId($item['category'] ?? null, $context['default_category_id']);
        $summaryText = trim((string) ($item['summary'] ?? ''));
        if ($summaryText === '') {
            $summaryText = Str::limit(strip_tags(str_replace(["\r", "\n", '#'], ' ', $body)), 180);
        }

        $isApproved = ($context['review_status'] ?? 'approved') === 'approved';

        $resource = EducationalResource::create([
            'category_id' => $categoryId,
            'author_id' => $context['actor']->id,
            'reviewed_by_health_pro_id' => $isApproved ? $context['actor']->id : null,
            'review_status' => $context['review_status'] ?? 'approved',
            'format' => $format,
            'title' => Str::limit($title, 200, ''),
            'slug' => Str::slug(Str::limit($title, 80, '')) . '-' . strtolower(Str::random(4)),
            'course_group_slug' => $courseGroupSlug,
            'course_title' => $courseTitle ? Str::limit($courseTitle, 200, '') : null,
            'module_order' => $courseGroupSlug ? $order : null,
            'summary' => Str::limit($summaryText, 500, ''),
            'body_content' => $body,
            'video_url' => !empty($item['video_url']) ? $item['video_url'] : null,
            'quiz_questions' => !empty($item['quiz_questions']) && is_array($item['quiz_questions']) ? $item['quiz_questions'] : null,
            'read_time_minutes' => max(1, (int) ($item['read_time_minutes'] ?? 5)),
            'is_featured' => (bool) ($item['is_featured'] ?? ($context['is_featured'] && $order === 1)),
            'offline_cacheable' => true,
        ]);

        $summary['modules_created']++;
        if ($courseTitle) {
            $summary['course_titles'][] = $courseTitle;
        }
        $summary['items'][] = [
            'type' => 'module',
            'id' => $resource->id,
            'title' => $resource->title,
            'slug' => $resource->slug,
            'course_title' => $resource->course_title,
        ];
    }

    protected function createQuizResource(array $quiz, array $context, array &$summary): void
    {
        $questions = [];
        foreach (($quiz['questions'] ?? $quiz['quiz_questions'] ?? []) as $q) {
            if (!is_array($q)) {
                continue;
            }
            $normalized = $this->normalizeQuestion($q);
            if ($normalized) {
                $questions[] = $normalized;
            }
        }

        if (empty($questions)) {
            return;
        }

        $title = trim((string) ($quiz['title'] ?? 'Interactive Knowledge Check'));
        $courseTitle = $quiz['course_title'] ?? $context['course_title'] ?? null;
        $courseGroupSlug = $quiz['course_group_slug'] ?? $context['course_group_slug'] ?? null;
        $categoryId = $this->resolveCategoryId($quiz['category'] ?? null, $context['default_category_id']);

        $isApproved = ($context['review_status'] ?? 'approved') === 'approved';

        $resource = EducationalResource::create([
            'category_id' => $categoryId,
            'author_id' => $context['actor']->id,
            'reviewed_by_health_pro_id' => $isApproved ? $context['actor']->id : null,
            'review_status' => $context['review_status'] ?? 'approved',
            'format' => 'quiz',
            'title' => Str::limit($title, 200, ''),
            'slug' => Str::slug(Str::limit($title, 80, '')) . '-' . strtolower(Str::random(4)),
            'course_group_slug' => $courseGroupSlug,
            'course_title' => $courseTitle ? Str::limit($courseTitle, 200, '') : null,
            'module_order' => $courseGroupSlug ? ((int) ($quiz['module_order'] ?? 99)) : null,
            'summary' => Str::limit(trim((string) ($quiz['summary'] ?? 'Test your knowledge with this interactive quiz.')), 500, ''),
            'body_content' => trim((string) ($quiz['body_content'] ?? 'Complete the interactive questions below to test your understanding and earn your completion badge.')),
            'quiz_questions' => $questions,
            'read_time_minutes' => max(1, (int) ($quiz['read_time_minutes'] ?? 5)),
            'is_featured' => false,
            'offline_cacheable' => true,
        ]);

        $summary['quizzes_created']++;
        if ($courseTitle) {
            $summary['course_titles'][] = $courseTitle;
        }
        $summary['items'][] = [
            'type' => 'quiz',
            'id' => $resource->id,
            'title' => $resource->title,
            'slug' => $resource->slug,
            'questions_count' => count($questions),
        ];
    }

    protected function createMyth(array $row, array $context, array &$summary): void
    {
        $myth = trim((string) ($row['myth_statement'] ?? $row['myth'] ?? ''));
        $fact = trim((string) ($row['fact_explanation'] ?? $row['fact'] ?? ''));
        if ($myth === '' || $fact === '') {
            return;
        }

        $categoryId = $this->resolveCategoryId($row['category'] ?? null, $context['default_category_id']);
        $locale = trim((string) ($row['locale'] ?? 'en')) ?: 'en';

        $record = MythAndFact::firstOrCreate(
            ['myth_statement' => $myth, 'locale' => $locale],
            [
                'fact_explanation' => $fact,
                'category_id' => $categoryId,
                'verified_by_id' => $context['actor']->id,
            ]
        );

        $summary['myths_created']++;
        $summary['items'][] = [
            'type' => 'myth',
            'id' => $record->id,
            'title' => $record->myth_statement,
        ];
    }

    protected function extractQuestionFromRow(array $row): ?array
    {
        $questionText = trim((string) ($row['question'] ?? ''));
        if ($questionText === '') {
            return null;
        }

        $options = [];
        if (!empty($row['options']) && is_string($row['options'])) {
            $decoded = json_decode($row['options'], true);
            $options = is_array($decoded)
                ? $decoded
                : array_values(array_filter(array_map('trim', explode('|', $row['options']))));
        } else {
            foreach (['option_a', 'option_b', 'option_c', 'option_d'] as $optKey) {
                if (isset($row[$optKey]) && trim((string) $row[$optKey]) !== '') {
                    $options[] = trim((string) $row[$optKey]);
                }
            }
        }

        if (count($options) < 2) {
            return null;
        }

        $correctRaw = $row['correct_index'] ?? $row['correct_answer'] ?? 0;
        if (is_string($correctRaw) && !is_numeric($correctRaw)) {
            $letterMap = ['a' => 0, 'b' => 1, 'c' => 2, 'd' => 3];
            $correctIndex = $letterMap[strtolower(trim($correctRaw))] ?? 0;
        } else {
            $correctIndex = max(0, min(count($options) - 1, (int) $correctRaw));
        }

        return [
            'question' => $questionText,
            'options' => array_values($options),
            'correct_index' => $correctIndex,
            'explanation' => trim((string) ($row['explanation'] ?? '')),
        ];
    }

    protected function normalizeQuestion(array $q): ?array
    {
        $questionText = trim((string) ($q['question'] ?? ''));
        $options = isset($q['options']) && is_array($q['options'])
            ? array_values(array_filter(array_map(fn ($o) => trim((string) $o), $q['options']), fn ($o) => $o !== ''))
            : [];

        if ($questionText === '' || count($options) < 2) {
            return null;
        }

        $correctIndex = max(0, min(count($options) - 1, (int) ($q['correct_index'] ?? 0)));

        return [
            'question' => $questionText,
            'options' => $options,
            'correct_index' => $correctIndex,
            'explanation' => trim((string) ($q['explanation'] ?? '')),
        ];
    }

    protected function splitMarkdownIntoModules(string $markdown, string $fallbackTitle): array
    {
        $parts = preg_split('/^##\s+/m', $markdown);
        if (!$parts || count($parts) <= 1) {
            return [[
                'title' => $fallbackTitle,
                'body_content' => trim($markdown),
            ]];
        }

        $modules = [];
        foreach ($parts as $idx => $part) {
            $trimmed = trim($part);
            if ($trimmed === '') {
                continue;
            }
            if ($idx === 0 && !str_starts_with(trim($markdown), '##')) {
                continue;
            }
            $lines = preg_split('/\r?\n/', $trimmed);
            $heading = trim(array_shift($lines));
            $body = trim(implode("\n", $lines));
            $modules[] = [
                'title' => $heading ?: "{$fallbackTitle} — Part " . (count($modules) + 1),
                'body_content' => $body ?: $heading,
            ];
        }

        return !empty($modules) ? $modules : [['title' => $fallbackTitle, 'body_content' => trim($markdown)]];
    }

    protected function resolveCategoryId(?string $categoryNameOrSlug, int $fallbackId): int
    {
        if (!$categoryNameOrSlug || trim($categoryNameOrSlug) === '') {
            return $fallbackId;
        }
        $needle = strtolower(trim($categoryNameOrSlug));
        $found = EducationalCategory::whereRaw('LOWER(slug) = ?', [$needle])
            ->orWhereRaw('LOWER(name) = ?', [$needle])
            ->first();

        return $found ? $found->id : $fallbackId;
    }

    protected function parseCsv(string $path): array
    {
        $handle = fopen($path, 'r');
        if (!$handle) {
            throw new RuntimeException('Unable to open uploaded CSV file.');
        }

        $headers = null;
        $rows = [];

        while (($data = fgetcsv($handle)) !== false) {
            if ($headers === null) {
                $headers = array_map(function ($h) {
                    $h = preg_replace('/^\xEF\xBB\xBF/', '', (string) $h);
                    return strtolower(trim(str_replace([' ', '-'], '_', $h)));
                }, $data);
                continue;
            }
            if (count(array_filter($data, fn ($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }
            $assoc = [];
            foreach ($headers as $idx => $key) {
                if ($key !== '') {
                    $assoc[$key] = $data[$idx] ?? '';
                }
            }
            $rows[] = $assoc;
        }

        fclose($handle);
        return $rows;
    }

    /**
     * Native PHP XLSX reader (ZipArchive + SimpleXML) — reads all worksheets.
     */
    protected function parseXlsx(string $path): array
    {
        $zip = new ZipArchive();
        if ($zip->open($path) !== true) {
            throw new RuntimeException('Unable to open Excel (.xlsx) archive.');
        }

        $sharedStrings = [];
        $sharedXml = $zip->getFromName('xl/sharedStrings.xml');
        if ($sharedXml !== false) {
            $xml = @simplexml_load_string($sharedXml);
            if ($xml && isset($xml->si)) {
                foreach ($xml->si as $si) {
                    if (isset($si->t)) {
                        $sharedStrings[] = (string) $si->t;
                    } elseif (isset($si->r)) {
                        $text = '';
                        foreach ($si->r as $run) {
                            $text .= (string) $run->t;
                        }
                        $sharedStrings[] = $text;
                    } else {
                        $sharedStrings[] = '';
                    }
                }
            }
        }

        $sheets = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if (!preg_match('#^xl/worksheets/sheet\d+\.xml$#', $name)) {
                continue;
            }

            $sheetXml = $zip->getFromIndex($i);
            if ($sheetXml === false) {
                continue;
            }

            $xml = @simplexml_load_string($sheetXml);
            if (!$xml || !isset($xml->sheetData->row)) {
                continue;
            }

            $headers = null;
            $sheetRows = [];

            foreach ($xml->sheetData->row as $rowNode) {
                $rowCells = [];
                foreach ($rowNode->c as $cell) {
                    $ref = (string) $cell['r'];
                    $colLetters = preg_replace('/\d+/', '', $ref);
                    $colIndex = $this->excelColumnToIndex($colLetters);
                    $cellType = (string) $cell['t'];

                    if ($cellType === 's') {
                        $val = $sharedStrings[(int) $cell->v] ?? '';
                    } elseif ($cellType === 'inlineStr') {
                        $val = (string) ($cell->is->t ?? '');
                    } else {
                        $val = (string) ($cell->v ?? '');
                    }

                    $rowCells[$colIndex] = $val;
                }

                if (empty($rowCells)) {
                    continue;
                }

                $maxCol = max(array_keys($rowCells));
                $ordered = [];
                for ($c = 0; $c <= $maxCol; $c++) {
                    $ordered[] = $rowCells[$c] ?? '';
                }

                if ($headers === null) {
                    $headers = array_map(
                        fn ($h) => strtolower(trim(str_replace([' ', '-'], '_', (string) $h))),
                        $ordered
                    );
                    continue;
                }

                if (count(array_filter($ordered, fn ($v) => trim((string) $v) !== '')) === 0) {
                    continue;
                }

                $assoc = [];
                foreach ($headers as $idx => $key) {
                    if ($key !== '') {
                        $assoc[$key] = $ordered[$idx] ?? '';
                    }
                }
                $sheetRows[] = $assoc;
            }

            if (!empty($sheetRows)) {
                $sheets[] = $sheetRows;
            }
        }

        $zip->close();
        return $sheets;
    }

    protected function excelColumnToIndex(string $letters): int
    {
        $letters = strtoupper($letters);
        $index = 0;
        $len = strlen($letters);
        for ($i = 0; $i < $len; $i++) {
            $index = $index * 26 + (ord($letters[$i]) - ord('A') + 1);
        }
        return max(0, $index - 1);
    }
}
