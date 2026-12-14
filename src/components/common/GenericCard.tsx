import { useEffect, useState } from 'react';
import DeleteConfirmModal from '../modals/DeleteConfirmModal';
import { highlightText } from '../../utils/searchUtils';
import { getCategoryName } from '../../constants/protectionMeansCategories';
// @ts-ignore
import './GenericCard.css';

const ktziDocumentSections = [
  {
    key: 'technicalTask',
    title: 'Технічне завдання на створення комплексу ТЗІ',
    fields: [
      { name: 'taskNumber', label: 'Реєстраційний номер' },
      { name: 'taskDate', label: 'Дата реєстрації', date: true },
      { name: 'taskClearance', label: 'Дата погодження', date: true },
    ],
  },
  {
    key: 'categorization',
    title: 'Акт категоріювання',
    fields: [
      { name: 'categorizationType', label: 'Вид категоріювання' },
      { name: 'categorizationActNumber', label: 'Номер акту' },
      {
        name: 'categorizationActDate',
        label: 'Дата реєстрації акту',
        date: true,
      },
      { name: 'categorizationRank', label: 'Встановлена категорія' },
      { name: 'categorizationValidUntil', label: 'Термін дії', date: true },
      {
        name: 'foreignCriticalArea',
        label: 'Іноземні організації в критичній зоні',
      },
      {
        name: 'hightInformationRank',
        label: 'Вищий ступінь обмеження доступу до інформації',
      },
    ],
  },
  {
    key: 'atestation',
    title: 'Акт атестації комплексу ТЗІ',
    fields: [
      { name: 'attestationRegNumber', label: 'Реєстраційний номер акту' },
      { name: 'attestationRegDate', label: 'Дата реєстрації акту', date: true },
      {
        name: 'attestationDsszziDate',
        label: 'Дата реєстрації в ДССЗЗІ',
        date: true,
      },
      {
        name: 'attestationDsszziNumber',
        label: 'Реєстраційний номер в ДССЗЗІ',
      },
      { name: 'attestationValidUntil', label: 'Дійсний до', date: true },
      { name: 'atestationPerformer', label: 'Виконавець робіт з атестації' },
      {
        name: 'attestationWorkStartDate',
        label: 'Дата початку робіт',
        date: true,
      },
      {
        name: 'attestationWorkEndDate',
        label: 'Дата закінчення робіт',
        date: true,
      },
      {
        name: 'atestationPermissionPerformer',
        label: 'Реквізити дозволу на проведення робіт',
      },
    ],
  },
  {
    key: 'passport',
    title: 'Паспорт на КТЗІ',
    fields: [
      { name: 'passportNumber', label: 'Реєстраційний номер' },
      { name: 'passportDate', label: 'Дата реєстрації', date: true },
    ],
  },

  {
    key: 'ksp',
    title: 'Акт комплексної спеціальної перевірки',
    fields: [
      { name: 'checkNumber', label: 'Реєстраційний номер акту' },
      { name: 'checkDate', label: 'Дата реєстрації акту', date: true },
      { name: 'checkPerformer', label: 'Виконавець робіт з ТЗІ' },
      { name: 'checkEventDate', label: 'Дата проведення заходу', date: true },
      {
        name: 'checkPermissionPerformer',
        label: 'Реквізити дозволу на проведення робіт',
      },
    ],
  },
];

const ktziDocumentFields = new Set([
  ...ktziDocumentSections.flatMap((section) =>
    section.fields.map((field) => field.name),
  ),
  'kspActNumber',
  'kspActDate',
]);
const ktziNestedDocumentSections = new Set([
  'technicalTask',
  'categorization',
  'atestation',
  'specialCheck',
]);
const ktziMeanFields = [
  { name: 'toolType', label: 'Категорія / тип' },
  { name: 'name', label: 'Назва' },
  { name: 'serialNumber', label: 'Серійний номер' },
  { name: 'invertarNumber', label: 'Інвентарний номер' },
  { name: 'releaseYear', label: 'Рік виготовлення' },
  {
    name: 'manufacturerExploitationTerm',
    label: 'Термін експлуатації виробника',
    date: true,
  },
  { name: 'certificateInfo', label: 'Інформація про сертифікат' },
  { name: 'notes', label: 'Примітки' },
];

