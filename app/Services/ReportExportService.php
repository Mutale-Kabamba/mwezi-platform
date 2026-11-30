<?php

namespace App\Services;

use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;
use ZipArchive;

class ReportExportService
{
    /**
     * Export tabular report data as CSV, Excel (.xlsx), or PDF (.pdf).
     */
    public function export(string $title, string $slug, array $headers, array $rows, string $format = 'csv'): Response
    {
        $format = strtolower(trim($format));
        $date = now()->format('Y-m-d');

        return match ($format) {
            'xlsx', 'excel' => $this->toXlsx($title, "mwezi-{$slug}-report-{$date}.xlsx", $headers, $rows),
            'pdf' => $this->toPdf($title, "mwezi-{$slug}-report-{$date}.pdf", $headers, $rows),
            default => $this->toCsv("mwezi-{$slug}-report-{$date}.csv", $headers, $rows),
        };
    }

    protected function toCsv(string $filename, array $headers, array $rows): StreamedResponse
    {
        return response()->streamDownload(function () use ($headers, $rows) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM for clean Excel display
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers);
            foreach ($rows as $row) {
                fputcsv($out, $row);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Build a genuine Office Open XML (.xlsx) workbook using PHP ZipArchive.
     */
    protected function toXlsx(string $sheetTitle, string $filename, array $headers, array $rows): Response
    {
        $safeSheetName = preg_replace('/[\\\\\/\?\*\[\]:]/', '', substr($sheetTitle, 0, 31)) ?: 'Report';

        $sheetRowsXml = '';
        $allRows = array_merge([$headers], $rows);

        foreach ($allRows as $rIdx => $row) {
            $rowNum = $rIdx + 1;
            $styleAttr = $rIdx === 0 ? ' s="1"' : '';
            $cellsXml = '';
            foreach (array_values($row) as $cIdx => $val) {
                $col = $this->colLetter($cIdx);
                $text = htmlspecialchars((string) ($val ?? ''), ENT_XML1 | ENT_QUOTES, 'UTF-8');
                $cellsXml .= "<c r=\"{$col}{$rowNum}\" t=\"inlineStr\"{$styleAttr}><is><t>{$text}</t></is></c>";
            }
            $sheetRowsXml .= "<row r=\"{$rowNum}\">{$cellsXml}</row>";
        }

        $tmpPath = tempnam(sys_get_temp_dir(), 'mwezi_xlsx_') . '.xlsx';
        $zip = new ZipArchive();
        $zip->open($tmpPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            . '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            . '<Default Extension="xml" ContentType="application/xml"/>'
            . '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            . '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            . '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            . '</Types>');

        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            . '</Relationships>');

        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            . '<sheets><sheet name="' . htmlspecialchars($safeSheetName, ENT_XML1, 'UTF-8') . '" sheetId="1" r:id="rId1"/></sheets>'
            . '</workbook>');

        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            . '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            . '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            . '</Relationships>');

        $zip->addFromString('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<fonts count="2">'
            . '<font><sz val="11"/><name val="Calibri"/></font>'
            . '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
            . '</fonts>'
            . '<fills count="3">'
            . '<fill><patternFill patternType="none"/></fill>'
            . '<fill><patternFill patternType="gray125"/></fill>'
            . '<fill><patternFill patternType="solid"><fgColor rgb="FF7C3AED"/></patternFill></fill>'
            . '</fills>'
            . '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            . '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            . '<cellXfs count="2">'
            . '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            . '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
            . '</cellXfs>'
            . '</styleSheet>');

        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . "<sheetData>{$sheetRowsXml}</sheetData>"
            . '</worksheet>');

        $zip->close();

        $binary = file_get_contents($tmpPath);
        @unlink($tmpPath);

