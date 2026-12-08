<?php

// Izinkan diakses dari origin lain (berguna kalau frontend & backend beda port saat development)
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Preflight request browser (opsional tapi aman untuk jaga-jaga)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Hanya metode POST yang diizinkan.']);
    exit;
}

if (!isset($_FILES['followers']) || !isset($_FILES['following'])) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Harap upload kedua file.']);
    exit;
}

if ($_FILES['followers']['error'] !== UPLOAD_ERR_OK || $_FILES['following']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Gagal upload file. Cek ukuran file (batas upload_max_filesize di php.ini).']);
    exit;
}

// Validasi ekstensi file (jangan cuma percaya atribut "accept" di HTML)
$followersExt = strtolower(pathinfo($_FILES['followers']['name'], PATHINFO_EXTENSION));
$followingExt = strtolower(pathinfo($_FILES['following']['name'], PATHINFO_EXTENSION));

if ($followersExt !== 'json' || $followingExt !== 'json') {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Kedua file harus berformat .json.']);
    exit;
}

$followersContent = file_get_contents($_FILES['followers']['tmp_name']);
$followingContent = file_get_contents($_FILES['following']['tmp_name']);

if ($followersContent === false || $followingContent === false) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Gagal membaca file.']);
    exit;
}

$followersData = json_decode($followersContent, true);
$followingData = json_decode($followingContent, true);

if ($followersData === null || $followingData === null) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Format JSON tidak valid. Pastikan file yang diupload benar-benar file export Instagram.']);
    exit;
}

/**
 * Instagram data export punya beberapa kemungkinan bentuk, tergantung versi export-nya:
 * 1. Array langsung: [ { "string_list_data": [ { "value": "username" } ] }, ... ]
 * 2. Dibungkus object: { "relationships_followers": [...] } atau { "relationships_following": [...] }
 * Fungsi generik ini menangani ketiganya sekaligus.
 */
function extractUsernames($data, $possibleKeys = []) {
    $usernames = [];

    // Kalau data berbentuk object dengan salah satu key yang mungkin (relationships_following, dst)
    if (is_array($data) && !empty($possibleKeys)) {
        foreach ($possibleKeys as $key) {
            if (isset($data[$key]) && is_array($data[$key])) {
                $data = $data[$key];
                break;
            }
        }
    }

    if (!is_array($data)) {
        return $usernames;
    }

    foreach ($data as $item) {
        if (isset($item['string_list_data'][0]['value'])) {
            $usernames[] = $item['string_list_data'][0]['value'];
        } elseif (isset($item['title'])) {
            $usernames[] = $item['title'];
        } elseif (isset($item['value'])) {
            $usernames[] = $item['value'];
        }
    }

    return $usernames;
}

$followers = extractUsernames($followersData, ['relationships_followers']);
$following = extractUsernames($followingData, ['relationships_following']);

if (empty($followers) && empty($following)) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Tidak ada data username yang bisa dibaca dari kedua file. Pastikan file yang diupload sesuai (followers_1.json dan following.json dari export Instagram).']);
    exit;
}

/**
 * Normalisasi username untuk dibandingkan: lowercase + hilangkan spasi/whitespace
 * tersembunyi di awal-akhir. Ini penting karena array_diff PHP itu strict/case-sensitive,
 * jadi perbedaan sekecil apapun (spasi, huruf besar-kecil) bisa bikin dua username yang
 * sebenarnya sama malah dianggap beda.
 */
function normalizeUsername($username) {
    return strtolower(trim($username));
}

// Buat map: username_normalized => username_asli (biar hasil akhir tetap tampilkan nama asli)
$followersNormalizedMap = [];
foreach ($followers as $u) {
    $followersNormalizedMap[normalizeUsername($u)] = $u;
}

$followingNormalizedMap = [];
foreach ($following as $u) {
    $followingNormalizedMap[normalizeUsername($u)] = $u;
}

// Akun yang kamu follow (normalized) tapi TIDAK ada di followers (normalized)
$notFollowBackKeys = array_values(array_diff(
    array_keys($followingNormalizedMap),
    array_keys($followersNormalizedMap)
));

// Kembalikan ke bentuk username asli (dengan huruf besar/kecil aslinya) untuk ditampilkan
$notFollowBack = array_map(function ($key) use ($followingNormalizedMap) {
    return $followingNormalizedMap[$key];
}, $notFollowBackKeys);

?>
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Hasil IG Tracker</title>
    <link rel="stylesheet" href="../style.css">
</head>
<body>
    <div class="container" style="margin-top: 50px;">
        <h2>📋 Daftar Akun yang Tidak Follow Balik</h2>
        <p><?php echo count($notFollowBack); ?> akun ditemukan</p>
        
        <div id="resultList">
            <?php if (empty($notFollowBack)): ?>
                <div class="list-item" style="justify-content:center; color:#4ade80;">✅ Semua akun membalas follow!</div>
            <?php else: ?>
                <?php foreach ($notFollowBack as $index => $username): ?>
                    <div class="list-item">
                        <span style="margin-right:12px; color:rgba(255,255,255,0.3)"><?php echo $index + 1; ?>.</span>
                        <span class="username">@<?php echo htmlspecialchars($username); ?></span>
                        <span class="status-label">tidak follow balik</span>
                    </div>
                <?php endforeach; ?>
            <?php endif; ?>
        </div>
        
        <br>
        <div style="text-align: center;">
            <a href="../index.html" class="link-btn" style="font-size: 1rem;">⬅️ Kembali ke Halaman Utama</a>
        </div>
    </div>
</body>
</html>