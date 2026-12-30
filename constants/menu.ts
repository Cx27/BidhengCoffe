import type { ImageSourcePropType } from "react-native";

export type CoffeeCategory = "Espresso" | "Milk Base" | "Signature";

export interface CoffeeItem {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly category: CoffeeCategory;
  readonly rating: number;
  readonly description: string;
  readonly image: ImageSourcePropType;
}

export const MENU_BIDHENG: readonly CoffeeItem[] = [
  {
    id: "1",
    name: "Americano Classic",
    price: 15000,
    category: "Espresso",
    rating: 4.8,
    image: require("../assets/images/menu/americano.jpeg"),
    description:
      "Perpaduan espresso segar dan air yang ringan, bersih, serta berkarakter. Cocok buat fokus ngoding kapan saja.",
  },
  {
    id: "2",
    name: "Caramel Latte",
    price: 20000,
    category: "Milk Base",
    rating: 4.7,
    image: require("../assets/images/menu/caramell.jpeg"),
    description:
      "Espresso lembut berpadu susu creamy dan manisnya saus karamel yang hangat dan seimbang di setiap tegukan.",
  },
  {
    id: "3",
    name: "Es Kopi Susu Aren",
    price: 18000,
    category: "Milk Base",
    rating: 4.9,
    image: require("../assets/images/menu/gulaaren.jpeg"),
    description:
      "Espresso pilihan, fresh milk creamy, dan manisnya gula aren murni khas Bidheng yang pas buat nemenin hari panjangmu.",
  },
  {
    id: "4",
    name: "Bidheng Signature",
    price: 22000,
    category: "Signature",
    rating: 4.9,
    image: require("../assets/images/menu/signature.jpeg"),
    description:
      "Racikan andalan Bidheng Coffee dengan tekstur susu velvet yang kaya, rasa kopi seimbang, dan aroma khas.",
  },
];

export const MENU_CATEGORIES = [
  "All",
  "Espresso",
  "Milk Base",
  "Signature",
] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];
