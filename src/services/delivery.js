// Delivery prices (DZD) transcribed from the supplied courier rate sheet.
// null means stop-desk delivery is not listed for that wilaya.
export const WILAYA_DELIVERY_RATES = {
  Adrar: { home: 1300, stopDesk: 900 }, Chlef: { home: 850, stopDesk: 450 },
  Laghouat: { home: 950, stopDesk: 550 }, 'Oum El Bouaghi': { home: 850, stopDesk: 450 },
  Batna: { home: 900, stopDesk: 450 }, Bejaia: { home: 800, stopDesk: null },
  Biskra: { home: 950, stopDesk: 550 }, Bechar: { home: 1000, stopDesk: 650 },
  Blida: { home: 600, stopDesk: 400 }, Bouira: { home: 700, stopDesk: null },
  Tamanrasset: { home: 1500, stopDesk: 1050 }, Tebessa: { home: 900, stopDesk: null },
  Tlemcen: { home: 900, stopDesk: 500 }, Tiaret: { home: 850, stopDesk: null },
  'Tizi Ouzou': { home: 750, stopDesk: 450 }, Alger: { home: 400, stopDesk: 300 },
  Djelfa: { home: 950, stopDesk: 500 }, Jijel: { home: 900, stopDesk: null },
  Setif: { home: 800, stopDesk: 450 }, Saida: { home: 900, stopDesk: null },
  Skikda: { home: 900, stopDesk: 450 }, 'Sidi Bel Abbes': { home: 900, stopDesk: null },
  Annaba: { home: 850, stopDesk: 450 }, Guelma: { home: 900, stopDesk: 450 },
  Constantine: { home: 800, stopDesk: 450 }, Medea: { home: 800, stopDesk: null },
  Mostaganem: { home: 900, stopDesk: null }, "M'Sila": { home: 850, stopDesk: 500 },
  Mascara: { home: 900, stopDesk: null }, Ouargla: { home: 950, stopDesk: 600 },
  Oran: { home: 800, stopDesk: 450 }, 'El Bayadh': { home: 1000, stopDesk: null },
  'Bordj Bou Arreridj': { home: 800, stopDesk: null }, Boumerdes: { home: 700, stopDesk: null },
  'El Tarf': { home: 850, stopDesk: null }, Tissemsilt: { home: 900, stopDesk: null },
  'El Oued': { home: 950, stopDesk: 600 }, Khenchela: { home: 900, stopDesk: null },
  'Souk Ahras': { home: 900, stopDesk: 450 }, Tipaza: { home: 700, stopDesk: 450 },
  Mila: { home: 900, stopDesk: 450 }, 'Ain Defla': { home: 900, stopDesk: null },
  Naama: { home: 1000, stopDesk: null }, 'Ain Temouchent': { home: 900, stopDesk: null },
  Ghardaia: { home: 950, stopDesk: null }, Relizane: { home: 900, stopDesk: null },
  "El M'Ghair": { home: 950, stopDesk: null }, 'El Menia': { home: 1000, stopDesk: null },
  'Ouled Djellal': { home: 950, stopDesk: null }, 'Beni Abbes': { home: 1000, stopDesk: null },
  Timimoun: { home: 1300, stopDesk: null }, Touggourt: { home: 950, stopDesk: null },
  'In Salah': { home: 1500, stopDesk: null }, 'In Guezzam': { home: 1500, stopDesk: null },
};

export function deliveryPrice(wilaya, deliverTo) {
  const normalized = String(wilaya || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").trim().toLowerCase();
  const requested = normalized === 'algiers' ? 'alger' : normalized;
  const name = Object.keys(WILAYA_DELIVERY_RATES).find((entry) => entry.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === requested);
  const rates = WILAYA_DELIVERY_RATES[name];
  if (!rates) return null;
  return deliverTo === 'office' ? rates.stopDesk : rates.home;
}
