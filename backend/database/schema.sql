CREATE TABLE IF NOT EXISTS desa (
    id_desa INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nama_desa VARCHAR(100) NOT NULL,
    PRIMARY KEY (id_desa),
    UNIQUE KEY uq_desa_nama_desa (nama_desa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pengguna (
    id_pengguna INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nama VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    nomor_hp VARCHAR(30) NOT NULL DEFAULT '',
    role ENUM('warga', 'admin', 'perangkat_desa', 'camat') NOT NULL,
    status_akun ENUM('belum_verifikasi', 'aktif', 'nonaktif') NOT NULL DEFAULT 'belum_verifikasi',
    id_desa INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_pengguna),
    UNIQUE KEY uq_pengguna_email (email),
    CONSTRAINT fk_pengguna_desa
        FOREIGN KEY (id_desa) REFERENCES desa (id_desa)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS laporan (
    id_laporan INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nomor_tiket VARCHAR(32) NOT NULL,
    id_pengguna INT UNSIGNED NOT NULL,
    id_desa INT UNSIGNED NOT NULL,
    jenis_kerusakan VARCHAR(50) NOT NULL,
    deskripsi_kerusakan TEXT NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    tujuan_laporan ENUM('desa', 'kecamatan') NOT NULL,
    status ENUM(
        'menunggu_validasi_foto',
        'ditolak',
        'menunggu_cek_desa',
        'menunggu_tinjauan_camat',
        'diproses',
        'selesai'
    ) NOT NULL,
    tanggal_laporan DATETIME NOT NULL,
    PRIMARY KEY (id_laporan),
    UNIQUE KEY uq_laporan_nomor_tiket (nomor_tiket),
    KEY idx_laporan_status (status),
    KEY idx_laporan_id_pengguna (id_pengguna),
    KEY idx_laporan_id_desa (id_desa),
    CONSTRAINT fk_laporan_pengguna
        FOREIGN KEY (id_pengguna) REFERENCES pengguna (id_pengguna)
        ON DELETE RESTRICT,
    CONSTRAINT fk_laporan_desa
        FOREIGN KEY (id_desa) REFERENCES desa (id_desa)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS foto_laporan (
    id_foto INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_laporan INT UNSIGNED NOT NULL,
    path_foto VARCHAR(255) NOT NULL,
    status_validasi ENUM('menunggu', 'valid', 'ditolak') NOT NULL DEFAULT 'menunggu',
    id_admin INT UNSIGNED NULL,
    tgl_validasi DATETIME NULL,
    PRIMARY KEY (id_foto),
    CONSTRAINT fk_foto_laporan_laporan
        FOREIGN KEY (id_laporan) REFERENCES laporan (id_laporan)
        ON DELETE RESTRICT,
    CONSTRAINT fk_foto_laporan_admin
        FOREIGN KEY (id_admin) REFERENCES pengguna (id_pengguna)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS riwayat_status (
    id_riwayat INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_laporan INT UNSIGNED NOT NULL,
    id_pengguna INT UNSIGNED NOT NULL,
    status VARCHAR(50) NOT NULL,
    alasan TEXT NULL,
    tanggal_perubahan DATETIME NOT NULL,
    PRIMARY KEY (id_riwayat),
    KEY idx_riwayat_status_id_laporan (id_laporan),
    CONSTRAINT fk_riwayat_status_laporan
        FOREIGN KEY (id_laporan) REFERENCES laporan (id_laporan)
        ON DELETE RESTRICT,
    CONSTRAINT fk_riwayat_status_pengguna
        FOREIGN KEY (id_pengguna) REFERENCES pengguna (id_pengguna)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifikasi (
    id_notifikasi INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_pengguna INT UNSIGNED NOT NULL,
    id_laporan INT UNSIGNED NOT NULL,
    judul VARCHAR(180) NOT NULL,
    pesan TEXT NOT NULL,
    sudah_dibaca BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_notifikasi),
    KEY idx_notifikasi_penerima_baru (id_pengguna, sudah_dibaca, created_at),
    KEY idx_notifikasi_laporan (id_laporan),
    CONSTRAINT fk_notifikasi_pengguna
        FOREIGN KEY (id_pengguna) REFERENCES pengguna (id_pengguna)
        ON DELETE RESTRICT,
    CONSTRAINT fk_notifikasi_laporan
        FOREIGN KEY (id_laporan) REFERENCES laporan (id_laporan)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS otp_verifikasi (
    id_otp INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_pengguna INT UNSIGNED NOT NULL,
    kode_otp VARCHAR(255) NOT NULL,
    kadaluarsa DATETIME NOT NULL,
    sudah_dipakai BOOLEAN NOT NULL DEFAULT FALSE,
    percobaan_salah INT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_otp),
    CONSTRAINT fk_otp_verifikasi_pengguna
        FOREIGN KEY (id_pengguna) REFERENCES pengguna (id_pengguna)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;