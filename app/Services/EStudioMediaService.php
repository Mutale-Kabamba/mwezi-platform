<?php

namespace App\Services;

use App\Models\EducationalResource;
use Illuminate\Http\UploadedFile;

class EStudioMediaService
{
    /**
     * Normalize a user-supplied video URL (YouTube, Vimeo, or direct link).
     */
    public function normalizeVideoUrl(?string $rawUrl): ?string
    {
        $url = trim((string) $rawUrl);
        if ($url === '') {
            return null;
        }

        if (!str_starts_with($url, 'http://') && !str_starts_with($url, 'https://') && !str_starts_with($url, '/')) {
            $url = 'https://' . $url;
        }

        return $url;
    }

    /**
     * Store an uploaded video lesson file on local storage and return its streaming URL.
     */
    public function storeVideoFile(UploadedFile $file): string
    {
        $path = $file->store('lesson-videos', 'local');

        return '/learn/video/' . basename($path);
    }

    /**
     * Store downloadable lesson attachments consistently using the real schema columns.
     *
     * @param  array<int, UploadedFile>  $files
     */
    public function storeAttachments(EducationalResource $resource, array $files, int $userId): void
    {
        foreach ($files as $file) {
            if (!$file instanceof UploadedFile) {
                continue;
            }

            $path = $file->store('lesson-materials', 'local');
            $resource->attachments()->create([
                'uploaded_by' => $userId,
                'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                'original_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'file_extension' => strtolower($file->getClientOriginalExtension()),
                'mime_type' => $file->getClientMimeType(),
                'file_size' => $file->getSize() ?: 0,
            ]);
        }
    }
}
