import type { Ingredient } from './types';

/**
 * Ingrédients proposés à la sélection. Le sel, le poivre, l'huile et l'eau sont considérés
 * comme toujours disponibles (voir BASICS) et ne sont pas à cocher.
 */
export const INGREDIENTS: Ingredient[] = [
  // Légumes, fruits, herbes
  { id: 'onion', cat: 'veg', emoji: '🧅', name: ['Oignon', 'Onion', 'Cebolla', 'Cipolla', 'بصل'] },
  { id: 'garlic', cat: 'veg', emoji: '🧄', name: ['Ail', 'Garlic', 'Ajo', 'Aglio', 'ثوم'] },
  {
    id: 'tomato',
    cat: 'veg',
    emoji: '🍅',
    name: ['Tomate', 'Tomato', 'Tomate', 'Pomodoro', 'طماطم'],
  },
  {
    id: 'potato',
    cat: 'veg',
    emoji: '🥔',
    name: ['Pomme de terre', 'Potato', 'Patata', 'Patata', 'بطاطس'],
  },
  {
    id: 'zucchini',
    cat: 'veg',
    emoji: '🥒',
    name: ['Courgette', 'Zucchini', 'Calabacín', 'Zucchina', 'كوسة'],
  },
  {
    id: 'eggplant',
    cat: 'veg',
    emoji: '🍆',
    name: ['Aubergine', 'Eggplant', 'Berenjena', 'Melanzana', 'باذنجان'],
  },
  {
    id: 'bell_pepper',
    cat: 'veg',
    emoji: '🫑',
    name: ['Poivron', 'Bell pepper', 'Pimiento', 'Peperone', 'فلفل حلو'],
  },
  {
    id: 'mushroom',
    cat: 'veg',
    emoji: '🍄',
    name: ['Champignons', 'Mushrooms', 'Champiñones', 'Funghi', 'فطر'],
  },
  {
    id: 'carrot',
    cat: 'veg',
    emoji: '🥕',
    name: ['Carotte', 'Carrot', 'Zanahoria', 'Carota', 'جزر'],
  },
  {
    id: 'cucumber',
    cat: 'veg',
    emoji: '🥒',
    name: ['Concombre', 'Cucumber', 'Pepino', 'Cetriolo', 'خيار'],
  },
  {
    id: 'avocado',
    cat: 'veg',
    emoji: '🥑',
    name: ['Avocat', 'Avocado', 'Aguacate', 'Avocado', 'أفوكادو'],
  },
  {
    id: 'peas',
    cat: 'veg',
    emoji: '🫛',
    name: ['Petits pois', 'Peas', 'Guisantes', 'Piselli', 'بازلاء'],
  },
  {
    id: 'spring_onion',
    cat: 'veg',
    emoji: '🌱',
    name: ['Oignon nouveau', 'Spring onion', 'Cebolleta', 'Cipollotto', 'بصل أخضر'],
  },
  {
    id: 'chili',
    cat: 'veg',
    emoji: '🌶️',
    name: ['Piment', 'Chili', 'Guindilla', 'Peperoncino', 'فلفل حار'],
  },
  {
    id: 'ginger',
    cat: 'veg',
    emoji: '🫚',
    name: ['Gingembre frais', 'Fresh ginger', 'Jengibre fresco', 'Zenzero fresco', 'زنجبيل طازج'],
  },
  { id: 'lemon', cat: 'veg', emoji: '🍋', name: ['Citron', 'Lemon', 'Limón', 'Limone', 'ليمون'] },
  {
    id: 'lime',
    cat: 'veg',
    emoji: '🍋‍🟩',
    name: ['Citron vert', 'Lime', 'Lima', 'Lime', 'ليمون أخضر'],
  },
  {
    id: 'coriander',
    cat: 'veg',
    emoji: '🌿',
    name: ['Coriandre', 'Coriander', 'Cilantro', 'Coriandolo', 'كزبرة'],
  },
  {
    id: 'parsley',
    cat: 'veg',
    emoji: '🌿',
    name: ['Persil', 'Parsley', 'Perejil', 'Prezzemolo', 'بقدونس'],
  },
  {
    id: 'basil',
    cat: 'veg',
    emoji: '🌿',
    name: ['Basilic', 'Basil', 'Albahaca', 'Basilico', 'ريحان'],
  },
  // Viandes, œufs
  { id: 'egg', cat: 'protein', emoji: '🥚', name: ['Œufs', 'Eggs', 'Huevos', 'Uova', 'بيض'] },
  {
    id: 'chicken',
    cat: 'protein',
    emoji: '🍗',
    name: ['Poulet', 'Chicken', 'Pollo', 'Pollo', 'دجاج'],
  },
  {
    id: 'ground_beef',
    cat: 'protein',
    emoji: '🥩',
    name: [
      'Bœuf haché',
      'Ground beef',
      'Carne picada de ternera',
      'Macinato di manzo',
      'لحم بقر مفروم',
    ],
  },
  {
    id: 'guanciale',
    cat: 'protein',
    emoji: '🥓',
    name: [
      'Guanciale ou pancetta',
      'Guanciale or pancetta',
      'Guanciale o panceta',
      'Guanciale o pancetta',
      'غوانشالي أو بانشيتا (لحم خنزير)',
    ],
  },
  {
    id: 'lardons',
    cat: 'protein',
    emoji: '🥓',
    name: [
      'Lardons',
      'Bacon lardons',
      'Taquitos de bacon',
      'Pancetta a cubetti',
      'قطع لحم الخنزير المقدد',
    ],
  },
  {
    id: 'ham',
    cat: 'protein',
    emoji: '🍖',
    name: ['Jambon', 'Ham', 'Jamón cocido', 'Prosciutto cotto', 'لحم خنزير مطبوخ'],
  },
  // Crèmerie
  { id: 'milk', cat: 'dairy', emoji: '🥛', name: ['Lait', 'Milk', 'Leche', 'Latte', 'حليب'] },
  {
    id: 'cream',
    cat: 'dairy',
    emoji: '🥛',
    name: ['Crème liquide', 'Single cream', 'Nata líquida', 'Panna da cucina', 'قشطة سائلة'],
  },
  {
    id: 'butter',
    cat: 'dairy',
    emoji: '🧈',
    name: ['Beurre', 'Butter', 'Mantequilla', 'Burro', 'زبدة'],
  },
  {
    id: 'yogurt',
    cat: 'dairy',
    emoji: '🥣',
    name: ['Yaourt nature', 'Plain yogurt', 'Yogur natural', 'Yogurt bianco', 'زبادي'],
  },
  {
    id: 'parmesan',
    cat: 'dairy',
    emoji: '🧀',
    name: ['Parmesan', 'Parmesan', 'Parmesano', 'Parmigiano', 'جبن بارميزان'],
  },
  {
    id: 'pecorino',
    cat: 'dairy',
    emoji: '🧀',
    name: ['Pecorino', 'Pecorino', 'Pecorino', 'Pecorino', 'جبن بيكورينو'],
  },
  {
    id: 'grated_cheese',
    cat: 'dairy',
    emoji: '🧀',
    name: [
      'Emmental râpé',
      'Grated Swiss cheese',
      'Queso emmental rallado',
      'Emmental grattugiato',
      'جبن إيمنتال مبشور',
    ],
  },
  {
    id: 'feta',
    cat: 'dairy',
    emoji: '🧀',
    name: ['Feta', 'Feta', 'Queso feta', 'Feta', 'جبن فيتا'],
  },
  // Épicerie, féculents
  {
    id: 'spaghetti',
    cat: 'pantry',
    emoji: '🍝',
    name: ['Spaghetti', 'Spaghetti', 'Espaguetis', 'Spaghetti', 'سباغيتي'],
  },
  {
    id: 'penne',
    cat: 'pantry',
    emoji: '🍝',
    name: ['Penne', 'Penne', 'Macarrones penne', 'Penne', 'معكرونة بيني'],
  },
  { id: 'rice', cat: 'pantry', emoji: '🍚', name: ['Riz', 'Rice', 'Arroz', 'Riso', 'أرز'] },
  {
    id: 'arborio',
    cat: 'pantry',
    emoji: '🍚',
    name: [
      'Riz à risotto (arborio)',
      'Risotto rice (arborio)',
      'Arroz para risotto (arborio)',
      'Riso per risotto (arborio)',
      'أرز الريزوتو (أربوريو)',
    ],
  },
  {
    id: 'flour',
    cat: 'pantry',
    emoji: '🌾',
    name: ['Farine', 'Flour', 'Harina', 'Farina', 'دقيق'],
  },
  {
    id: 'sandwich_bread',
    cat: 'pantry',
    emoji: '🍞',
    name: ['Pain de mie', 'Sandwich bread', 'Pan de molde', 'Pancarré', 'خبز التوست'],
  },
  {
    id: 'shortcrust',
    cat: 'pantry',
    emoji: '🥧',
    name: ['Pâte brisée', 'Shortcrust pastry', 'Masa quebrada', 'Pasta brisée', 'عجينة التارت'],
  },
  {
    id: 'canned_tomato',
    cat: 'pantry',
    emoji: '🥫',
    name: [
      'Tomates concassées (boîte)',
      'Canned chopped tomatoes',
      'Tomate triturado (lata)',
      'Polpa di pomodoro',
      'طماطم مقطعة معلبة',
    ],
  },
  {
    id: 'red_lentils',
    cat: 'pantry',
    emoji: '🫘',
    name: ['Lentilles corail', 'Red lentils', 'Lentejas rojas', 'Lenticchie rosse', 'عدس أحمر'],
  },
  {
    id: 'chickpeas',
    cat: 'pantry',
    emoji: '🫘',
    name: [
      'Pois chiches (boîte)',
      'Canned chickpeas',
      'Garbanzos cocidos (lata)',
      'Ceci in scatola',
      'حمص معلب',
    ],
  },
  {
    id: 'red_beans',
    cat: 'pantry',
    emoji: '🫘',
    name: [
      'Haricots rouges (boîte)',
      'Canned kidney beans',
      'Alubias rojas (lata)',
      'Fagioli rossi in scatola',
      'فاصوليا حمراء معلبة',
    ],
  },
  {
    id: 'coconut_milk',
    cat: 'pantry',
    emoji: '🥥',
    name: ['Lait de coco', 'Coconut milk', 'Leche de coco', 'Latte di cocco', 'حليب جوز الهند'],
  },
  {
    id: 'stock_cube',
    cat: 'pantry',
    emoji: '🧊',
    name: [
      'Bouillon de légumes (cube)',
      'Vegetable stock cube',
      'Pastilla de caldo de verduras',
      'Dado vegetale',
      'مكعب مرق خضار',
    ],
  },
  {
    id: 'olives',
    cat: 'pantry',
    emoji: '🫒',
    name: ['Olives', 'Olives', 'Aceitunas', 'Olive', 'زيتون'],
  },
  {
    id: 'preserved_lemon',
    cat: 'pantry',
    emoji: '🍋',
    name: [
      'Citron confit',
      'Preserved lemon',
      'Limón en conserva',
      'Limone sotto sale',
      'ليمون مصيّر',
    ],
  },
  {
    id: 'tahini',
    cat: 'pantry',
    emoji: '🥜',
    name: ['Tahini (crème de sésame)', 'Tahini', 'Tahini', 'Tahina', 'طحينة'],
  },
  {
    id: 'soy_sauce',
    cat: 'pantry',
    emoji: '🍶',
    name: ['Sauce soja', 'Soy sauce', 'Salsa de soja', 'Salsa di soia', 'صلصة الصويا'],
  },
  { id: 'honey', cat: 'pantry', emoji: '🍯', name: ['Miel', 'Honey', 'Miel', 'Miele', 'عسل'] },
  {
    id: 'sugar',
    cat: 'pantry',
    emoji: '🍬',
    name: ['Sucre', 'Sugar', 'Azúcar', 'Zucchero', 'سكر'],
  },
  // Épices
  { id: 'cumin', cat: 'spice', emoji: '🟤', name: ['Cumin', 'Cumin', 'Comino', 'Cumino', 'كمون'] },
  {
    id: 'turmeric',
    cat: 'spice',
    emoji: '🟡',
    name: ['Curcuma', 'Turmeric', 'Cúrcuma', 'Curcuma', 'كركم'],
  },
  {
    id: 'garam_masala',
    cat: 'spice',
    emoji: '🟠',
    name: ['Garam masala', 'Garam masala', 'Garam masala', 'Garam masala', 'غارام ماسالا'],
  },
  {
    id: 'paprika',
    cat: 'spice',
    emoji: '🔴',
    name: ['Paprika', 'Paprika', 'Pimentón', 'Paprika', 'بابريكا'],
  },
  {
    id: 'herbes_provence',
    cat: 'spice',
    emoji: '🌿',
    name: [
      'Herbes de Provence',
      'Herbes de Provence',
      'Hierbas provenzales',
      'Erbe di Provenza',
      'أعشاب بروفانس',
    ],
  },
  {
    id: 'oregano',
    cat: 'spice',
    emoji: '🌿',
    name: ['Origan', 'Oregano', 'Orégano', 'Origano', 'أوريغانو'],
  },
];

/** Toujours considérés comme disponibles. */
export const BASICS: { name: readonly [string, string, string, string, string] } = {
  name: [
    'Sel, poivre, huile et eau',
    'Salt, pepper, oil and water',
    'Sal, pimienta, aceite y agua',
    'Sale, pepe, olio e acqua',
    'ملح، فلفل أسود، زيت وماء',
  ],
};

export const INGREDIENT_BY_ID: ReadonlyMap<string, Ingredient> = new Map(
  INGREDIENTS.map((i) => [i.id, i]),
);
