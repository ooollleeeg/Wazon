import { useState, useEffect } from 'react';
// @ts-ignore
import '../../styles/ExpirationMonitoring.css';
import LoadingSpinner from '../common/LoadingSpinner';

interface ExpirationDocument {
  id: string | number;
  parentId: number;
  parentName: string;
  ktziId?: number;
  ktziName?: string;
  tabId: string;
  tabLabel: string;
  documentType: string;
  fieldName: string;
  fieldLabel: string;
  expirationDate: string;
  status: 'expired' | 'critical' | 'warning' | 'ok';
  daysUntilExpiration: number;
}

interface KtziExpirationDocument extends ExpirationDocument {
  ktziId: number;
}

const TABS_CONFIG = [
  {
    apiEndpoint: '/api/objects/class_a_systems',
    label: 'АС',
    tabId: 'class-a',
  },
  {
    apiEndpoint: '/api/objects/service_premises',
    label: 'Службові приміщення',
    tabId: 'service-premises',
  },
  { apiEndpoint: '/api/objects/krt', label: 'КРТ', tabId: 'krt' },
  { apiEndpoint: '/api/objects/iks', label: 'ІКС', tabId: 'iks' },
];

const AUTHORIZATION_NOTICE =
  'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки';

const COMPLIANCE_DOCUMENT_TYPES = new Set([
  'Атестат відповідності',
  'Декларація про відповідність вимогам нормативних документів',
  'Акт завершення робіт',
  AUTHORIZATION_NOTICE,
]);

const getStatus = (
  expirationDate: string,
): { status: 'expired' | 'critical' | 'warning' | 'ok'; days: number } => {
  if (!expirationDate) return { status: 'ok', days: Infinity };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expDate = new Date(expirationDate);
  expDate.setHours(0, 0, 0, 0);

  const diffMs = expDate.getTime() - today.getTime();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (days < 0) return { status: 'expired', days };
  if (days < 7) return { status: 'critical', days };
  if (days < 45) return { status: 'warning', days };
  return { status: 'ok', days };
};

const getStatusIcon = (
  status: 'expired' | 'critical' | 'warning' | 'ok',
): string => {
  switch (status) {
    case 'expired':
      return '⚫';
    case 'critical':
      return '🔴';
    case 'warning':
      return '🟡';
    case 'ok':
      return '🟢';
  }
};

const getStatusLabel = (
  status: 'expired' | 'critical' | 'warning' | 'ok',
): string => {
  switch (status) {
    case 'expired':
      return 'Закінчився';
    case 'critical':
      return 'Критично (< 7 днів)';
    case 'warning':
      return 'Попередження (< 45 днів)';
    case 'ok':
      return 'OK (> 45 днів)';
  }
};

const getDocumentTypeLabel = (documentType: string): string => {
  const translations: { [key: string]: string } = {
    categorization: 'Категоріювання',
    instrumentalControl: 'Інструментальний контроль',
    atestation: 'Атестація',
    complianceDocuments: 'Підтвердження відповідності вимогам ТЗІ',
    technicalTask: 'Технічне завдання',
  };
  return translations[documentType] || documentType;
};

const getUkrainianDayForm = (days: number): string => {
  const absDay = Math.abs(days);
  const remainder = absDay % 10;
  const remainder100 = absDay % 100;

  // Числа 11-19 всегда "днів"
  if (remainder100 >= 11 && remainder100 <= 19) {
    return 'днів';
  }

  switch (remainder) {
    case 1:
      return 'день';
    case 2:
    case 3:
    case 4:
      return 'дні';
    default:
      return 'днів';
  }
};

