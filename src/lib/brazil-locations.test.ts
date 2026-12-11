import { BRAZILIAN_STATES, CITIES_BY_STATE, getCitiesByState } from './brazil-locations';

describe('brazil-locations', () => {
  it('tem 27 UFs e São Paulo entre elas', () => {
    expect(BRAZILIAN_STATES).toHaveLength(27);
    expect(BRAZILIAN_STATES).toContainEqual({ uf: 'SP', name: 'São Paulo' });
  });

  it('getCitiesByState("SP") inclui "São Paulo"', () => {
    const cities = getCitiesByState('SP');
    expect(cities.length).toBeGreaterThan(0);
    expect(cities).toContain('São Paulo');
  });

  it('getCitiesByState(undefined) retorna []', () => {
    expect(getCitiesByState(undefined)).toEqual([]);
  });

  it('agrupa todas as cidades por UF presente em BRAZILIAN_STATES', () => {
    const totalCities = Object.values(CITIES_BY_STATE).reduce(
      (sum, list) => sum + list.length,
      0,
    );
    expect(totalCities).toBeGreaterThan(5000);
    for (const state of BRAZILIAN_STATES) {
      expect(CITIES_BY_STATE[state.uf]).toBeDefined();
    }
  });
});
