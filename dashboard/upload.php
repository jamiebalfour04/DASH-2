<?php
require_once __DIR__.'/dashboard.php';
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function dashUploadError($status, $message) {
  http_response_code($status);
  echo json_encode(['success' => false, 'error' => $message]);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') dashUploadError(405, 'Use POST.');
$login = $_SESSION['DASH_LOGIN'] ?? [];
if (empty($login['USER']) || !isset($login['CONFIG']) ||
    !preg_match('/^[a-f0-9]{40}$/D', $login['TEMPORARY_PATH'] ?? '') ||
    ($_SERVER['HTTP_X_JBEDIT_UPLOAD'] ?? '') !== '1' ||
    ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') {
  dashUploadError(403, 'Sign in and open a post before uploading.');
}

$file = $_FILES['file'] ?? [];
if (($file['error'] ?? null) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
  dashUploadError(400, 'The upload failed. Check the server file size limit.');
}
$types = [
  'image' => ['image/jpeg'=>'jpg', 'image/png'=>'png', 'image/webp'=>'webp', 'image/gif'=>'gif', 'image/avif'=>'avif'],
  'media' => ['video/mp4'=>'mp4', 'video/webm'=>'webm', 'video/quicktime'=>'mov',
              'audio/mpeg'=>'mp3', 'audio/mp4'=>'m4a', 'audio/ogg'=>'ogg', 'audio/wav'=>'wav', 'audio/x-wav'=>'wav']
];
$kind = $_POST['type'] ?? '';
$tmp = $file['tmp_name'];
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp);
if (!is_string($kind) || !isset($types[$kind][$mime])) dashUploadError(415, 'Unsupported file type.');
if ($kind === 'image') {
  $info = @getimagesize($tmp);
  if (!$info || $info['mime'] !== $mime) dashUploadError(415, 'Invalid image.');
}

try {
  $dash = new Dash($login['CONFIG']);
  $folder = DashHelperFunctions::getTmpLocation();
  if (!$folder || !DASHBOARD_ASSETS_PATH) dashUploadError(500, 'Missing asset directory.');
  $directory = rtrim($_SERVER['DOCUMENT_ROOT'], '/').'/'.ltrim($folder, '/');
  if (!is_dir($directory) && !mkdir($directory, 0755, true) && !is_dir($directory)) {
    dashUploadError(500, 'Cannot create the temporary directory.');
  }
  $name = bin2hex(random_bytes(16)).'.'.$types[$kind][$mime];
  if (!move_uploaded_file($tmp, $directory.'/'.$name)) dashUploadError(500, 'Cannot store the file.');
  echo json_encode(['success'=>true, 'url'=>'/'.trim($folder, '/').'/'.$name]);
} catch (Throwable $error) {
  error_log($error->getMessage());
  dashUploadError(500, 'DASH could not process the upload.');
}
