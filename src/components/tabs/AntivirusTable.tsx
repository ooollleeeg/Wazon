import { useMemo } from 'react';
import { AntivirusItem, AntivirusGroup } from '../../types/antivirus';
import ExcelExportButton from '../common/ExcelExportButton';
import { highlightText } from '../../utils/searchUtils';
import './styles/AntivirusTable.css';

interface AntivirusTableProps {
  items: AntivirusItem[];
  searchTerm?: string;
  onEditAntivirus: (antivirusName: string) => void;
}

export const groupAntivirusItems = (items: AntivirusItem[]): AntivirusGroup[] => {
  const groups: Map<string, AntivirusGroup> = new Map();

  items.forEach((item) => {
    if (!groups.has(item.antivirus)) {
      groups.set(item.antivirus, {
        name: item.antivirus,
        count: 0,
        items: [],
        opinionNumber: item.antivirusOpinionNumber,
        opinionDate: item.antivirusOpinionDate,
      });
    }

    const group = groups.get(item.antivirus)!;
    group.count++;
    group.items.push(item);
    if (
      item.antivirusOpinionDate &&
      (!group.opinionDate ||
        new Date(item.antivirusOpinionDate) > new Date(group.opinionDate))
    ) {
      group.opinionDate = item.antivirusOpinionDate;
    }
    if (item.antivirusOpinionNumber && !group.opinionNumber) {
      group.opinionNumber = item.antivirusOpinionNumber;
    }
  });

  return Array.from(groups.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'uk-UA'),
  );
};

const AntivirusTable = ({
  items,
  searchTerm = '',
  onEditAntivirus,
}: AntivirusTableProps) => {
  const groupedByAntivirus = useMemo(() => groupAntivirusItems(items), [items]);

  if (groupedByAntivirus.length === 0) {
    return (
      <div className='antivirus-table-empty'>
        <p>📭 Немає записів про встановлені антивіруси</p>
      </div>
    );
  }

  return (
    <div className='antivirus-table-wrapper'>
      <h2>📋 Встановлені антивіруси</h2>
      <ExcelExportButton
        fileName='Антивірусне ПЗ'
        columns={[
          { path: 'name', label: 'Антивірусне ПЗ', header: 'Антивірусне ПЗ' },
          { path: 'count', label: "Кількість об'єктів", header: "Кількість об'єктів" },
          { path: 'opinionNumber', label: 'Номер експертного висновку', header: 'Номер експертного висновку' },
          { path: 'opinionDate', label: 'Дата експертного висновку', header: 'Дата експертного висновку' },
        ]}
        records={groupedByAntivirus.map((group) => ({
          name: group.name,
          count: group.count,
          opinionNumber: group.opinionNumber || '—',
          opinionDate: group.opinionDate
            ? new Date(group.opinionDate).toLocaleDateString('uk-UA')
            : '—',
        }))}
      />
      <table className='antivirus-table'>
        <thead>
          <tr>
            <th>Антивірусне ПЗ</th>
            <th>Кількість об'єктів</th>
            <th>Номер експертного висновку</th>
            <th>Дата експертного висновку</th>
            <th>Дія</th>
          </tr>
        </thead>
        <tbody>
          {groupedByAntivirus.map((group) => (
            <tr key={group.name} className='antivirus-row'>
              <td className='antivirus-name'>
                <div className='name-badge'>
                  🦠 {highlightText(group.name, searchTerm)}
                </div>
              </td>
              <td className='count-cell'>
                <span className='count-badge'>{group.count}</span>
              </td>
              <td className='opinion-number'>{group.opinionNumber || '—'}</td>
              <td className='opinion-date'>
                {group.opinionDate
                  ? new Date(group.opinionDate).toLocaleDateString('uk-UA')
                  : '—'}
              </td>
              <td className='action-cell'>
                <button
                  className='btn-edit'
                  onClick={() => onEditAntivirus(group.name)}
                  title="Редагувати експертний висновок для всіх об'єктів"
                >
                  ✏️ Редагувати
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Детальна таблиця по об'єктам */}
      <div className='antivirus-details-section'>
        <h2>📍 Розташування антивірусів по об'єктам</h2>
        <ExcelExportButton
          fileName='Розташування антивірусів'
          columns={[
            { path: 'antivirus', label: 'Антивірусне ПЗ', header: 'Антивірусне ПЗ' },
            { path: 'source', label: 'Тип системи', header: 'Тип системи' },
            { path: 'systemName', label: 'Назва системи', header: 'Назва системи' },
            { path: 'systemClass', label: 'Клас', header: 'Клас' },
            { path: 'subdivisionName', label: 'Підрозділ', header: 'Підрозділ' },
            { path: 'subdivisionType', label: 'Тип підрозділу', header: 'Тип підрозділу' },
            { path: 'address', label: 'Адреса', header: 'Адреса' },
          ]}
          records={groupedByAntivirus.flatMap((group) =>
            group.items.map((item) => ({
              antivirus: group.name,
              source: item.sourceTable === 'class_a_systems' ? 'АС' : 'ІКС',
              systemName: item.systemName,
              systemClass: item.systemClass,
              subdivisionName: item.subdivisionName,
              subdivisionType: item.subdivisionType === 'підрозділ апарату'
                ? 'Апарат'
                : 'Територіальний',
              address: item.address || '—',
            })),
          )}
        />
        {groupedByAntivirus.map((group) => (
          <div key={`details-${group.name}`} className='antivirus-detail-card'>
            <h3>🦠 {highlightText(group.name, searchTerm)}</h3>
            <div className='object-list'>
              <table className='object-table'>
                <thead>
                  <tr>
                    <th>Тип системи</th>
                    <th>Назва системи</th>
                    <th>Клас</th>
                    <th>Підрозділ</th>
                    <th>Тип підрозділу</th>
                    <th>Адреса</th>
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((item, idx) => (
                    <tr key={`${group.name}-${idx}`} className='object-row'>
                      <td className='source'>
                        {item.sourceTable === 'class_a_systems'
                          ? '🖥️ АС'
                          : '🌐 ІКС'}
                      </td>
                      <td className='system-name'>
                        {highlightText(item.systemName, searchTerm)}
                      </td>
                      <td className='system-class'>{item.systemClass}</td>
                      <td className='subdivision-name'>
                        {highlightText(item.subdivisionName, searchTerm)}
                      </td>
                      <td className='subdivision-type'>
                        <span className='type-badge'>
                          {item.subdivisionType === 'підрозділ апарату'
                            ? '🏛️ Апарат'
                            : '🗺️ Територіальний'}
                        </span>
                      </td>
                      <td className='address'>{item.address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AntivirusTable;
