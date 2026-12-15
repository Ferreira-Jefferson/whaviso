-- Mais cargos comuns de cozinha no catálogo de plataforma (patricia-r5, P3: faltava "Confeiteira").
-- Dado de catálogo vai em migration (upsert), porque o seed não roda no cloud. Só acrescenta
-- cargos (loja_id NULL, não são de sistema): nenhum cargo existente muda de chave.
insert into public.cargos (loja_id, chave, nome, sistema) values
  (null, 'confeiteira',   'Confeiteira',   false),
  (null, 'padeiro',       'Padeiro',       false),
  (null, 'pizzaiolo',     'Pizzaiolo',     false),
  (null, 'churrasqueiro', 'Churrasqueiro', false),
  (null, 'sushiman',      'Sushiman',      false),
  (null, 'chapeiro',      'Chapeiro',      false),
  (null, 'salgadeira',    'Salgadeira',    false),
  (null, 'caixa',         'Caixa',         false)
on conflict (chave) where loja_id is null and chave is not null
do update set nome = excluded.nome, sistema = excluded.sistema;