export interface CardSection {
  title: string;
  icon?: string;
  fields: {
    label: string;
    value: string; // Path to data (e.g., 'fullName', 'address')
    format?: 'date' | 'link' | 'badge' | 'text'; // How to display
  }[];
}

export interface NestedCardSection {
  name: string; // 'education', 'documents'
  title: string; // 'Освіта'
  icon?: string; // '📚'
  itemTitle: string; // Field to use as title (e.g., 'institution')
  dateField?: string; // Field for sorting (newer first)
  showPreviousVersions?: boolean; // Show "View previous" button with current version first
  showAllByDefault?: boolean; // Show all records by default (no toggle button)
  hideAllByDefault?: boolean; // Hide all records by default, show only expand button
  hideWhenMoreThan?: number; // Hide all by default when items count exceeds this threshold
  fields: {
    label: string;
    value: string; // Field name in nested item
    format?: 'date' | 'text' | 'badge' | 'link';
    fullWidth?: boolean; // Make field span full width
  }[];
}

export interface CardConfig {
  title: string; // Main title source field (e.g., 'fullName')
  subtitle?: string; // Secondary title source field
  sections: CardSection[];
  nestedSections?: NestedCardSection[];
  deleteLabel: string; // 'Видалити запис про...'
  deleteConfirmName: (data: any) => string; // Function to generate confirm text
}

interface GenericCardProps {
  config: CardConfig;
  data: any;
  searchTerm?: string;
  onEdit: () => void;
  onDelete: () => void;
  onClose?: () => void;
  onRefreshData?: () => Promise<void>; // Callback to refresh data after PATCH
  showCloseButton?: boolean;
  shouldExpandAll?: boolean; // Expand all nested sections on mount
  objectType?: string; // Type of object for API calls
}

