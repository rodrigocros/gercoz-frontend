/* eslint-disable */
// Gera src/lib/brazil-locations.ts a partir da API de localidades do IBGE.
// Uso: node scripts/generate-brazil-locations.mjs

const ESTADOS_URL =
  'https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome';
const MUNICIPIOS_URL =
  'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome';

const OUTPUT_PATH = new URL('../src/lib/brazil-locations.ts', import.meta.url);

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Falha ao baixar ${url}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function byName(a, b) {
  return a.nome.localeCompare(b.nome, 'pt-BR');
}

function writeLocations(states, citiesByState) {
  const header = [
    '/* eslint-disable */',
    '// Gerado por scripts/generate-brazil-locations.mjs — não editar.',
    '// Fonte: https://servicodados.ibge.gov.br/api/v1/localidades (IBGE).',
    '',
  ].join('\n');

  const statesCode = `export const BRAZILIAN_STATES: { uf: string; name: string }[] = ${JSON.stringify(
    states,
  )};\n`;

  const citiesCode = `export const CITIES_BY_STATE: Record<string, string[]> = ${JSON.stringify(
    citiesByState,
  )};\n`;

  const getCitiesCode = [
    'export function getCitiesByState(uf?: string): string[] {',
    "  if (!uf) return [];",
    "  return CITIES_BY_STATE[uf.toUpperCase()] ?? [];",
    '}',
    '',
  ].join('\n');

  return `${header}\n${statesCode}\n${citiesCode}\n${getCitiesCode}`;
}

async function main() {
  const [rawStates, rawCities] = await Promise.all([
    fetchJson(ESTADOS_URL),
    fetchJson(MUNICIPIOS_URL),
  ]);

  const states = [...rawStates]
    .sort(byName)
    .map(({ sigla, nome }) => ({ uf: sigla, name: nome }));

  const citiesByState = {};
  for (const city of rawCities) {
    const uf = city['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla;
    if (!uf) continue;
    if (!citiesByState[uf]) citiesByState[uf] = [];
    citiesByState[uf].push(city.nome);
  }

  for (const uf of Object.keys(citiesByState)) {
    citiesByState[uf].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  const { writeFileSync } = await import('node:fs');
  writeFileSync(OUTPUT_PATH, writeLocations(states, citiesByState), 'utf8');

  const cityCount = Object.values(citiesByState).reduce((sum, list) => sum + list.length, 0);
  console.log(`Gerado ${OUTPUT_PATH.pathname}`);
  console.log(`Estados: ${states.length}`);
  console.log(`Municípios: ${cityCount}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