        return response($binary, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /**
     * Build a clean landscape A4 PDF 1.4 tabular report natively in pure PHP.
     */
    protected function toPdf(string $title, string $filename, array $headers, array $rows): Response
    {
        $pageWidth = 842;  // A4 landscape
        $pageHeight = 595;
        $marginX = 36;
        $usableWidth = $pageWidth - ($marginX * 2);
        $colCount = max(1, count($headers));
        $colWidth = $usableWidth / $colCount;
        $maxChars = max(10, (int) floor($colWidth / 5.2));

        $rowsPerPage = 24;
        $chunks = empty($rows) ? [[]] : array_chunk($rows, $rowsPerPage);
        $totalPages = count($chunks);
        $generatedAt = now()->format('Y-m-d H:i') . ' UTC';

        $pageStreams = [];

        foreach ($chunks as $pageIdx => $pageRows) {
            $stream = '';

            // Purple Header Banner
            $stream .= "0.486 0.227 0.929 rg\n";
            $stream .= "0 " . ($pageHeight - 62) . " {$pageWidth} 62 re f\n";

            // Title & timestamp in white
            $stream .= "1 1 1 rg\n";
            $stream .= "BT /F2 15 Tf {$marginX} " . ($pageHeight - 30) . " Td (" . $this->pdfEscape("Mwezi Platform — {$title}") . ") Tj ET\n";
            $stream .= "BT /F1 9 Tf {$marginX} " . ($pageHeight - 47) . " Td (" . $this->pdfEscape("Generated: {$generatedAt}   |   Total Records: " . count($rows)) . ") Tj ET\n";

            // Table Header Row Background
            $tableTop = $pageHeight - 86;
            $rowHeight = 19;
            $stream .= "0.94 0.91 0.99 rg\n";
            $stream .= "{$marginX} " . ($tableTop - $rowHeight) . " {$usableWidth} {$rowHeight} re f\n";

            // Table Header Text
            $stream .= "0.18 0.15 0.22 rg\n";
            foreach (array_values($headers) as $cIdx => $h) {
                $x = $marginX + ($cIdx * $colWidth) + 4;
                $y = $tableTop - 13;
                $label = $this->pdfEscape($this->truncate((string) $h, $maxChars));
                $stream .= "BT /F2 8.5 Tf {$x} {$y} Td ({$label}) Tj ET\n";
            }

            // Data Rows
            $yCursor = $tableTop - $rowHeight;
            if (empty($pageRows)) {
                $stream .= "0.45 0.42 0.50 rg\n";
                $stream .= "BT /F1 10 Tf {$marginX} " . ($yCursor - 22) . " Td (No records available for this report yet.) Tj ET\n";
            } else {
                foreach ($pageRows as $rIdx => $row) {
                    $yCursor -= $rowHeight;
                    if ($rIdx % 2 === 1) {
                        $stream .= "0.97 0.97 0.99 rg\n";
                        $stream .= "{$marginX} {$yCursor} {$usableWidth} {$rowHeight} re f\n";
                    }
                    // Subtle row divider
                    $stream .= "0.88 0.88 0.92 RG 0.4 w {$marginX} {$yCursor} m " . ($marginX + $usableWidth) . " {$yCursor} l S\n";

                    $stream .= "0.18 0.15 0.22 rg\n";
                    foreach (array_values($row) as $cIdx => $val) {
                        if ($cIdx >= $colCount) {
                            break;
                        }
                        $x = $marginX + ($cIdx * $colWidth) + 4;
                        $textY = $yCursor + 6;
                        $cellText = $this->pdfEscape($this->truncate((string) ($val ?? ''), $maxChars));
                        $stream .= "BT /F1 8 Tf {$x} {$textY} Td ({$cellText}) Tj ET\n";
                    }
                }
            }

            // Footer with page number
            $pageNum = $pageIdx + 1;
            $stream .= "0.45 0.42 0.50 rg\n";
            $stream .= "BT /F1 8.5 Tf {$marginX} 20 Td (" . $this->pdfEscape("Mwezi Platform Confidential M&E Report") . ") Tj ET\n";
            $stream .= "BT /F1 8.5 Tf " . ($pageWidth - $marginX - 65) . " 20 Td (" . $this->pdfEscape("Page {$pageNum} of {$totalPages}") . ") Tj ET\n";

            $pageStreams[] = $stream;
        }

        $pdf = $this->assemblePdf($pageStreams, $pageWidth, $pageHeight);

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    protected function assemblePdf(array $pageStreams, int $width, int $height): string
    {
        $objects = [];
        // 1: Catalog, 2: Pages, 3: Font Helvetica, 4: Font Helvetica-Bold
        $objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
        $objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
        $objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

        $pageIds = [];
        $nextId = 5;

        foreach ($pageStreams as $stream) {
            $pageId = $nextId++;
            $contentId = $nextId++;
            $pageIds[] = "{$pageId} 0 R";

            $objects[$pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {$width} {$height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {$contentId} 0 R >>";
            $len = strlen($stream);
            $objects[$contentId] = "<< /Length {$len} >>\nstream\n{$stream}endstream";
        }

        $kids = implode(' ', $pageIds);
        $count = count($pageIds);
        $objects[2] = "<< /Type /Pages /Kids [{$kids}] /Count {$count} >>";

        ksort($objects);

        $output = "%PDF-1.4\n";
        $offsets = [0];

        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($output);
            $output .= "{$id} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($output);
        $totalObjs = count($objects) + 1;
        $output .= "xref\n0 {$totalObjs}\n";
        $output .= "0000000000 65535 f \n";
        for ($i = 1; $i < $totalObjs; $i++) {
            $output .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $output .= "trailer\n<< /Size {$totalObjs} /Root 1 0 R >>\n";
        $output .= "startxref\n{$xrefOffset}\n%%EOF";

        return $output;
    }

    protected function colLetter(int $index): string
    {
        $letter = '';
        $index++;
        while ($index > 0) {
            $mod = ($index - 1) % 26;
            $letter = chr(65 + $mod) . $letter;
            $index = (int) (($index - $mod) / 26);
        }
        return $letter;
    }

    protected function truncate(string $text, int $limit): string
    {
        $clean = preg_replace('/\s+/', ' ', trim($text));
        if (strlen($clean) <= $limit) {
            return $clean;
        }
        return substr($clean, 0, max(1, $limit - 2)) . '..';
    }

    protected function pdfEscape(string $text): string
    {
        // Convert non-ASCII characters to safe ASCII fallback for Type1 Helvetica
        $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        if ($ascii === false) {
            $ascii = preg_replace('/[^\x20-\x7E]/', '', $text);
        }
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $ascii);
    }
}
