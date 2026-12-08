/**
 * Turns `src/data/perplexity-cost-router.json` into props for the generic charts.
 * Every measured figure shown in a tooltip, table, or accessible name comes from
 * that file via exactNum / exactUsd. Axis ticks are the only rounded labels.
 */
import data from '../../data/perplexity-cost-router.json';
import { axisRate, axisUsd, exactNum, exactUsd } from './format';
import type { BarGroupInput, LegendItem, ScatterPointInput, StackRowInput, Tip, ToggleSpec } from './types';

const WEB_MODELS = [
  'perplexity/glm-5.3-flash',
  'google/gemini-3.8-flash',
  'perplexity/glm-5.3',
  'xai/grok-4.7',
] as const;

const CATEGORIES: { id: string; label: string }[] = [
  { id: 'web-lookup', label: 'Web lookup' },
  { id: 'code-structured', label: 'Structured code' },
  { id: 'multi-step-calc', label: 'Multi-step calc' },
  { id: 'no-search-reasoning', label: 'No-search reasoning' },
];

/** Policies the post compares with the router. The rest stay on the chart, behind a toggle. */
const BASELINES = new Set([
  'router',
  'oracle',
  'agent google/gemini-3.8-flash code_mode=off',
  'agent perplexity/glm-5.3 code_mode=off',
  'agent perplexity/glm-5.3-flash code_mode=off',
  'orchestrator perplexity/deepseek-v4.1-flash code_mode=off',
]);

const COST_TICKS = [0, 0.02, 0.04, 0.06, 0.08].map((value) => ({ value, label: axisUsd(value) }));
const MEAN_TICKS = [0, 0.01, 0.02, 0.03, 0.04, 0.05].map((value) => ({ value, label: axisUsd(value) }));
const RATE_TICKS = [0.8, 0.85, 0.9, 0.95, 1].map((value) => ({ value, label: axisRate(value) }));
const TRIAL_TICKS = [0, 10, 20, 30].map((value) => ({ value, label: String(value) }));

function must<T>(value: T | undefined, message: string): T {
  if (value === undefined) throw new Error(message);
  return value;
}

function shortModel(model: string) {
  const slash = model.lastIndexOf('/');
  return slash === -1 ? model : model.slice(slash + 1);
}

/** Short names for on-chart Pareto labels. The tooltip keeps the full model id. */
function paretoName(model: string) {
  return shortModel(model).replace('gemini-3.8-flash', 'gemini').replace('deepseek-v4.1-flash', 'deepseek');
}

function tip(title: string, rows: Tip['rows']): Tip {
  return { title, rows };
}

function fraction(successes: number, trials: number) {
  return `${exactNum(successes)}/${exactNum(trials)}`;
}

const webGroups: BarGroupInput[] = WEB_MODELS.map((model) => {
  const bars = (['off', 'on'] as const).map((mode) => {
    const row = must(
      data.web_lookup.find((item) => item.model === model && item.code_mode === mode),
      `missing web lookup row for ${model} ${mode}`,
    );
    return {
      series: row.code_mode,
      swatch: row.code_mode === 'off' ? 'accent' : 'blue',
      tone: row.successes === row.trials ? ('solid' as const) : ('hatch' as const),
      value: row.cost_per_success_usd,
      endLabel: fraction(row.successes, row.trials),
      aria: `${row.model}, Code Mode ${row.code_mode}. Cost per success ${exactUsd(row.cost_per_success_usd)}. ${exactNum(row.successes)} of ${exactNum(row.trials)} passed.`,
      tip: tip(shortModel(model), [
        { dt: 'Model', dd: row.model },
        { dt: 'Code Mode', dd: row.code_mode },
        { dt: 'Cost per success', dd: exactUsd(row.cost_per_success_usd) },
        { dt: 'Passes', dd: fraction(row.successes, row.trials) },
        { dt: 'Trials', dd: exactNum(row.trials) },
        { dt: 'Successes', dd: exactNum(row.successes) },
      ]),
    };
  });
  return { label: shortModel(model), bars };
});

const webToggles: ToggleSpec[] = [
  { id: 'both', label: 'Both' },
  { id: 'off', label: 'Code Mode off', series: ['off'] },
  { id: 'on', label: 'Code Mode on', series: ['on'] },
];

