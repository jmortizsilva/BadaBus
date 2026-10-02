import { decidirAvisoNovedades, INCRUSTADO } from '../actualizaciones-logica';

describe('decidirAvisoNovedades', () => {
  it('la primera vez solo memoriza, sin avisar', () => {
    expect(decidirAvisoNovedades(null, 'a')).toEqual({ avisar: false, idParaGuardar: 'a' });
  });

  it('avisa cuando llega un update distinto', () => {
    expect(decidirAvisoNovedades('a', 'b')).toEqual({ avisar: true, idParaGuardar: 'b' });
  });

  it('no repite el aviso con el mismo update', () => {
    expect(decidirAvisoNovedades('b', 'b')).toEqual({ avisar: false, idParaGuardar: 'b' });
  });

  it('volver al bundle incrustado no es una novedad', () => {
    expect(decidirAvisoNovedades('b', INCRUSTADO)).toEqual({ avisar: false, idParaGuardar: 'b' });
  });
});
