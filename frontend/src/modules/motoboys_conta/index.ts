// Motoboys da conta: quem entrega em mais de uma loja. O registry de rotas faz:
// pagina: lazy(() => import('@/modules/motoboys_conta')).
export { default } from './pages/MotoboysConta'
// A página pública do motoboy (/motoboy/:token) sai por MotoboyPublico, fora do login.
export { default as MotoboyPublico } from './pages/MotoboyPublico'
// O acerto do motoboy, com link próprio no menu do financeiro.
export { default as AcertoMotoboys } from './pages/AcertoMotoboys'
