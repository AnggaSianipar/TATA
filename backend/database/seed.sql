INSERT IGNORE INTO desa (nama_desa) VALUES
    ('Gurgur Aek Raja'),
    ('Lintong Nihuta'),
    ('Meat'),
    ('Tangga Batu Barat'),
    ('Tangga Batu Timur'),
    ('TaraBunga');

-- Akun demo pengembangan lokal; kata sandi semua akun adalah tata1234.
-- Nilai password disimpan sebagai hash bcrypt, bukan teks biasa.
INSERT IGNORE INTO pengguna (nama, email, password, role, status_akun, id_desa) VALUES
    (
        'Warga Demo',
        'warga@tata.id',
        '$2a$10$QuhuNKwB1NoV4P56gCvhX.pGSxd81Opb9LAc4Spk0udbI026B0f2i',
        'warga',
        'aktif',
        (SELECT id_desa FROM desa WHERE nama_desa = 'Gurgur Aek Raja')
    ),
    (
        'Admin Demo',
        'admin@tata.id',
        '$2a$10$QuhuNKwB1NoV4P56gCvhX.pGSxd81Opb9LAc4Spk0udbI026B0f2i',
        'admin',
        'aktif',
        NULL
    ),
    (
        'Petugas Desa Demo',
        'desa@tata.id',
        '$2a$10$QuhuNKwB1NoV4P56gCvhX.pGSxd81Opb9LAc4Spk0udbI026B0f2i',
        'perangkat_desa',
        'aktif',
        (SELECT id_desa FROM desa WHERE nama_desa = 'Gurgur Aek Raja')
    ),
    (
        'Camat Demo',
        'camat@tata.id',
        '$2a$10$QuhuNKwB1NoV4P56gCvhX.pGSxd81Opb9LAc4Spk0udbI026B0f2i',
        'camat',
        'aktif',
        NULL
    ),
    (
        'Warga Nonaktif Demo',
        'nonaktif@tata.id',
        '$2a$10$QuhuNKwB1NoV4P56gCvhX.pGSxd81Opb9LAc4Spk0udbI026B0f2i',
        'warga',
        'nonaktif',
        (SELECT id_desa FROM desa WHERE nama_desa = 'Gurgur Aek Raja')
    );