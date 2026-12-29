<?php
declare(strict_types=1);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$indexPath = __DIR__ . '/index.html';
$html = file_get_contents($indexPath);

if ($html === false) {
    http_response_code(500);
    exit('Unable to load the site page.');
}

$slug = trim((string)($_GET['slug'] ?? ''));
$shareCode = trim((string)($_GET['share_code'] ?? ''));

if ($slug === '' && $shareCode === '') {
    http_response_code(404);
    echo $html;
    exit;
}

if ($shareCode !== '' && !preg_match('/^[a-f0-9]{16}$/', $shareCode)) {
    http_response_code(404);
    echo $html;
    exit;
}

if (!function_exists('curl_init')) {
    error_log('Article preview metadata unavailable: PHP cURL extension is not enabled.');
    http_response_code(503);
    echo $html;
    exit;
}

$articleEndpoint = $shareCode !== ''
    ? '/api/v1/articles/share/' . rawurlencode($shareCode)
    : '/api/v1/articles/' . rawurlencode($slug);
$request = curl_init('https://api.jantajournal.in' . $articleEndpoint);
curl_setopt_array($request, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 3,
    CURLOPT_TIMEOUT => 6,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => ['Accept: application/json']
]);

$response = curl_exec($request);
$curlError = curl_error($request);
$statusCode = (int)curl_getinfo($request, CURLINFO_HTTP_CODE);
curl_close($request);

if ($response === false) {
    error_log('Article preview API request failed: ' . $curlError);
    http_response_code(503);
    echo $html;
    exit;
}

$payload = json_decode($response, true);
$article = $payload['data'] ?? null;

if ($statusCode !== 200 || !is_array($article)) {
    http_response_code($statusCode === 404 ? 404 : 503);
    echo $html;
    exit;
}

$title = trim((string)($article['meta_title'] ?? ''));
if ($title === '') {
    $title = trim((string)($article['title'] ?? 'JANTA JOURNAL')) . ' — JANTA JOURNAL';
}

$description = trim((string)($article['meta_description'] ?? ''));
if ($description === '') {
    $description = trim((string)($article['short_description'] ?? $article['summary'] ?? $article['title'] ?? ''));
}

$image = trim((string)($article['featured_image'] ?? ''));
if ($image === '') {
    $image = trim((string)($article['og_image'] ?? ''));
}
if ($image === '') {
    $image = 'https://jantajournal.in/logo.png';
} elseif (strpos($image, '//') === 0) {
    $image = 'https:' . $image;
} elseif (!preg_match('/^https?:\/\//i', $image)) {
    $image = 'https://api.jantajournal.in/' . ltrim($image, '/');
}

$imageScheme = strtolower((string)parse_url($image, PHP_URL_SCHEME));
if (!in_array($imageScheme, ['http', 'https'], true)) {
    $image = 'https://jantajournal.in/logo.png';
}

$articleSlug = trim((string)($article['slug'] ?? $slug));
$articleUrl = 'https://jantajournal.in/article/' . rawurlencode($articleSlug);
$canonical = $articleUrl;
$shareUrl = $shareCode !== ''
    ? 'https://jantajournal.in/s/' . rawurlencode($shareCode)
    : $articleUrl;
$escape = static function ($value): string {
    return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
};

$metadata = sprintf(
    '<meta name="description" content="%s" />' . "\n" .
    '<link rel="canonical" href="%s" />' . "\n" .
    '<meta property="og:type" content="article" />' . "\n" .
    '<meta property="og:site_name" content="JANTA JOURNAL" />' . "\n" .
    '<meta property="og:url" content="%s" />' . "\n" .
    '<meta property="og:title" content="%s" />' . "\n" .
    '<meta property="og:description" content="%s" />' . "\n" .
    '<meta property="og:image" content="%s" />' . "\n" .
    '<meta name="twitter:card" content="summary_large_image" />' . "\n" .
    '<meta name="twitter:url" content="%s" />' . "\n" .
    '<meta name="twitter:title" content="%s" />' . "\n" .
    '<meta name="twitter:description" content="%s" />' . "\n" .
    '<meta name="twitter:image" content="%s" />' . "\n",
    $escape($description),
    $escape($canonical),
    $escape($shareUrl),
    $escape($title),
    $escape($description),
    $escape($image),
    $escape($shareUrl),
    $escape($title),
    $escape($description),
    $escape($image)
);

$html = preg_replace(
    '~<meta\s+(?:name|property)=["\'](?:description|og:[^"\']+|twitter:[^"\']+)["\'][^>]*>\s*~i',
    '',
    $html
);
$html = preg_replace_callback(
    '~<title>.*?</title>~is',
    static function () use ($escape, $title): string {
        return '<title>' . $escape($title) . '</title>';
    },
    $html,
    1
);
$html = preg_replace('~</head>~i', $metadata . '</head>', $html, 1);

echo $html;
