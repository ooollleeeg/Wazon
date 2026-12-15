import { useState, useEffect, useRef } from 'react';
import './GenericList.css';
import LoadingSpinner from './LoadingSpinner';
import { searchInObject } from '../../utils/searchUtils';

export interface ListConfig {
  searchFields: string[]; // ['fullName', 'position', 'email']
  sortFunction?: (items: any[]) => any[]; // Optional custom sort function
  CompactCardComponent: React.ComponentType<any>;
  CardComponent: React.ComponentType<any>;
  emptyMessage: string; // 'Немає даних'
  noResultsMessage: string; // 'Результатів не знайдено'
  compactThreshold?: number; // Show compact view when items >= this number (default: 1)
  compactLayout?: 'auto' | 'three-columns';
}

interface GenericListProps {
  config: ListConfig;
  items: any[];
  searchTerm: string;
  onEdit: (item: any) => void;
  onDelete: (id: number) => void;
  isLoading: boolean;
  isSaving?: boolean;
  expandedItemId?: number | null;
  onExpandedItemChange?: (id: number | null) => void;
  onRefreshData?: () => Promise<void>; // Callback to refresh data
}

interface KtziGroup {
  key: string;
  label: string;
  items: any[];
}

export default function GenericList({
  config,
  items,
  searchTerm,
  onEdit,
  onDelete,
  isLoading,
  isSaving = false,
  expandedItemId,
  onExpandedItemChange,
  onRefreshData,
}: GenericListProps) {
  const [filteredItems, setFilteredItems] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(
    expandedItemId ?? null,
  );
  const expandedCardRef = useRef<HTMLDivElement>(null);

  // Update expandedId when expandedItemId prop changes
  useEffect(() => {
    if (expandedItemId !== undefined) {
      setExpandedId((current) =>
        current === expandedItemId ? current : expandedItemId,
      );
    }
  }, [expandedItemId]);

  const updateExpandedId = (id: number | null) => {
    setExpandedId(id);
    onExpandedItemChange?.(id);
  };

  useEffect(() => {
    if (
      expandedId &&
      !isLoading &&
      !isSaving &&
      filteredItems.some((item) => item.id === expandedId)
    ) {
      expandedCardRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [expandedId, filteredItems, isLoading, isSaving]);

  useEffect(() => {

    if (!searchTerm) {
      // Применяем сортировку если есть
      const sorted = config.sortFunction ? config.sortFunction(items) : items;
      setFilteredItems(sorted);
      return;
    }

    // ✅ Глибокий пошук по всім полям об'єкта
    const filtered = items.filter((item) => searchInObject(item, searchTerm));

    // Применяем сортировку если есть
    const sorted = config.sortFunction
      ? config.sortFunction(filtered)
      : filtered;
    setFilteredItems(sorted);
  }, [searchTerm, items, config]);

  if (isLoading || isSaving) {
    return (
      <div className='loading'>
        <LoadingSpinner
          fullScreen
          label={isSaving ? 'Збереження запису...' : 'Завантаження записів...'}
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className='empty-state'>
        <p>{config.emptyMessage}</p>
      </div>
    );
  }

  // Логіка відображення:
  // - Якщо менше за compactThreshold записів: повний вид без кнопки закриття
  // - Якщо compactThreshold або більше: компактний вид з можливістю розгортання
  const compactThreshold = config.compactThreshold ?? 1;
  const isSingleCard = filteredItems.length < compactThreshold;
  const useCompactMode = filteredItems.length >= compactThreshold;
  const isCategoryIV = (item: any) =>
    String(item.informationCategory || '').trim() === 'IV';
  const hasKtziGroups = filteredItems.some(
    (item) => item.ktziId || isCategoryIV(item),
  );
  const groupedItems = hasKtziGroups
    ? Object.values(
        filteredItems.reduce<Record<string, KtziGroup>>((groups, item) => {
          const categoryIV = isCategoryIV(item);
          const key = categoryIV
            ? 'category-IV'
            : item.ktziId
              ? `ktzi-${item.ktziId}`
              : `object-${item.id}`;
          const label = categoryIV
            ? 'Об’єкти IV категорії'
            : item.ktziId
              ? `КТЗІ: ${item.address || 'Без адреси'}, каб. ${
                  item.premisesNumber || '—'
                } — ${item.subdivisionName || 'Без підрозділу'}`
              : 'КТЗІ не визначено';

          if (!groups[key]) {
            groups[key] = { key, label, items: [] };
          }
          groups[key].items.push(item);
          return groups;
        }, {}),
      )
    : [{ key: 'all', label: '', items: filteredItems }];

  const renderGroupHeader = (label: string) =>
    label ? <div className='ktzi-group-header'>{label}</div> : null;

  return (
    <div className='generic-list'>
      <div className='list-header'>
        <span className='count'>
          Всього: {filteredItems.length} з {items.length}
        </span>
      </div>

      {isSingleCard ? (
        // ОДНА КАРТОЧКА - Повний вид без кнопки закриття
        <div className='cards-container single-card-mode'>
          {groupedItems.map((group) => (
            <div className='ktzi-group' key={group.key}>
              {renderGroupHeader(group.label)}
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className='card-scroll-target'
                  ref={item.id === expandedId ? expandedCardRef : undefined}
                >
                  <config.CardComponent
                    {...item}
                    searchTerm={searchTerm}
                    onEdit={() => onEdit(item)}
                    onDelete={() => onDelete(item.id)}
                    onRefreshData={onRefreshData}
                    showCloseButton={false}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : useCompactMode ? (
        // 2+ КАРТОЧКИ - Компактний вид з розгортанням
        <div className='cards-container compact-mode'>
          {filteredItems.length > 0 ? (
            <>
              {/* Розгорнута карточка */}
              {expandedId && (
                <div className='expanded-card-wrapper' ref={expandedCardRef}>
                  {filteredItems
                    .filter((item) => item.id === expandedId)
                    .map((item) => (
                      <config.CardComponent
                        key={item.id}
                        {...item}
                        searchTerm={searchTerm}
                        onEdit={() => onEdit(item)}
                        onDelete={() => {
                          onDelete(item.id);
                          updateExpandedId(null);
                        }}
                        onRefreshData={onRefreshData}
                        onClose={() => updateExpandedId(null)}
                        showCloseButton={true}
                      />
                    ))}
                </div>
              )}

              {/* Плашки - лише ті, що не розгорнуті */}
              {groupedItems.map((group) => {
                const visibleItems = group.items.filter(
                  (item) => item.id !== expandedId,
                );
                if (visibleItems.length === 0) return null;

                return (
                  <div className='ktzi-group compact-ktzi-group' key={group.key}>
                    {renderGroupHeader(group.label)}
                    <div
                      className={`compact-cards-grid ${
                        config.compactLayout === 'three-columns'
                          ? 'compact-cards-grid--three-columns'
                          : ''
                      }`}
                    >
                      {visibleItems.map((item) => (
                        <config.CompactCardComponent
                          key={item.id}
                          {...item}
                          searchTerm={searchTerm}
                          onClick={() => updateExpandedId(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className='no-results'>
              <p>{config.noResultsMessage}</p>
            </div>
          )}
        </div>
      ) : (
        // НЕ МАЄ КАРТОЧОК
        <div className='no-results'>
          <p>{config.noResultsMessage}</p>
        </div>
      )}
    </div>
  );
}
