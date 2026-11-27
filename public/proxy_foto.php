<?php
// Proxy Seguro de Imagens — FutLendas (resolve CORS do S3 para recorte local no Canvas/IA)
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: *');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$url = $_GET['url'] ?? '';
if (empty($url) || !filter_var($url, FILTER_VALIDATE_URL)) {
    http_response_code(400);
    echo json_encode(['error' => 'URL de imagem invalida']);
    exit;
}

$scheme = parse_url($url, PHP_URL_SCHEME);
if (!in_array($scheme, ['http', 'https'], true)) {
    http_response_code(400);
    echo json_encode(['error' => 'Esquema nao suportado']);
    exit;
}

$ctx = stream_context_create([
    'http' => [
        'timeout' => 15,
        'header'  => "User-Agent: Mozilla/5.0 (FutLendas Image Proxy)\r\n"
    ],
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
    ]
]);

$imgData = @file_get_contents($url, false, $ctx);
if ($imgData === false) {
    http_response_code(502);
    echo json_encode(['error' => 'Falha ao baixar imagem remota']);
    exit;
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->buffer($imgData) ?: 'image/jpeg';

header('Content-Type: ' . $mime);
header('Cache-Control: public, max-age=86400');
echo $imgData;
exit;
