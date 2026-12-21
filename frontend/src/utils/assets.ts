export const LOGIN_HERO_IMAGE =
  '/src/assets/images/login_restaurant_hero_1795198685186.jpg';

export const DISH_IMAGES = {
  goiCuon: '/src/assets/images/dish_goi_cuon_1795201722011.jpg',
  caKhoTo: '/src/assets/images/dish_ca_kho_to_1795201779666.jpg',
  boLucLac: '/src/assets/images/dish_bo_luc_lac_1795201752906.jpg',
  lauRieuCua: '/src/assets/images/dish_lau_rieu_cua_1795201721993.jpg',
  traDao: '/src/assets/images/dish_tra_dao_1795201719842.jpg',
  cheKhucBach: '/src/assets/images/dish_che_khuc_bach_1795201722420.jpg',
} as const;

export const DISH_IMAGE_OPTIONS: { label: string; url: string }[] = [
  { label: 'Gỏi cuốn khai vị', url: DISH_IMAGES.goiCuon },
  { label: 'Cá kho tộ niêu đất', url: DISH_IMAGES.caKhoTo },
  { label: 'Bò lúc lắc khoai tây', url: DISH_IMAGES.boLucLac },
  { label: 'Lẩu riêu cua bắp bò', url: DISH_IMAGES.lauRieuCua },
  { label: 'Trà đào cam sả', url: DISH_IMAGES.traDao },
  { label: 'Chè khúc bạch', url: DISH_IMAGES.cheKhucBach },
];

export const REPORT_REFERENCE_TODAY = '2026-11-20';