export const webLookup = {
  id: 'web-lookup',
  summary: 'Grouped bar chart of web-lookup cost per success for four models, Code Mode off and on.',
  caption:
    'Cost per success on web lookups. Each group is one model, Code Mode off above Code Mode on. The figure at the end of a bar is passes out of trials. Hatched bars missed at least one trial.',
  xLabel: 'Cost per success (USD)',
  xMax: 0.08,
  xTicks: COST_TICKS,
  groups: webGroups,
  toggles: webToggles,
  toggleLabel: 'Code Mode',
  legend: [
    { swatch: 'accent', label: 'Code Mode off' },
    { swatch: 'blue', label: 'Code Mode on' },
    { swatch: 'accent', hatch: true, label: 'Hatched: missed a trial' },
  ] satisfies LegendItem[],
  table: {
    headers: ['Model', 'Code Mode', 'Successes', 'Trials', 'Cost per success'],
    numeric: [2, 3, 4],
    rows: webGroups.flatMap((group) =>
      group.bars.map((bar) => {
        const model = bar.tip.rows.find((row) => row.dt === 'Model')!.dd;
        const mode = bar.series;
        const source = data.web_lookup.find((row) => row.model === model && row.code_mode === mode)!;
        return [
          source.model,
          source.code_mode,
          exactNum(source.successes),
          exactNum(source.trials),
          exactUsd(source.cost_per_success_usd),
        ];
      }),
    ),
  },
};

function armPoint(arm: (typeof data.arms_by_cost)[number]): ScatterPointInput {
  const pareto = arm.pareto;
  return {
    series: pareto ? 'pareto' : 'dominated',
    swatch: pareto ? 'accent' : 'slate',
    x: arm.mean_cost_usd,
    y: arm.pass_rate,
    label: pareto ? `${paretoName(arm.model)} ${arm.code_mode}` : undefined,
    labelBias: arm.mean_cost_usd === 0 ? 'right' : arm.pass_rate === 1 ? 'left' : 'right',
    aria: `${arm.label}. Pass rate ${exactNum(arm.pass_rate)}. Mean cost ${exactUsd(arm.mean_cost_usd)}. Cost per success ${exactUsd(arm.cost_per_success_usd)}. ${exactNum(arm.successes)} successes in ${exactNum(arm.trials)} trials. Wilson 95% ${exactNum(arm.wilson_low)} to ${exactNum(arm.wilson_high)}.`,
    tip: tip(arm.label, [
      { dt: 'Pass rate', dd: exactNum(arm.pass_rate) },
      { dt: 'Mean cost', dd: exactUsd(arm.mean_cost_usd) },
      { dt: 'Cost per success', dd: exactUsd(arm.cost_per_success_usd) },
      { dt: 'Trials', dd: exactNum(arm.trials) },
      { dt: 'Successes', dd: exactNum(arm.successes) },
      { dt: 'Wilson 95%', dd: `${exactNum(arm.wilson_low)} to ${exactNum(arm.wilson_high)}` },
      { dt: 'Pareto', dd: pareto ? 'yes' : 'no' },
    ]),
  };
}

export const armScatter = {
  id: 'cost-vs-pass-rate',
  summary: 'Scatter plot of mean cost per trial against pass rate for 10 arms, with Pareto arms highlighted.',
  caption:
    'Mean cost per trial against pass rate for all 10 arms. Highlighted dots are on the Pareto frontier: nothing else here was both cheaper and more accurate. A point’s tooltip has the trials, the successes, the Wilson 95% interval, and the cost per success.',
  xLabel: 'Mean cost (USD)',
  yLabel: 'Pass rate',
  xDomain: [0, 0.05] as [number, number],
  yDomain: [0.76, 1.04] as [number, number],
  xTicks: MEAN_TICKS,
  yTicks: RATE_TICKS,
  points: data.arms_by_cost.map(armPoint),
  toggles: [
    { id: 'all', label: 'All arms' },
    { id: 'pareto', label: 'Pareto only', hide: 'dominated' },
  ] satisfies ToggleSpec[],
  toggleLabel: 'Arms',
  legend: [
    { swatch: 'accent', label: 'Pareto' },
    { swatch: 'slate', label: 'Dominated' },
  ] satisfies LegendItem[],
  table: {
    headers: ['Arm', 'Trials', 'Successes', 'Pass rate', 'Wilson low', 'Wilson high', 'Mean cost', 'Cost per success', 'Pareto'],
    numeric: [1, 2, 3, 4, 5, 6, 7],
    rows: data.arms_by_cost.map((arm) => [
      arm.label,
      exactNum(arm.trials),
      exactNum(arm.successes),
      exactNum(arm.pass_rate),
      exactNum(arm.wilson_low),
      exactNum(arm.wilson_high),
      exactUsd(arm.mean_cost_usd),
      exactUsd(arm.cost_per_success_usd),
      arm.pareto ? 'yes' : 'no',
    ]),
  },
};

