/* ============================================================
   DELICIAS DE LA ABUELA — ZONAS DE DOMICILIO EN LORICA
   Fuente única de verdad usada por checkout y servidor.
============================================================ */

export const zones = [
  {
    id: 'centro',
    name: 'Centro Histórico',
    postalCode: '231020',
    neighborhoods: 'Centro, El Mercado, Parque Principal, Calle Real',
    fee: 4000,
    etaMinutes: '20–30 min',
  },
  {
    id: 'sanjose',
    name: 'San José / Kennedy',
    postalCode: '231021',
    neighborhoods: 'San José, Kennedy, San Vicente, Buenaventura',
    fee: 5000,
    etaMinutes: '25–35 min',
  },
  {
    id: 'cascajal',
    name: 'Nuevo Oriente / Cascajal',
    postalCode: '231022',
    neighborhoods: 'Nuevo Oriente, Cascajal, Los Alpes, Santa Teresita',
    fee: 6000,
    etaMinutes: '30–40 min',
  },
  {
    id: 'altoprado',
    name: 'Las Flores / Alto Prado',
    postalCode: '231023',
    neighborhoods: 'Las Flores, Alto Prado, Villa Country, Nueva Colombia',
    fee: 7000,
    etaMinutes: '35–45 min',
  },
  {
    id: 'afueras',
    name: 'Remolino / Afueras',
    postalCode: '231027',
    neighborhoods: 'Remolino, Vía San Bernardo, Vía Coveñas (casco urbano)',
    fee: 9000,
    etaMinutes: '40–55 min',
  },
]

export function findZoneById(zoneId) {
  return zones.find((z) => z.id === zoneId) || null
}
