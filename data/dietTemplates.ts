import { DietPlan } from './types';

export interface DietTemplate {
  id: string;
  label: string;
  dietPlan: DietPlan;
}

export const DIET_TEMPLATES: DietTemplate[] = [
  {
    id: 'fat-loss',
    label: 'Weight Loss',
    dietPlan: {
      breakfast: '3 egg whites + 1 whole egg, 40g oats, black coffee',
      lunch: '150g grilled chicken/paneer, 1 multigrain roti, green salad',
      snack: 'Green tea + 1 apple + 10 soaked almonds',
      dinner: 'Clear vegetable soup, 120g grilled fish/tofu, sautéed veggies',
      notes: 'Calorie deficit plan. 3.5L water daily, avoid sugary drinks.',
    },
  },
  {
    id: 'muscle-gain',
    label: 'Muscle Gain',
    dietPlan: {
      breakfast: '4 whole eggs or 150g paneer bhurji, 80g oats with banana & peanut butter',
      lunch: '200g chicken breast/soya chunks, 200g rice, dal, mixed veggies',
      snack: '1 scoop whey protein + 15 almonds + 1 banana (pre/post workout)',
      dinner: '180g grilled chicken/fish, 2 chapatis, steamed broccoli',
      notes: 'High-protein hypertrophy plan. Sleep 7–8 hours & stay hydrated.',
    },
  },
  {
    id: 'veg-fit',
    label: 'Balanced Veg',
    dietPlan: {
      breakfast: '2 moong dal chillas with mint chutney + Greek yogurt',
      lunch: '150g paneer/tofu stir-fry, 2 rotis, cucumber-tomato salad',
      snack: 'Roasted makhana (30g) + sprouts chaat + green tea',
      dinner: 'Lentil soup, 100g cottage cheese, sautéed greens',
      notes: 'Clean vegetarian maintenance diet. Keep oil & sodium moderate.',
    },
  },
];
