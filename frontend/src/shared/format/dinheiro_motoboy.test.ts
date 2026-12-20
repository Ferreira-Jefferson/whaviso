import { describe, expect, it } from 'vitest'
import { dinheiroAvoltar } from './dinheiro_motoboy'

describe('dinheiroAvoltar', () => {
  it('pedido fiado não entra no dinheiro a devolver (diego-r13-001)', () => {
    expect(dinheiroAvoltar([
      { forma_pagamento: 'dinheiro', total_centavos: 4400 },
      { forma_pagamento: 'dinheiro', total_centavos: 1000, fiado: true },
    ])).toBe(4400)
  })

  it('soma só as paradas em dinheiro', () => {
    expect(
      dinheiroAvoltar([
        { forma_pagamento: 'dinheiro', total_centavos: 3000 },
        { forma_pagamento: 'dinheiro', total_centavos: 4400 },
        { forma_pagamento: 'pix', total_centavos: 2400 },
      ]),
    ).toBe(7400)
  })
})