function hasCost(
  row: (typeof data.policies)[number],
): row is (typeof data.policies)[number] & { cost_per_success_usd: number; total_cost_usd: number } {
  return row.cost_per_success_usd !== null && row.total_cost_usd !== null;
}

const pricedPolicies = data.policies.filter(hasCost);

function policyPoint(row: (typeof pricedPolicies)[number]): ScatterPointInput {
  const callout = row.policy === 'router' || row.policy === 'oracle';
  const fractionLabel = fraction(row.successes, row.trials);
  let bias: ScatterPointInput['labelBias'] = 'right';
  if (row.policy === 'oracle') bias = 'up';
  else if (row.policy === 'router') bias = 'down';
  else if (row.pass_rate === 1) bias = 'down';
  else if (row.cost_per_success_usd > 0.04) bias = 'left';
  else if (row.cost_per_success_usd === 0) bias = 'right';
  return {
    series: BASELINES.has(row.policy) ? 'baseline' : 'other',
    swatch: row.policy === 'router' ? 'accent' : row.policy === 'oracle' ? 'hollow' : 'slate',
    x: row.cost_per_success_usd,
    y: row.pass_rate,
    emphasis: callout,
    label: callout ? `${row.policy} ${fractionLabel}` : fractionLabel,
    labelBias: bias,
    aria: `${row.policy}. Cost per success ${exactUsd(row.cost_per_success_usd)}. Pass rate ${exactNum(row.pass_rate)}. ${exactNum(row.successes)} successes in ${exactNum(row.trials)} trials. Total cost ${exactUsd(row.total_cost_usd)}.`,
    tip: tip(row.policy, [
      { dt: 'Pass rate', dd: exactNum(row.pass_rate) },
      { dt: 'Cost per success', dd: exactUsd(row.cost_per_success_usd) },
      { dt: 'Successes', dd: exactNum(row.successes) },
      { dt: 'Trials', dd: exactNum(row.trials) },
      { dt: 'Total cost', dd: exactUsd(row.total_cost_usd) },
    ]),
  };
}

const grokOff = must(
  data.policies.find((row) => row.policy === 'agent xai/grok-4.7 code_mode=off'),
  'missing grok-4.7 code mode off policy',
);

export const policyScatter = {
  id: 'router-vs-arms',
  summary:
    'Dot plot of cost per success against pass rate for the router, the oracle, and every fixed arm with a recorded cost. grok-4.7 with Code Mode off is excluded because its cost is blank.',
  caption:
    'Cost per success against pass rate. Each dot is labeled with successes out of trials. The router and the oracle are called out. grok-4.7 with Code Mode off is left out, because its cost is blank.',
  xLabel: 'Cost per success (USD)',
  yLabel: 'Pass rate',
  xDomain: [0, 0.05] as [number, number],
  yDomain: [0.76, 1.04] as [number, number],
  xTicks: MEAN_TICKS,
  yTicks: RATE_TICKS,
  points: pricedPolicies.map(policyPoint),
  toggles: [
    { id: 'all', label: 'All policies' },
    { id: 'baselines', label: 'Router and baselines', hide: 'other' },
  ] satisfies ToggleSpec[],
  toggleLabel: 'Policies',
  legend: [
    { swatch: 'accent', label: 'Router' },
    { swatch: 'hollow', label: 'Oracle' },
    { swatch: 'slate', label: 'Fixed arm' },
  ] satisfies LegendItem[],
  table: {
    headers: ['Policy', 'Successes', 'Trials', 'Pass rate', 'Cost per success', 'Total cost'],
    numeric: [1, 2, 3, 4, 5],
    rows: [
      ...pricedPolicies.map((row) => [
        row.policy,
        exactNum(row.successes),
        exactNum(row.trials),
        exactNum(row.pass_rate),
        exactUsd(row.cost_per_success_usd),
        exactUsd(row.total_cost_usd),
      ]),
      [
        grokOff.policy,
        exactNum(grokOff.successes),
        exactNum(grokOff.trials),
        exactNum(grokOff.pass_rate),
        'blank',
        'blank',
      ],
    ],
  },
};

