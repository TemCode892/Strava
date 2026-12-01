export const COIN_BENEFIT_CATEGORIES = [
  "Ropa",
  "Gimnasios y clubes",
  "Comida",
  "Prote",
  "Transporte",
] as const;

export type CoinBenefitCategory = (typeof COIN_BENEFIT_CATEGORIES)[number];

export interface CoinBenefitBrand {
  id: string;
  name: string;
  category: CoinBenefitCategory;
  website?: string;
  locationQuery?: string;
}

export const COIN_BENEFIT_BRANDS: CoinBenefitBrand[] = [
  { id: "nike", name: "Nike", category: "Ropa", website: "https://www.nike.com/ar/" },
  { id: "adidas", name: "Adidas", category: "Ropa", website: "https://www.adidas.com.ar/" },
  { id: "puma", name: "Puma", category: "Ropa", website: "https://ar.puma.com/" },
  { id: "fila", name: "Fila", category: "Ropa", website: "https://www.fila.com.ar/" },
  { id: "topper", name: "Topper", category: "Ropa", website: "https://www.topper.com.ar/" },
  { id: "lacoste", name: "Lacoste", category: "Ropa", website: "https://www.lacoste.com/ar/" },
  { id: "under-armour", name: "Under Armour", category: "Ropa", website: "https://www.underarmour.com/" },
  { id: "columbia", name: "Columbia", category: "Ropa", website: "https://www.columbia.com/" },
  { id: "sport-club", name: "Sport Club", category: "Gimnasios y clubes", website: "https://www.sportclub.com.ar/" },
  { id: "megatlon", name: "Megatlon", category: "Gimnasios y clubes", website: "https://megatlon.com/" },
  { id: "onefit", name: "Onefit", category: "Gimnasios y clubes" },
  { id: "geba", name: "GEBA", category: "Gimnasios y clubes", website: "https://geba.org.ar/" },
  { id: "cha", name: "CHA", category: "Gimnasios y clubes" },
  { id: "obras", name: "Obras", category: "Gimnasios y clubes", website: "https://www.obrasbasket.com/" },
  { id: "green-eat", name: "Green Eat", category: "Comida", website: "https://greeneat.com.ar/" },
  { id: "subway", name: "Subway", category: "Comida", website: "https://www.subway.com/es-AR" },
  { id: "monster", name: "Monster", category: "Comida", website: "https://www.monsterenergy.com/es-ar/" },
  { id: "red-bull", name: "Red Bull", category: "Comida", website: "https://www.redbull.com/ar-es" },
  { id: "speed", name: "Speed", category: "Comida" },
  { id: "powerade", name: "Powerade", category: "Comida", website: "https://www.coca-cola.com/ar/es/brands/powerade" },
  { id: "gatorade", name: "Gatorade", category: "Comida", website: "https://www.gatorade.com/" },
  { id: "la-serenisima", name: "La Serenísima", category: "Comida", website: "https://www.laserenisima.com.ar/" },
  { id: "ultratech", name: "Ultratech", category: "Prote", website: "https://ultratech.com.ar/" },
  { id: "ena", name: "ENA", category: "Prote", website: "https://www.enasport.com/" },
  { id: "star-nutrition", name: "Star Nutrition", category: "Prote", website: "https://www.starnutrition.com.ar/" },
  { id: "que-lo-paleo", name: "Que lo Paleo", category: "Prote" },
  { id: "proteica", name: "Proteica", category: "Prote" },
  { id: "ironbar", name: "Ironbar", category: "Prote" },
  { id: "integra", name: "Integra", category: "Prote" },
  { id: "emova", name: "Emova Subte", category: "Transporte", website: "https://emova.com.ar/", locationQuery: "estaciones y puntos de atención Emova" },
  { id: "sube", name: "SUBE", category: "Transporte", website: "https://www.argentina.gob.ar/sube", locationQuery: "puntos de carga y venta SUBE" },
  { id: "ba-ecobici", name: "BA Ecobici", category: "Transporte", locationQuery: "estaciones BA Ecobici" },
];