function ExpirationMonitoringTab() {
  const [documents, setDocuments] = useState<ExpirationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'date' | 'status'>('date');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'expired' | 'critical' | 'warning' | 'ok'
  >('all');

  const handleNavigateToCard = (tabId: string, parentId: number) => {
    const hash = `#${tabId}:${parentId}`;
    if (window.location.hash === hash) {
      window.dispatchEvent(new Event('app:navigate'));
    } else {
      window.location.hash = hash;
    }
  };

  useEffect(() => {
    // Add initial delay to ensure Express server is fully ready
    const timer = setTimeout(() => {
      fetchAllDocuments();
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  const fetchAllDocuments = async () => {
    setLoading(true);
    const allDocs: ExpirationDocument[] = [];

    try {
      const response = await fetch('/api/ktzi/documents', {
        signal: AbortSignal.timeout(30000),
      });
      if (response.ok) {
        const ktziDocuments = await response.json();
        if (Array.isArray(ktziDocuments)) {
          allDocs.push(
            ...ktziDocuments
              .filter(
                (document: ExpirationDocument) =>
                  !COMPLIANCE_DOCUMENT_TYPES.has(document.documentType),
              )
              .map((document: KtziExpirationDocument) => {
                const { status, days } = getStatus(document.expirationDate);
                return {
                  ...document,
                  tabId: 'ktzi',
                  parentId: document.ktziId,
                  status,
                  daysUntilExpiration: days,
                };
              }),
          );
        }
      }
    } catch (error) {
      console.error('Error fetching KTZI documents:', error);
    }

    for (const config of TABS_CONFIG) {
      try {
        const response = await fetch(config.apiEndpoint, {
          signal: AbortSignal.timeout(30000),
        });
        if (!response.ok) continue;

        const data = await response.json();

        if (Array.isArray(data)) {
          data.forEach((item: any) => {
            // Define which nested sections to check for each tab
            const nestedFieldsToCheck: {
              [key: string]: { [key: string]: string[] };
            } = {
              'class-a': {
                categorization: ['categorizationValidUntil'],
                instrumentalControl: ['controlTermin'],
                complianceDocuments: [
                  'validUntil',
                  'nextAuthorizationDeadline',
                ],
              },
              'service-premises': {
                instrumentalControl: ['controlTermin'],
              },
              krt: {
                categorization: ['categorizationValidUntil'],
                instrumentalControl: ['controlTermin'],
              },
              iks: {
                instrumentalControl: ['controlTermin'],
                complianceDocuments: [
                  'validUntil',
                  'nextAuthorizationDeadline',
                ],
              },
            };

            const fieldsToCheck = nestedFieldsToCheck[config.tabId] || {};

            // Check nested fields - only take the FIRST (current) record
            Object.entries(fieldsToCheck).forEach(([nestedName, fields]) => {
              if (
                (config.tabId === 'class-a' || config.tabId === 'krt') &&
                nestedName === 'categorization' &&
                item.informationCategory !== 'IV'
              ) {
                return;
              }

              if (
                Array.isArray(item[nestedName]) &&
                item[nestedName].length > 0
              ) {
                // IMPORTANT: Sort by dateField first to ensure newest is at index 0
                let nestedItems = [...item[nestedName]];

                // Determine which dateField to use for this nested section
                const dateFieldMap: { [key: string]: string } = {
                  categorization: 'categorizationActDate',
                  technicalTask: 'taskDate',
                  instrumentalControl: 'controlDate',
                  specialCheck: 'checkDate',
                  atestation: 'attestationRegDate',
                  protectionMeans: 'meanDate',
                  orders: 'orderDate',
                  complianceDocuments: 'dsszzіDate',
                };

                const dateField = dateFieldMap[nestedName];
                if (dateField) {
                  // Sort by dateField descending (newest first)
                  nestedItems.sort((a, b) => {
                    const dateA = a[dateField]
                      ? new Date(a[dateField]).getTime()
                      : 0;
                    const dateB = b[dateField]
                      ? new Date(b[dateField]).getTime()
                      : 0;
                    return dateB - dateA; // Descending
                  });
                }

                // Take only the first record (idx = 0) which is now the "current" (newest) version
                const nested = nestedItems[0];

                const fieldsToAdd =
                  nestedName === 'complianceDocuments'
                    ? [
                        nested.documentType === AUTHORIZATION_NOTICE
                          ? 'nextAuthorizationDeadline'
                          : 'validUntil',
                      ]
                    : fields;

                fieldsToAdd.forEach((nestedField) => {
                  if (nested[nestedField]) {
                    const { status, days } = getStatus(nested[nestedField]);
                    const isObjectCard = [
                      'class-a',
                      'service-premises',
                      'krt',
                    ].includes(config.tabId);
                    const objectName = isObjectCard
                      ? [
                          item.subdivisionName || 'Без підрозділу',
                          `прим. № ${item.premisesNumber || '—'}`,
                          ...(config.tabId === 'service-premises'
                            ? []
                            : [item.systemName || 'Без назви']),
                        ].join(', ')
                      : item.systemName ||
                        item.subdivisionName ||
                        item.name ||
                        'Без назви';

                    // Map nested field names to display labels
                    const fieldLabelMap: { [key: string]: string } = {
                      categorizationValidUntil: 'Акт категоріювання дійсний до',
                      controlTermin: 'Протокол контролю дійсний до',
                      attestationValidUntil: 'Атестація дійсна до',
                      validUntil: 'Документ про відповідність дійсний до',
                    };

                    allDocs.push({
                      id: `${item.id}-${nestedName}-0`,
                      parentId: item.id,
                      parentName: objectName,
                      ktziId: item.ktziId,
                      ktziName:
                        !isObjectCard &&
                        item.ktziId &&
                        nestedName !== 'complianceDocuments'
                          ? `${item.subdivisionName || 'Без підрозділу'}, прим. № ${
                              item.premisesNumber || '—'
                            }`
                          : undefined,
                      tabId: config.tabId,
                      tabLabel:
                        nestedName === 'categorization' &&
                        (config.tabId === 'class-a' || config.tabId === 'krt')
                          ? config.tabId === 'class-a'
                            ? 'АС (IV)'
                            : 'КРТ (IV)'
                          : config.label,
                      documentType: nestedName,
                      fieldName: nestedField,
                      fieldLabel: fieldLabelMap[nestedField] || nestedField,
                      expirationDate: nested[nestedField],
                      status,
                      daysUntilExpiration: days,
                    });
                  }
                });
              }
            });
          });
        }
      } catch (error) {
        console.error(`Error fetching ${config.label}:`, error);
      }

      // Add small delay between requests to avoid overwhelming the server
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    const sharedDocumentTypes = new Set(['categorization', 'atestation']);
    const uniqueDocuments = allDocs.filter((document, index) => {
      if (!document.ktziId || !sharedDocumentTypes.has(document.documentType)) {
        return true;
      }

      const firstDocumentIndex = allDocs.findIndex(
        (candidate) =>
          candidate.ktziId === document.ktziId &&
          candidate.documentType === document.documentType,
      );

      return firstDocumentIndex === index;
    });

    setDocuments(uniqueDocuments);
    setLoading(false);
  };

  const filteredDocs = documents.filter((doc) => {
    if (filterStatus === 'all') return true;
    return doc.status === filterStatus;
  });

  const sortedDocs = [...filteredDocs].sort((a, b) => {
    if (sortBy === 'date') {
      return a.daysUntilExpiration - b.daysUntilExpiration;
    } else {
      const statusOrder = { expired: 0, critical: 1, warning: 2, ok: 3 };
      return statusOrder[a.status] - statusOrder[b.status];
    }
  });

  const stats = {
    total: documents.length,
    expired: documents.filter((d) => d.status === 'expired').length,
    critical: documents.filter((d) => d.status === 'critical').length,
    warning: documents.filter((d) => d.status === 'warning').length,
    ok: documents.filter((d) => d.status === 'ok').length,
  };

  const formatDate = (dateStr: string): string => {
    try {
      return new Date(dateStr).toLocaleDateString('uk-UA');
    } catch {
      return dateStr;
    }
  };

  return (
    <div className='expiration-monitoring'>
      <div className='monitoring-header'>
        <h2>📊 Моніторинг термінів дії документів</h2>
        <button
          className='refresh-btn'
          onClick={fetchAllDocuments}
          disabled={loading}
        >
          {loading ? 'Завантаження...' : '🔄 Оновити'}
        </button>
      </div>

      {/* Statistics Cards */}
      <div className='stats-grid'>
        <div className='stat-card stat-total'>
          <div className='stat-icon'>⚪</div>
          <div className='stat-number'>{stats.total}</div>
          <div className='stat-label'>Всього документів</div>
        </div>
        <div className='stat-card stat-expired'>
          <div className='stat-icon'>⚫</div>
          <div className='stat-number'>{stats.expired}</div>
          <div className='stat-label'>Закінчилися</div>
        </div>
        <div className='stat-card stat-critical'>
          <div className='stat-icon'>🔴</div>
          <div className='stat-number'>{stats.critical}</div>
          <div className='stat-label'>Критично</div>
        </div>
        <div className='stat-card stat-warning'>
          <div className='stat-icon'>🟡</div>
          <div className='stat-number'>{stats.warning}</div>
          <div className='stat-label'>Попередження</div>
        </div>
        <div className='stat-card stat-ok'>
          <div className='stat-icon'>🟢</div>
          <div className='stat-number'>{stats.ok}</div>
          <div className='stat-label'>OK</div>
        </div>
      </div>

      {/* Filters */}
      <div className='monitoring-controls'>
        <div className='filter-group'>
          <label>Фільтр по статусу:</label>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
          >
            <option value='all'>Усі ({documents.length})</option>
            <option value='expired'>⚫ Закінчилися ({stats.expired})</option>
            <option value='critical'>🔴 Критично ({stats.critical})</option>
            <option value='warning'>🟡 Попередження ({stats.warning})</option>
            <option value='ok'>🟢 OK ({stats.ok})</option>
          </select>
        </div>

        <div className='sort-group'>
          <label>Сортування:</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
          >
            <option value='date'>По даті закінчення</option>
            <option value='status'>По статусу</option>
          </select>
        </div>
      </div>

      {/* Documents Table */}
      <div className='monitoring-table-container'>
        {loading ? null : sortedDocs.length > 0 ? (
          <table className='monitoring-table'>
            <thead>
              <tr>
                <th>Статус</th>
                <th>Захід ТЗІ</th>
                <th>Об'єкт</th>
                <th>Тип об'єкта</th>
                <th>Термін дії</th>
                <th>Залишилось</th>
                <th>Картка об'єкта</th>
              </tr>
            </thead>
            <tbody>
              {sortedDocs.map((doc, idx) => (
                <tr key={idx} className={`status-${doc.status}`}>
                  <td className='status-cell'>
                    <span
                      className='status-badge'
                      title={getStatusLabel(doc.status)}
                    >
                      {getStatusIcon(doc.status)}
                    </span>
                  </td>
                  <td>
                    <div className='doc-type'>
                      {getDocumentTypeLabel(doc.documentType)}
                    </div>
                  </td>
                  <td className='parent-name'>
                    {doc.ktziName || doc.parentName}
                  </td>
                  <td>
                    <span className='tab-badge'>{doc.tabLabel}</span>
                  </td>
                  <td className='expiration-date'>
                    {formatDate(doc.expirationDate)}
                  </td>
                  <td className='days-remaining'>
                    <strong className={`days-${doc.status}`}>
                      {doc.daysUntilExpiration < 0
                        ? `${Math.abs(doc.daysUntilExpiration)} ${getUkrainianDayForm(doc.daysUntilExpiration)} тому`
                        : `${doc.daysUntilExpiration} ${getUkrainianDayForm(doc.daysUntilExpiration)}`}
                    </strong>
                  </td>
                  <td>
                    <button
                      className='nav-link'
                      onClick={() =>
                        handleNavigateToCard(doc.tabId, doc.parentId)
                      }
                    >
                      → Перейти
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className='empty-state'>
            <p>🎉 Немає документів із цим статусом</p>
          </div>
        )}
      </div>
      {loading && (
        <LoadingSpinner
          size='medium'
          fullScreen
          label='Завантаження записів моніторингу...'
        />
      )}
    </div>
  );
}

export default ExpirationMonitoringTab;
