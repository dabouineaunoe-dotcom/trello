/** Choix du rappel d'échéance (minutes avant ; `none` = aucun). */
export const REMINDER_OPTIONS = [
  { value: 'none', label: 'Aucun' },
  { value: '0', label: 'À l’heure de l’échéance' },
  { value: '5', label: '5 minutes avant' },
  { value: '15', label: '15 minutes avant' },
  { value: '60', label: '1 heure avant' },
  { value: '120', label: '2 heures avant' },
  { value: '1440', label: '1 jour avant' },
  { value: '2880', label: '2 jours avant' },
];