export default function GenericCard({
  config,
  data,
  searchTerm = '',
  onEdit,
  onDelete,
  onClose,
  onRefreshData,
  objectType,
  showCloseButton = true,
  shouldExpandAll = false,
}: GenericCardProps) {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showKtziDetails, setShowKtziDetails] = useState(false);

  // Controls visibility of previous versions (toggle button)
  const [expandedPreviousVersions, setExpandedPreviousVersions] = useState<{
    [key: string]: boolean;
  }>(() => {
    // If shouldExpandAll is true, expand all nested sections by default
    if (shouldExpandAll && config.nestedSections) {
      const initialExpanded: { [key: string]: boolean } = {};
      config.nestedSections.forEach((section) => {
        initialExpanded[section.name] = true;
      });
      return initialExpanded;
    }
    return {};
  });

  const formatValue = (value: any, format?: string) => {
    if (!value && value !== 0) return '-';

    switch (format) {
      case 'date': {
        const formattedDate = new Date(value).toLocaleDateString('uk-UA');
        // ✅ Підсвічуємо дату якщо є searchTerm
        return highlightText(formattedDate, searchTerm);
      }
      case 'link': {
        // ✅ Підсвічуємо текст якщо є searchTerm
        const stringValue = String(value);
        const displayValue = highlightText(stringValue, searchTerm);
        if (stringValue.includes('@')) {
          return (
            <a href={`mailto:${stringValue}`} className='value link'>
              {displayValue}
            </a>
          );
        }
        if (stringValue.startsWith('+') || stringValue.startsWith('0')) {
          return (
            <a href={`tel:${stringValue}`} className='value link'>
              {displayValue}
            </a>
          );
        }
        return displayValue;
      }
      case 'badge': {
        // ✅ Підсвічуємо текст якщо є searchTerm
        const stringValue = String(value);
        const displayValue = highlightText(stringValue, searchTerm);
        return <span className='value badge'>{displayValue}</span>;
      }
      default: {
        // ✅ Підсвічуємо текст якщо є searchTerm
        // Перевертаємо число на строку для підсвічування
        const stringValue = String(value);
        const displayValue = highlightText(stringValue, searchTerm);
        return displayValue;
      }
    }
  };

  const getFieldValue = (path: string) => {
    const keys = path.split('.');
    let value: any = data;
    for (const key of keys) {
      value = value?.[key];
    }
    return value;
  };

  // Функція для сортування nested items за датою (новіші першими)
  const sortByDate = (items: any[], dateField?: string) => {
    if (!dateField) return items;

    // Розділяємо на items з датою і без
    const itemsWithDate = items.filter((item) => item[dateField]);
    const itemsWithoutDate = items.filter((item) => !item[dateField]);

    // Сортуємо за датою (новіші першими)
    itemsWithDate.sort((a, b) => {
      const dateA = new Date(a[dateField]).getTime();
      const dateB = new Date(b[dateField]).getTime();
      return dateB - dateA; // Спадаючий порядок
    });

    // Повертаємо: спочатку з датою (новіші), потім без дати
    return [...itemsWithDate, ...itemsWithoutDate];
  };

  const handleDeleteClick = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = () => {
    setShowDeleteModal(false);
    onDelete();
  };

  const toggleExpandSection = (sectionName: string) => {
    setExpandedPreviousVersions((prev) => ({
      ...prev,
      [sectionName]: !prev[sectionName],
    }));
  };

  const title = getFieldValue(config.title);
  const subtitle = config.subtitle ? getFieldValue(config.subtitle) : null;
  const [isSuspended, setIsSuspended] = useState<boolean>(
    !!data?.isProcessingSuspended,
  );

  useEffect(() => {
    setIsSuspended(!!data?.isProcessingSuspended);
  }, [data?.isProcessingSuspended]);

  const handleSuspensionChange = async (newState: boolean) => {
    const previousState = isSuspended;
    setIsSuspended(newState);
    try {
      const response = await fetch(`/api/objects/${objectType}/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isProcessingSuspended: newState ? 1 : 0 }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (error) {
      console.error('Помилка зміни стану призупинення:', error);
      setIsSuspended(previousState);
      alert('Не вдалося змінити стан обробки. Спробуйте ще раз.');
    }
  };
  const ktziInfo = data?.ktziInfo;
  const formatKtziValue = (value: any, isDate = false) => {
    if (value === null || value === undefined || value === '') return '—';
    const stringValue = String(value);
    const displayValue =
      isDate && /^\d{4}-\d{2}-\d{2}$/.test(stringValue)
        ? stringValue.split('-').reverse().join('.')
        : stringValue;
    return highlightText(displayValue, searchTerm);
  };
  const ktziDocuments = ktziInfo?.documents || {};
  const ktziDocumentVersions = ktziInfo?.documentVersions || {};
  const getKtziDocumentVersions = (documentType: string) =>
    ktziDocumentVersions[documentType] ||
    (ktziDocuments[documentType] ? [ktziDocuments[documentType]] : []);
  const populatedKtziDocuments = ktziDocumentSections.filter(
    (section) => getKtziDocumentVersions(section.key).length > 0,
  ).length;

  return (
    <>
      <div className={`generic-card ${isSuspended ? 'suspended' : ''}`}>
        {/* HEADER */}
        <div className={`card-header ${isSuspended ? 'suspended' : ''}`}>
          <div className='card-title'>
            <h3>{highlightText(String(title ?? ''), searchTerm)}</h3>
            {subtitle && (
              <p className='subtitle'>
                {highlightText(String(subtitle), searchTerm)}
              </p>
            )}
            {isSuspended && (
              <p className='suspension-notice'>
                ⏸️ обробка інформації тимчасово призупинена
              </p>
            )}
          </div>
          <div className='card-actions'>
            <button
              className='btn-icon btn-edit'
              onClick={onEdit}
              title='Редагувати'
            >
              ✎
            </button>
            {showCloseButton && onClose && (
              <button
                className='btn-icon btn-close'
                onClick={onClose}
                title='Закрити картку'
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* CONTENT */}
        <div className='card-content'>
          {/* Основні секції */}
          {config.sections.map((section, idx) => {
            const fields = ktziInfo
              ? section.fields.filter(
                  (field) => !ktziDocumentFields.has(field.value),
                )
              : section.fields;
            if (!fields.length) return null;
            return (
              <section key={idx} className='card-section'>
                <h4 className='section-title'>
                  {section.icon} {section.title}
                </h4>
                <div className='info-grid'>
                  {fields.map((field, fieldIdx) => {
                    const value = getFieldValue(field.value);
                    if (!value) return null;

                    return (
                      <div
                        key={fieldIdx}
                        className={`info-item ${
                          field.format === 'badge' ? 'badge-item' : ''
                        }`}
                      >
                        <span className='label'>{field.label}:</span>
                        <span className='value'>
                          {formatValue(value, field.format)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {ktziInfo && (
            <section className='card-section ktzi-object-details'>
              <div className='ktzi-object-details-header'>
                <h4 className='section-title'>🛡️ КТЗІ та засоби захисту</h4>
                <div className='ktzi-object-details-actions'>
                  <button
                    type='button'
                    className='btn-toggle-previous'
                    onClick={() => setShowKtziDetails((shown) => !shown)}
                    aria-expanded={showKtziDetails}
                  >
                    {showKtziDetails ? '← Згорнути' : '↓ Показати деталі'}
                  </button>
                  <button
                    type='button'
                    className='btn-toggle-previous'
                    onClick={() => {
                      const hash = `#ktzi:${ktziInfo.id}`;
                      if (window.location.hash === hash) {
                        window.dispatchEvent(new Event('app:navigate'));
                      } else {
                        window.location.hash = hash;
                      }
                    }}
                  >
                    Відкрити КТЗІ
                  </button>
                </div>
              </div>
              <div className='ktzi-object-details-summary'>
                <span>
                  <strong>КТЗІ:</strong>{' '}
                  {[
                    ktziInfo.subdivisionName || 'Без підрозділу',
                    ktziInfo.premisesNumber
                      ? `прим. ${ktziInfo.premisesNumber}`
                      : '',
                    ktziInfo.address || '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span>
                  <strong>Документи:</strong> {populatedKtziDocuments}/5
                </span>
                <span>
                  <strong>Засоби ТЗІ:</strong>{' '}
                  {ktziInfo.protectionMeans?.length || 0}
                </span>
              </div>

              {showKtziDetails && (
                <div className='ktzi-object-details-content'>
                  <section>
                    <h5>Основна інформація КТЗІ</h5>
                    <div className='info-grid'>
                      {[
                        ['Адреса', ktziInfo.address],
                        ['Номер приміщення', ktziInfo.premisesNumber],
                        ['Підрозділ', ktziInfo.subdivisionName],
                        ['Тип підрозділу', ktziInfo.subdivisionType],
                        ['Служба', ktziInfo.serviceName],
                        ['Вищий гриф ІзОД', ktziInfo.informationCategory],
                        ...(objectType === 'class_a_systems' ||
                        ktziInfo.objectType
                          ? [
                              [
                                "Тип об'єкта інформаційної діяльності",
                                ktziInfo.objectType,
                              ],
                            ]
                          : []),
                      ].map(([label, value]) => (
                        <div className='info-item' key={label}>
                          <span className='label'>{label}:</span>
                          <span className='value'>
                            {formatKtziValue(value)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {ktziDocumentSections.map((section) => (
                    <section
                      className='ktzi-object-document-section'
                      key={section.key}
                    >
                      <h5>{section.title}</h5>
                      {(() => {
                        const isPassport = section.key === 'passport';
                        const versions = isPassport
                          ? getKtziDocumentVersions(section.key).slice(0, 1)
                          : getKtziDocumentVersions(section.key);
                        const sectionStateKey = `ktzi:${section.key}`;
                        const showPrevious =
                          expandedPreviousVersions[sectionStateKey];
                        const visibleVersions = showPrevious
                          ? versions
                          : versions.slice(0, 1);
                        return (
                          <>
                            {visibleVersions.map(
                              (version: any, versionIndex: number) => (
                                <div
                                  className='ktzi-object-document'
                                  key={version.id || versionIndex}
                                >
                                  {!isPassport && versionIndex === 0 && (
                                    <div className='ktzi-object-document-status'>
                                      <span className='badge-current'>
                                        Поточний
                                      </span>
                                    </div>
                                  )}
                                  <div className='info-grid'>
                                    {section.fields.map((field) => (
                                      <div
                                        className='info-item'
                                        key={field.name}
                                      >
                                        <span className='label'>
                                          {field.label}:
                                        </span>
                                        <span className='value'>
                                          {formatKtziValue(
                                            version[field.name],
                                            field.date,
                                          )}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ),
                            )}
                            {versions.length > 1 && (
                              <button
                                type='button'
                                className='btn-toggle-previous'
                                onClick={() =>
                                  toggleExpandSection(sectionStateKey)
                                }
                              >
                                {showPrevious
                                  ? '← Приховати попередні'
                                  : `↓ Переглянути попередні (${versions.length - 1})`}
                              </button>
                            )}
                          </>
                        );
                      })()}
                    </section>
                  ))}

                  <section className='ktzi-object-protection-section'>
                    <h5>
                      Засоби ТЗІ ({ktziInfo.protectionMeans?.length || 0})
                    </h5>
                    {ktziInfo.protectionMeans?.length ? (
                      ktziInfo.protectionMeans.map((mean: any) => (
                        <div className='ktzi-object-mean' key={mean.id}>
                          <div className='info-grid'>
                            {ktziMeanFields.map((field) => (
                              <div
                                className={`info-item ${field.name === 'notes' || field.name === 'certificateInfo' ? 'full-width' : ''}`}
                                key={field.name}
                              >
                                <span className='label'>{field.label}:</span>
                                <span className='value'>
                                  {formatKtziValue(
                                    field.name === 'toolType'
                                      ? mean.toolType ||
                                          getCategoryName(mean.categoryId) ||
                                          mean.categoryId
                                      : mean[field.name],
                                    field.date,
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p>На КТЗІ не встановлено засобів ТЗІ.</p>
                    )}
                  </section>
                </div>
              )}
            </section>
          )}

          {/* Вложённые секции */}
          {config.nestedSections?.map((nested, idx) => {
            if (ktziInfo && ktziNestedDocumentSections.has(nested.name)) {
              return null;
            }
            const nestedItems = data[nested.name] || [];
            const sharedProtectionMeans =
              nested.name === 'protectionMeans'
                ? (data.sharedProtectionMeans || []).filter((shared: any) => {
                    const sharedIdentity = [
                      shared.toolType,
                      shared.name,
                      shared.serialNumber,
                      shared.invertarNumber,
                    ]
                      .map((value) =>
                        String(value || '')
                          .trim()
                          .toLocaleLowerCase('uk-UA'),
                      )
                      .join('|');
                    return !nestedItems.some((item: any) => {
                      const itemIdentity = [
                        item.toolType,
                        item.name,
                        item.serialNumber,
                        item.invertarNumber,
                      ]
                        .map((value) =>
                          String(value || '')
                            .trim()
                            .toLocaleLowerCase('uk-UA'),
                        )
                        .join('|');
                      return itemIdentity === sharedIdentity;
                    });
                  })
                : [];
            const cardItems = [...nestedItems, ...sharedProtectionMeans];
            const items = sortByDate(cardItems, nested.dateField);
            if (!items || items.length === 0) return null;

            const isShowingPreviousVersions =
              expandedPreviousVersions[nested.name];

            // Determine display behavior based on configuration
            let displayItems: any[] = [];
            let showToggleButton = false;
            let buttonLabel = '';

            // Check if should hide based on hideWhenMoreThan threshold
            const shouldHideWhenMoreThan =
              nested.hideWhenMoreThan && items.length > nested.hideWhenMoreThan;

            if (nested.hideAllByDefault || shouldHideWhenMoreThan) {
              // Hide all by default, show expand button
              displayItems = isShowingPreviousVersions ? items : [];
              showToggleButton = items.length > 0;
              buttonLabel = isShowingPreviousVersions
                ? '← Згорнути'
                : `↓ Переглянути (${items.length})`;
            } else if (nested.showAllByDefault) {
              // Show all records by default, no toggle button
              displayItems = items;
              showToggleButton = false;
            } else {
              // Show current version by default (existing behavior)
              displayItems = isShowingPreviousVersions
                ? items
                : items.slice(0, 1);
              const hasPreviousVersions =
                (nested.showPreviousVersions ?? false) && items.length > 1;
              showToggleButton = hasPreviousVersions;
              buttonLabel = isShowingPreviousVersions
                ? '← Приховати попередні'
                : `↓ Переглянути попередні (${items.length - 1})`;
            }

            return (
              <section key={idx} className='card-section nested-section'>
                <h4 className='section-title'>
                  {nested.icon} {nested.title} ({items.length})
                </h4>
                <div className='nested-list'>
                  {displayItems.map((item: any, itemIdx: number) => {
                    const isCurrentVersion =
                      itemIdx === 0 &&
                      !nested.hideAllByDefault &&
                      !shouldHideWhenMoreThan;
                    const isPreviousVersion =
                      itemIdx > 0 &&
                      !nested.hideAllByDefault &&
                      !nested.showAllByDefault &&
                      !shouldHideWhenMoreThan;

                    return (
                      <div
                        key={itemIdx}
                        className={`nested-item ${
                          isPreviousVersion ? 'previous-version' : ''
                        } visible-item`}
                      >
                        <div className='nested-item-header'>
                          <span className='item-number'>{itemIdx + 1}.</span>
                          <span className='item-title'>
                            {item[nested.itemTitle]}
                          </span>
                          {isCurrentVersion && nested.showPreviousVersions && (
                            <span className='badge-current'>Поточний</span>
                          )}
                          {item.isSharedKtzi === 1 && (
                            <span className='badge-current'>
                              Спільний засіб КТЗІ
                            </span>
                          )}
                        </div>
                        <div className='nested-item-content'>
                          {nested.fields.map((field, fieldIdx) => {
                            const value = item[field.value];
                            if (!value && value !== 0) return null;

                            return (
                              <p
                                key={fieldIdx}
                                className={field.fullWidth ? 'full-width' : ''}
                              >
                                <strong>{field.label}:</strong>{' '}
                                {formatValue(value, field.format)}
                              </p>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {showToggleButton && (
                  <button
                    className='btn-toggle-previous'
                    onClick={() => toggleExpandSection(nested.name)}
                  >
                    {buttonLabel}
                  </button>
                )}
              </section>
            );
          })}
        </div>

        {/* FOOTER */}
        <div className='card-footer'>
          {objectType && (
            <button
              type='button'
              className={`btn-suspension-toggle ${isSuspended ? 'resume' : 'pause'}`}
              onClick={() => handleSuspensionChange(!isSuspended)}
            >
              {isSuspended
                ? 'Відновлення обробки ІзОД'
                : 'Призупинення обробки ІзОД'}
            </button>
          )}
          <button className='btn-delete-record' onClick={handleDeleteClick}>
            🗑️ {config.deleteLabel}
          </button>
        </div>
      </div>

      {/* DELETE MODAL */}
      {showDeleteModal && (
        <DeleteConfirmModal
          fullName={config.deleteConfirmName(data)}
          onConfirm={handleConfirmDelete}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}
    </>
  );
}
