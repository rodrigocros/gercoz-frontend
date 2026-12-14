import axios from 'axios';
import { api } from './api';

describe('api instance', () => {
  it('has baseURL set to localhost:3001', () => {
    expect(api.defaults.baseURL).toBe('http://localhost:3001');
  });

  it('has Content-Type header set', () => {
    expect(api.defaults.headers['Content-Type']).toBe('application/json');
  });

  it('não tenta refresh nem redireciona quando o logout responde 401', async () => {
    localStorage.setItem('refreshToken', 'rt-1');
    const refreshSpy = jest.spyOn(axios, 'post');

    await expect(
      api.post('/auth/logout', { token: 'rt-1' }, {
        adapter: (config) =>
          Promise.reject({ config, response: { status: 401 } }),
      }),
    ).rejects.toBeDefined();

    expect(refreshSpy).not.toHaveBeenCalled();
    refreshSpy.mockRestore();
    localStorage.clear();
  });
});
