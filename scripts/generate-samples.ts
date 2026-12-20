// Generates the synthetic sample datasets in public/samples (run: npm run samples).
import { mkdirSync, writeFileSync } from 'node:fs';

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

function sales(rand: () => number): string {
  const regions = ['North', 'South', 'East', 'West'];
  // West grows fastest; the rest grow slowly.
  const growth: Record<string, number> = { North: 0.04, South: 0.06, East: 0.03, West: 0.3 };
  const products = [
    ['Laptop', 'Electronics', 899], ['Headphones', 'Electronics', 129], ['Monitor', 'Electronics', 249],
    ['Desk', 'Furniture', 349], ['Chair', 'Furniture', 189], ['Lamp', 'Furniture', 45],
    ['Notebook', 'Office', 6], ['Pen set', 'Office', 12],
  ] as const;
  const start = new Date(Date.UTC(2023, 0, 1));
  const lines = ['order_id,order_date,region,product,category,units,unit_price,revenue'];
  let id = 1;
  for (let i = 0; i < 1095; i++) {
    const d = addDays(start, i);
    if (d.getUTCFullYear() > 2025) break;
    const year = d.getUTCFullYear() - 2023;
    const q4 = d.getUTCMonth() >= 9 ? 1.6 : 1;
    for (const region of regions) {
      const expected = 3.2 * Math.pow(1 + growth[region], year) * q4;
      const n = Math.floor(expected + rand());
      for (let k = 0; k < n; k++) {
        const [product, category, price] = products[Math.floor(rand() * products.length)];
        const units = 1 + Math.floor(rand() * (category === 'Office' ? 20 : 4));
        const unitPrice = Math.round(price * (0.9 + rand() * 0.2) * 100) / 100;
        const revenue = Math.round(units * unitPrice * 100) / 100;
        lines.push(`${id++},${day(d)},${region},${product},${category},${units},${unitPrice},${revenue}`);
      }
    }
  }
  return lines.join('\n') + '\n';
}

function saas(rand: () => number): string {
  const plans = [['Free', 0, 400, 0.08], ['Pro', 29, 120, 0.03], ['Team', 99, 30, 0.015]] as const;
  const lines = ['month,plan,signups,churned,active_customers,mrr'];
  const active: Record<string, number> = { Free: 2000, Pro: 600, Team: 90 };
  for (let m = 0; m < 48; m++) {
    const y = 2022 + Math.floor(m / 12);
    const month = `${y}-${String((m % 12) + 1).padStart(2, '0')}`;
    for (const [plan, price, baseSignups, churnRate] of plans) {
      const signups = Math.round(baseSignups * (1 + m * 0.01) * (0.85 + rand() * 0.3));
      // Churn spike: Pro plan, July 2024 (a price change in the story).
      const spike = plan === 'Pro' && month === '2024-07' ? 4 : 1;
      const churned = Math.round(active[plan] * churnRate * spike * (0.8 + rand() * 0.4));
      active[plan] = Math.max(0, active[plan] + signups - churned);
      lines.push(`${month},${plan},${signups},${churned},${active[plan]},${active[plan] * price}`);
    }
  }
  return lines.join('\n') + '\n';
}

function weather(rand: () => number): string {
  // [city, mean temp °C, seasonal swing, rain chance, mean rain mm on rainy days]
  const cities = [
    ['Seattle', 11, 7, 0.55, 9], ['Phoenix', 24, 10, 0.08, 6], ['Chicago', 10, 13, 0.3, 8],
    ['Miami', 25, 4, 0.3, 11], ['Denver', 10, 11, 0.22, 5],
  ] as const;
  const lines = ['date,city,temp_c,rain_mm'];
  const start = new Date(Date.UTC(2024, 0, 1));
  for (let i = 0; i < 731; i++) {
    const d = addDays(start, i);
    const season = -Math.cos(((i % 365) / 365) * 2 * Math.PI);
    for (const [city, mean, swing, rainChance, rainMm] of cities) {
      const temp = Math.round((mean + swing * season + (rand() - 0.5) * 6) * 10) / 10;
      const rain = rand() < rainChance ? Math.round(rand() * rainMm * 2 * 10) / 10 : 0;
      lines.push(`${day(d)},${city},${temp},${rain}`);
    }
  }
  return lines.join('\n') + '\n';
}

export function generateSamples(seed: number): Record<string, string> {
  const rand = mulberry32(seed);
  const list = [
    { id: 'sales', file: 'sales.csv', title: 'Store sales 2023–2025', questions: [
      'Which region grew fastest from 2023 to 2025?',
      'How strong is the Q4 seasonality? Show revenue by month.',
      'Which category has the highest average order value, and is the difference significant?',
    ] },
    { id: 'saas_metrics', file: 'saas_metrics.csv', title: 'SaaS metrics by plan', questions: [
      'Which month had the biggest churn spike, and in which plan?',
      'Plot MRR over time for each plan.',
      'What is the average monthly churn rate for each plan?',
    ] },
    { id: 'weather', file: 'weather.csv', title: 'Daily weather, 5 cities', questions: [
      'Which city is the rainiest, and by how much?',
      'Is temperature correlated with rain in each city?',
      'Plot the average monthly temperature for each city.',
    ] },
  ];
  return {
    'sales.csv': sales(rand),
    'saas_metrics.csv': saas(rand),
    'weather.csv': weather(rand),
    'samples.json': JSON.stringify(list, null, 2) + '\n',
  };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/generate-samples.ts')) {
  mkdirSync('public/samples', { recursive: true });
  for (const [name, text] of Object.entries(generateSamples(42))) writeFileSync(`public/samples/${name}`, text);
  console.log('wrote public/samples');
}
