// Categorías de la guía de alimentos (mismos valores que el modelo FoodItem del backend)
export const FOOD_CATEGORIES = [
  { value: 'lactancia', label: 'Lactancia', icon: 'heart', tone: 'rosa' },
  { value: 'frutas', label: 'Frutas', icon: 'sprout', tone: 'durazno' },
  { value: 'verduras', label: 'Verduras', icon: 'sprout', tone: 'aqua' },
  { value: 'proteinas', label: 'Proteínas', icon: 'food', tone: 'rosa' },
  { value: 'legumbres', label: 'Legumbres', icon: 'food', tone: 'lila' },
  { value: 'cereales', label: 'Cereales', icon: 'food', tone: 'durazno' },
  { value: 'lacteos', label: 'Lácteos', icon: 'drop', tone: 'lila' },
  { value: 'grasas', label: 'Grasas saludables', icon: 'drop', tone: 'durazno' },
  { value: 'hidratacion', label: 'Hidratación', icon: 'drop', tone: 'aqua' },
  { value: 'evitar', label: 'Evitar', icon: 'alert', tone: 'durazno' },
];

export const foodCategory = (value) => FOOD_CATEGORIES.find((c) => c.value === value) || FOOD_CATEGORIES[0];

// Las recetas y los alimentos comparten tabla; los registros sin tipo son alimentos
export const isRecipe = (item) => item.kind === 'receta';

/** Un ingrediente o un paso por línea. */
export const textLines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);

export function foodAgeLabel({ minAgeMonths: min, maxAgeMonths: max }) {
  if (min == null) return '';
  if (max == null) return `Desde los ${min} meses`;
  return min === 0 ? `Hasta los ${max} meses` : `De ${min} a ${max} meses`;
}
