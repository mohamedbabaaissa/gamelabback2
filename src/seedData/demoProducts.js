/**
 * products.js — Mock product catalog
 *
 * Shape mirrors what a REST API /products endpoint would return.
 * Prices are in Algerian dinar (DZD), whole numbers.
 * When a real backend is ready, replace the exports below with fetch() calls —
 * no UI changes required.
 *
 * Image URLs: Unsplash free-use photos (no API key needed at this size).
 */

export const PRODUCTS = [
  // ── MICE ────────────────────────────────────────────────────────────────
  {
    id: 'logitech-g502-hero',
    name: 'G502 HERO High Performance',
    brand: 'Logitech',
    category: 'mice',
    categoryLabel: 'Gaming Mice',
    description:
      'The G502 HERO features our most advanced optical sensor with 25,600 max DPI, 11 programmable buttons, adjustable weight system, and LIGHTSYNC RGB lighting. Built for serious gamers who demand precision.',
    price: 5400,
    oldPrice: 10800,
    discount: 50,
    rating: 4.8,
    reviews: 4312,
    stock: 48,
    image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&q=80',
      'https://images.unsplash.com/photo-1563297007-0686b7003af7?w=600&q=80',
    ],
    featured: true,
    isNew: false,
    tags: ['wireless', 'rgb', 'high-dpi'],
  },
  {
    id: 'razer-deathadder-v3',
    name: 'DeathAdder V3 Pro Wireless',
    brand: 'Razer',
    category: 'mice',
    categoryLabel: 'Gaming Mice',
    description:
      'Ultralight ergonomic wireless gaming mouse featuring the Focus Pro 30K optical sensor, 90-hour battery life, and Razer Speedflex cable for wired play.',
    price: 12100,
    oldPrice: 14800,
    discount: 18,
    rating: 4.7,
    reviews: 2187,
    stock: 23,
    image: 'https://images.unsplash.com/photo-1563297007-0686b7003af7?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1563297007-0686b7003af7?w=600&q=80',
    ],
    featured: false,
    isNew: true,
    tags: ['wireless', 'ergonomic', 'ultralight'],
  },

  // ── KEYBOARDS ───────────────────────────────────────────────────────────
  {
    id: 'razer-blackwidow-v4',
    name: 'BlackWidow V4 Pro',
    brand: 'Razer',
    category: 'keyboards',
    categoryLabel: 'Keyboards',
    description:
      'Full-size mechanical gaming keyboard with Razer Green Clicky switches, multi-function roller, media keys, magnetic wrist rest, and per-key Chroma RGB lighting.',
    price: 18900,
    oldPrice: 31000,
    discount: 39,
    rating: 4.6,
    reviews: 1893,
    stock: 31,
    image: 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=600&q=80',
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
    ],
    featured: true,
    isNew: false,
    tags: ['mechanical', 'rgb', 'full-size', 'wrist-rest'],
  },
  {
    id: 'corsair-k100-rgb',
    name: 'K100 RGB Mechanical Keyboard',
    brand: 'Corsair',
    category: 'keyboards',
    categoryLabel: 'Keyboards',
    description:
      'Corsair\'s most advanced gaming keyboard. OPX optical-mechanical switches, iCUE control wheel, per-key RGB with 44-zone light edge, and axon hyper-processing technology.',
    price: 27000,
    oldPrice: null,
    discount: null,
    rating: 4.9,
    reviews: 987,
    stock: 14,
    image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
    ],
    featured: true,
    isNew: true,
    tags: ['optical', 'rgb', 'full-size', 'premium'],
  },

  // ── HEADSETS ────────────────────────────────────────────────────────────
  {
    id: 'hyperx-cloud-ii',
    name: 'Cloud II Wireless Gaming Headset',
    brand: 'HyperX',
    category: 'headsets',
    categoryLabel: 'Headsets',
    description:
      'Legendary comfort meets wireless freedom. 53mm angled drivers, virtual 7.1 surround sound, 30-hour battery, and detachable noise-cancelling mic. Compatible with PC, PS4/PS5.',
    price: 13500,
    oldPrice: 20200,
    discount: 33,
    rating: 4.8,
    reviews: 5671,
    stock: 67,
    image: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600&q=80',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
    ],
    featured: true,
    isNew: false,
    tags: ['wireless', '7.1-surround', 'multi-platform'],
  },
  {
    id: 'steelseries-arctis-nova-pro',
    name: 'Arctis Nova Pro Wireless',
    brand: 'SteelSeries',
    category: 'headsets',
    categoryLabel: 'Headsets',
    description:
      'Premium wireless gaming headset with hot-swap battery system for infinite play, active noise cancellation, hi-fi drivers, and multi-system connect for simultaneous dual connections.',
    price: 40500,
    oldPrice: 47200,
    discount: 14,
    rating: 4.7,
    reviews: 1204,
    stock: 19,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
    ],
    featured: false,
    isNew: true,
    tags: ['wireless', 'anc', 'hi-fi', 'premium'],
  },
  {
    id: 'logitech-g435',
    name: 'G435 Lightspeed Wireless Headset',
    brand: 'Logitech',
    category: 'headsets',
    categoryLabel: 'Headsets',
    description:
      'Super-lightweight at just 165g, the G435 features Bluetooth and LIGHTSPEED wireless, built-in mic, and up to 18 hours of battery life. Made with recycled plastics.',
    price: 8100,
    oldPrice: 10800,
    discount: 25,
    rating: 4.4,
    reviews: 832,
    stock: 42,
    image: 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=600&q=80',
    ],
    featured: false,
    isNew: false,
    tags: ['wireless', 'lightweight', 'bluetooth'],
  },

  // ── CONTROLLERS ─────────────────────────────────────────────────────────
  {
    id: 'ps5-dualsense',
    name: 'DualSense Wireless Controller',
    brand: 'PlayStation',
    category: 'controllers',
    categoryLabel: 'Controllers',
    description:
      'Experience a deeper connection to your games with haptic feedback, adaptive triggers, built-in microphone, and a refined design for PlayStation 5. The future of gaming in your hands.',
    price: 9400,
    oldPrice: null,
    discount: null,
    rating: 4.9,
    reviews: 8934,
    stock: 88,
    image: 'https://images.unsplash.com/photo-1592840496694-26d035b52b48?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1592840496694-26d035b52b48?w=600&q=80',
      'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?w=600&q=80',
    ],
    featured: true,
    isNew: false,
    tags: ['haptic', 'adaptive-triggers', 'ps5'],
  },

  // ── MONITORS ────────────────────────────────────────────────────────────
  {
    id: 'asus-tuf-vg279qm',
    name: 'TUF Gaming VG279QM 27"',
    brand: 'ASUS',
    category: 'monitors',
    categoryLabel: 'Monitors',
    description:
      '27" Full HD IPS gaming monitor with blazing 280Hz refresh rate, 1ms GTG response time, G-Sync compatible, ELMB Sync, DisplayHDR 400 and shadow boost technology.',
    price: 37800,
    oldPrice: 47200,
    discount: 20,
    rating: 4.7,
    reviews: 2341,
    stock: 11,
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&q=80',
      'https://images.unsplash.com/photo-1547119957-637f8679db1e?w=600&q=80',
    ],
    featured: true,
    isNew: false,
    tags: ['280hz', 'ips', 'gsync', '27-inch'],
  },
  {
    id: 'msi-optix-mag274qrf',
    name: 'Optix MAG274QRF-QD 27"',
    brand: 'MSI',
    category: 'monitors',
    categoryLabel: 'Monitors',
    description:
      '27" Quad HD Rapid IPS gaming monitor with Quantum Dot technology, 165Hz refresh rate, 1ms response time, G-Sync compatible, and USB-C connectivity with 65W power delivery.',
    price: 47200,
    oldPrice: 58000,
    discount: 19,
    rating: 4.6,
    reviews: 876,
    stock: 7,
    image: 'https://images.unsplash.com/photo-1547119957-637f8679db1e?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1547119957-637f8679db1e?w=600&q=80',
    ],
    featured: false,
    isNew: true,
    tags: ['qhd', 'quantum-dot', '165hz', 'usb-c'],
  },

  // ── GAMING PCS ──────────────────────────────────────────────────────────
  {
    id: 'gamelab-forge-rtx5070',
    name: 'GameLab Forge — RTX 5070 Ti',
    brand: 'GameLab',
    category: 'gaming-pcs',
    categoryLabel: 'Gaming PCs',
    description:
      'Our flagship pre-built. RTX 5070 Ti, AMD Ryzen 9 9950X, 32GB DDR5-6000, 2TB PCIe 5.0 NVMe, 850W 80+ Gold PSU, and tempered glass case with ARGB fans. Ready to dominate on day one.',
    price: 297000,
    oldPrice: 337500,
    discount: 12,
    rating: 4.9,
    reviews: 143,
    stock: 4,
    image: 'https://images.unsplash.com/photo-1587202372616-b43abea06c2a?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1587202372616-b43abea06c2a?w=600&q=80',
      'https://images.unsplash.com/photo-1593640408182-31c228209c33?w=600&q=80',
    ],
    featured: true,
    isNew: true,
    tags: ['rtx-5070-ti', 'ryzen-9', 'ddr5', 'pre-built'],
  },

  // ── ACCESSORIES ─────────────────────────────────────────────────────────
  {
    id: 'corsair-mm700-deskmat',
    name: 'MM700 RGB Extended Deskmat',
    brand: 'Corsair',
    category: 'accessories',
    categoryLabel: 'Accessories',
    description:
      '930×400mm extended deskmat with 360° dynamic RGB lighting, micro-textured surface optimised for speed and control, non-slip base, and spill-resistant coating.',
    price: 8100,
    oldPrice: 10800,
    discount: 25,
    rating: 4.6,
    reviews: 1547,
    stock: 92,
    image: 'https://images.unsplash.com/photo-1593640495253-23196b27a87f?w=600&q=80',
    images: [
      'https://images.unsplash.com/photo-1593640495253-23196b27a87f?w=600&q=80',
    ],
    featured: false,
    isNew: false,
    tags: ['deskmat', 'rgb', 'extended'],
  },
];

