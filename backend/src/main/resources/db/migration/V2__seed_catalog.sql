INSERT INTO users (user_type, name, email, password_hash, active, created_at, updated_at) VALUES
    (
        'ADMIN',
        'Administrator',
        'admin@ecommerce.local',
        '$2a$10$51lUH2bYGlrBk.u6f8X8w.JvaN2WVTtRj7fZmfZ24v6gDbcpFarOC',
        TRUE,
        NOW(),
        NOW()
    );

INSERT INTO categories (name, slug, created_at, updated_at) VALUES
    ('Electronics', 'electronics', NOW(), NOW()),
    ('Fashion', 'fashion', NOW(), NOW()),
    ('Home & Living', 'home-living', NOW(), NOW()),
    ('Sports', 'sports', NOW(), NOW());

INSERT INTO products (name, description, price, stock, image_url, category_id, active, created_at, updated_at) VALUES
    (
        'Wireless Headphones',
        'Over-ear wireless headphones with active noise cancellation, plush ear cushions and up to 30 hours of battery life.',
        129.99,
        24,
        'https://images.pexels.com/photos/33034333/pexels-photo-33034333.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'electronics'),
        TRUE, NOW(), NOW()
    ),
    (
        'Smartwatch',
        'Modern smartwatch with a bright always-on display, heart-rate tracking, GPS and a comfortable silicone strap.',
        199.50,
        18,
        'https://images.pexels.com/photos/2861929/pexels-photo-2861929.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'electronics'),
        TRUE, NOW(), NOW()
    ),
    (
        'Bluetooth Speaker',
        'Portable Bluetooth speaker with rich 360-degree sound, deep bass and a compact design that fits any room.',
        89.00,
        32,
        'https://images.pexels.com/photos/5511714/pexels-photo-5511714.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'electronics'),
        TRUE, NOW(), NOW()
    ),
    (
        'Mechanical Keyboard',
        'Compact mechanical keyboard with tactile switches, a durable aluminium frame and a clean tenkeyless layout.',
        149.99,
        0,
        'https://images.pexels.com/photos/27791751/pexels-photo-27791751.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'electronics'),
        TRUE, NOW(), NOW()
    ),
    (
        'Canvas Tote Bag',
        'Reusable off-white canvas tote bag with reinforced handles and a roomy compartment for everyday essentials.',
        32.00,
        21,
        'https://images.pexels.com/photos/9869067/pexels-photo-9869067.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'fashion'),
        TRUE, NOW(), NOW()
    ),
    (
        'Classic Sneakers',
        'Minimalist low-top sneakers crafted from soft leather with a cushioned sole for everyday comfort.',
        110.00,
        22,
        'https://images.pexels.com/photos/6050912/pexels-photo-6050912.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'fashion'),
        TRUE, NOW(), NOW()
    ),
    (
        'Leather Backpack',
        'Handcrafted brown leather backpack with a roomy main compartment, padded sleeve and adjustable straps.',
        159.00,
        9,
        'https://images.pexels.com/photos/3155047/pexels-photo-3155047.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'fashion'),
        TRUE, NOW(), NOW()
    ),
    (
        'Polarized Sunglasses',
        'Lightweight sunglasses with polarized UV400 lenses and a durable frame, available in classic colourways.',
        59.99,
        27,
        'https://images.pexels.com/photos/27353350/pexels-photo-27353350.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'fashion'),
        TRUE, NOW(), NOW()
    ),
    (
        'Ceramic Mug Set',
        'Set of four stoneware mugs with a matte glaze, comfortable handles and a generous 350 ml capacity.',
        34.50,
        40,
        'https://images.pexels.com/photos/7674544/pexels-photo-7674544.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'home-living'),
        TRUE, NOW(), NOW()
    ),
    (
        'LED Desk Lamp',
        'Adjustable desk lamp with a minimalist geometric design, warm-to-cool dimmable light and a sturdy metal base.',
        49.99,
        12,
        'https://images.pexels.com/photos/8263851/pexels-photo-8263851.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'home-living'),
        TRUE, NOW(), NOW()
    ),
    (
        'Fleece Throw Blanket',
        'Ultra-soft beige fleece throw blanket, lightweight yet warm, ideal for cosy evenings on the sofa.',
        44.00,
        0,
        'https://images.pexels.com/photos/30380667/pexels-photo-30380667.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'home-living'),
        TRUE, NOW(), NOW()
    ),
    (
        'Glass Storage Jars',
        'Set of airtight glass storage jars with bamboo lids, perfect for keeping grains, pasta and spices fresh.',
        29.99,
        19,
        'https://images.pexels.com/photos/3847450/pexels-photo-3847450.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'home-living'),
        TRUE, NOW(), NOW()
    ),
    (
        'Yoga Mat',
        'Non-slip yoga mat with comfortable cushioning, lightweight foam and a handy carrying strap.',
        39.90,
        26,
        'https://images.pexels.com/photos/4028197/pexels-photo-4028197.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'sports'),
        TRUE, NOW(), NOW()
    ),
    (
        'Adjustable Dumbbells',
        'Pair of adjustable dumbbells with chrome bars and spinlock collars, easy to configure for strength training at home.',
        189.00,
        7,
        'https://images.pexels.com/photos/669580/pexels-photo-669580.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'sports'),
        TRUE, NOW(), NOW()
    ),
    (
        'Cycling Helmet',
        'Lightweight cycling helmet with extended rear coverage, 18 ventilation channels and an adjustable fit system.',
        119.99,
        14,
        'https://images.pexels.com/photos/19351991/pexels-photo-19351991.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'sports'),
        TRUE, NOW(), NOW()
    ),
    (
        'Insulated Sports Bottle',
        'Double-wall stainless steel bottle that keeps drinks cold for 24 hours or hot for 12, with a leak-proof cap.',
        27.50,
        35,
        'https://images.pexels.com/photos/7879832/pexels-photo-7879832.jpeg?auto=compress&cs=tinysrgb&w=800&h=600&fit=crop',
        (SELECT id FROM categories WHERE slug = 'sports'),
        TRUE, NOW(), NOW()
    );