function segmentKey(row: (typeof data.router_split)[number]) {
  if (row.endpoint === 'orchestrator' && row.model.includes('deepseek')) return 'orch-deepseek';
  if (row.endpoint === 'orchestrator') return 'orch-flash';
  if (row.model.endsWith('glm-5.3-flash')) return 'agent-flash';
  if (row.model.endsWith('glm-5.3')) return 'agent-glm';
  return 'agent-gemini';
}

function segmentSwatch(key: string) {
  if (key === 'agent-flash') return 'accent';
  if (key === 'agent-glm') return 'blue';
  if (key === 'agent-gemini') return 'plum';
  return 'teal';
}

const routerRows: StackRowInput[] = CATEGORIES.map((category) => {
  const slices = data.router_split.filter((row) => row.category === category.id);
  return {
    label: category.label,
    segments: slices.map((row) => {
      const key = segmentKey(row);
      const free = row.spend_usd === 0;
      const rows = [
        { dt: 'Task group', dd: category.label },
        { dt: 'Model', dd: row.model },
        { dt: 'Endpoint', dd: row.endpoint },
        { dt: 'Code Mode', dd: row.code_mode },
        { dt: 'Passes', dd: fraction(row.successes, row.trials) },
        { dt: 'Trials', dd: exactNum(row.trials) },
        { dt: 'Spend', dd: exactUsd(row.spend_usd) },
      ];
      if (free) rows.push({ dt: 'Price', dd: '$0 through 2026-12-15' });
      return {
        series: key,
        swatch: segmentSwatch(key),
        tone: key === 'orch-flash' ? ('hatch' as const) : ('solid' as const),
        value: row.trials,
        insideLabel: fraction(row.successes, row.trials),
        aria: `${category.label}. ${row.endpoint} ${row.model}, Code Mode ${row.code_mode}. ${exactNum(row.successes)} of ${exactNum(row.trials)} passed. Spend ${exactUsd(row.spend_usd)}.${free ? ' Priced at $0 through 2026-12-15.' : ''}`,
        tip: tip(category.label, rows),
      };
    }),
  };
});

export const routerSplitChart = {
  id: 'router-spend',
  summary:
    'Stacked bar chart of the router’s 120 trials by task group. Teal segments are Orchestrator calls priced at $0 through 2026-12-15.',
  caption:
    'Where the router’s 120 trials went. The length of a segment is the number of trials, not the dollars. Teal is an Orchestrator call, $0 per million tokens through 2026-12-15.',
  xLabel: 'Trials',
  xMax: 30,
  xTicks: TRIAL_TICKS,
  rows: routerRows,
  legend: [
    { swatch: 'accent', label: 'glm-5.3-flash · agent · off', key: 'agent-flash' },
    { swatch: 'blue', label: 'glm-5.3 · agent · off', key: 'agent-glm' },
    { swatch: 'plum', label: 'gemini-3.8-flash · agent · off', key: 'agent-gemini' },
    { swatch: 'teal', label: 'deepseek-v4.1-flash · orchestrator · $0 through 2026-12-15', key: 'orch-deepseek' },
    {
      swatch: 'teal',
      hatch: true,
      label: 'glm-5.3-flash · orchestrator · $0 through 2026-12-15',
      key: 'orch-flash',
    },
  ] satisfies LegendItem[],
  table: {
    headers: ['Task group', 'Endpoint', 'Model', 'Code Mode', 'Successes', 'Trials', 'Spend'],
    numeric: [4, 5, 6],
    rows: CATEGORIES.flatMap((category) =>
      data.router_split
        .filter((row) => row.category === category.id)
        .map((row) => [
          category.label,
          row.endpoint,
          row.model,
          row.code_mode,
          exactNum(row.successes),
          exactNum(row.trials),
          exactUsd(row.spend_usd),
        ]),
    ),
  },
};
