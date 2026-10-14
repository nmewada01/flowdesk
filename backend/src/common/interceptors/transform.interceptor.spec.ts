import { firstValueFrom, of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  it('wraps a handler value in the standard data envelope', async () => {
    const interceptor = new TransformInterceptor<unknown>();
    const result = await firstValueFrom(
      interceptor.intercept({} as never, { handle: () => of({ id: 4 }) }),
    );

    expect(result).toEqual({ data: { id: 4 } });
  });

  it('preserves null handler results', async () => {
    const interceptor = new TransformInterceptor<null>();
    const result = await firstValueFrom(
      interceptor.intercept({} as never, { handle: () => of(null) }),
    );

    expect(result).toEqual({ data: null });
  });
});
