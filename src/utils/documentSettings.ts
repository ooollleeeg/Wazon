export interface DocumentSettings {
  workPerformer: string;
  licenseDetails: string;
  categorizationValidityYears: number;
  attestationValidityYears: number;
  instrumentalControlValidityMonths: number;
}

export interface CalendarOffset {
  years?: number;
  months?: number;
  days?: number;
}

export const DEFAULT_DOCUMENT_SETTINGS: DocumentSettings = {
  workPerformer: 'УРТЗІ ГУНП',
  licenseDetails:
    'Дозвіл на проведення робіт з ТЗІ для власних потреб, від 16.09.2024 № Д-14/123',
  categorizationValidityYears: 5,
  attestationValidityYears: 5,
  instrumentalControlValidityMonths: 20,
};

const TEXT_DEFAULT_FIELDS: Record<
  string,
  'workPerformer' | 'licenseDetails'
> = {
  performer: 'workPerformer',
  controlPerformer: 'workPerformer',
  checkPerformer: 'workPerformer',
  atestationPerformer: 'workPerformer',
  permissionPerformer: 'licenseDetails',
  checkPermissionPerformer: 'licenseDetails',
  permissionDetails: 'licenseDetails',
  atestationPermissionPerformer: 'licenseDetails',
};

export const applyDocumentTextDefaults = (
  values: Record<string, any>,
  settings: DocumentSettings,
) => {
  const result = { ...values };
  Object.entries(TEXT_DEFAULT_FIELDS).forEach(([field, setting]) => {
    if (Object.prototype.hasOwnProperty.call(result, field)) {
      result[field] = settings[setting];
    }
  });
  return result;
};

export const addCalendarOffset = (
  value: string,
  offset: CalendarOffset,
): string | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const sourceDate = new Date(Date.UTC(year, month - 1, day));
  if (
    sourceDate.getUTCFullYear() !== year ||
    sourceDate.getUTCMonth() !== month - 1 ||
    sourceDate.getUTCDate() !== day
  ) {
    return null;
  }

  const targetMonthIndex =
    year * 12 + month - 1 + (offset.years || 0) * 12 + (offset.months || 0);
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const targetDay = Math.min(
    day,
    new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate(),
  );
  const resultDate = new Date(Date.UTC(targetYear, targetMonth, targetDay));
  resultDate.setUTCDate(resultDate.getUTCDate() + (offset.days || 0));

  return [
    String(resultDate.getUTCFullYear()).padStart(4, '0'),
    String(resultDate.getUTCMonth() + 1).padStart(2, '0'),
    String(resultDate.getUTCDate()).padStart(2, '0'),
  ].join('-');
};
