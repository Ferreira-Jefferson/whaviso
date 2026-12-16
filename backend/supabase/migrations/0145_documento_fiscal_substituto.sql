-- Nota substituta (patricia-l9-nota-substituta). O índice único por pedido e tipo impedia emitir
-- outra NFC-e depois de cancelar a primeira. A nota cancelada continua no banco, como histórico,
-- e sai da regra: só pode haver uma nota viva (pendente, emitida ou com erro) por pedido e tipo.
drop index public.documentos_fiscais_pedido_tipo;
create unique index documentos_fiscais_pedido_tipo
  on public.documentos_fiscais (pedido_id, tipo)
  where status <> 'cancelado';
