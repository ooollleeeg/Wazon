import GenericTab, { TabConfig } from '../common/GenericTab';
import GenericForm, { FormConfig } from '../common/GenericForm';
import GenericList, { ListConfig } from '../common/GenericList';
import GenericCard, { CardConfig } from '../common/GenericCard';
import IKSCardCompact from '../iks/IKSCardCompact';

// ===== FORM CONFIG =====
const iksFormConfig: FormConfig = {
  title: 'ІКС',
  editTitle: (data) =>
    `Редагування інформації про '${data.systemName || ''}'.`,
  sections: [
    {
      title: '🏢 Основна інформація',
      fields: [
        {
          name: 'subdivisionName',
          label: 'Назва підрозділу',
          type: 'text',
          required: true,
          placeholder: 'Наприклад: УОТЗ',
        },
        {
          name: 'subdivisionType',
          label: 'Тип підрозділу',
          type: 'select',
          required: true,
          options: [
            { value: 'підрозділ апарату', label: 'підрозділ апарату' },
            {
              value: 'територіальний підрозділ',
              label: 'територіальний підрозділ',
            },
          ],
        },
        {
          name: 'systemClass',
          label: 'Клас системи',
          type: 'select',
          required: true,
          options: [
            { value: 'ІКС класу 1', label: 'ІКС класу 1' },
            { value: 'ІКС класу 2', label: 'ІКС класу 2' },
            { value: 'ІКС класу 3', label: 'ІКС класу 3' },
          ],
        },
        {
          name: 'systemName',
          label: 'Повна назва системи',
          type: 'text',
          placeholder: 'Повна назва ІКС',
          required: true,
          fullWidth: true,
        },
        {
          name: 'accessMode',
          label:
            'Режим доступу до державних електронних інформаційних ресурсів',
          type: 'select',
          required: true,
          fullWidth: true,
          options: [
            { value: 'відкрита інформація', label: 'відкрита інформація' },
            {
              value: 'інформація з обмеженим доступом',
              label: 'інформація з обмеженим доступом',
            },
            { value: 'таємна інформація', label: 'таємна інформація' },
            {
              value: 'цілком таємна інформація',
              label: 'цілком таємна інформація',
            },
          ],
        },
        {
          name: 'serversCount',
          label: 'Кількість серверів',
          type: 'number',
          placeholder: 'Наприклад: 5',
        },
        {
          name: 'workstationsCount',
          label: 'Кількість автоматизованих робочих місць',
          type: 'number',
          placeholder: 'Наприклад: 25',
        },
        {
          name: 'networkEquipmentCount',
          label: 'Кількість одиниць мережевого обладнання',
          type: 'number',
          placeholder: 'Наприклад: 10',
        },
      ],
    },

    {
      title: 'Комплекс засобів захисту від несанкціонованого доступу',
      fields: [
        {
          name: 'kzzName',
          label: 'Назва засобу',
          type: 'text',
          placeholder: 'Наприклад: Гриф версії 5',
          requiredWhenAny: [
            'kzzSerial',
            'kzzExpertOpinionNumber',
            'kzzExpertOpinionDate',
            'kzzManufacturerExploitationTerm',
            'kzzNotes',
          ],
        },
        {
          name: 'kzzSerial',
          label: 'Серійний номер КЗЗ',
          type: 'text',
          placeholder: 'Наприклад: 001',
        },
        {
          name: 'kzzExpertOpinionNumber',
          label: 'Номер експертного висновку',
          type: 'text',
          placeholder: 'Наприклад: 12345',
        },
        {
          name: 'kzzExpertOpinionDate',
          label: 'Дата видачі експертного висновку',
          type: 'date',
        },
        {
          name: 'kzzManufacturerExploitationTerm',
          label: 'Встановлений виробником термін експлуатації',
          type: 'date',
        },
        {
          name: 'kzzNotes',
          label: 'Примітки',
          type: 'textarea',
          fullWidth: true,
        },
      ],
    },
    {
      title: 'Антивірусне програмне забезпечення',
      fields: [
        {
          name: 'antivirus',
          label: 'Назва антивірусного ПЗ',
          type: 'text',
          placeholder: 'Наприклад: Zillya Antivirus для бізнесу',
          autoFill: {
            endpoint: '/api/antivirus',
            matchField: 'antivirus',
            fields: ['antivirusOpinionNumber', 'antivirusOpinionDate'],
          },
        },
        {
          name: 'antivirusOpinionNumber',
          label: 'Номер експертного висновку',
          type: 'text',
          placeholder: 'Наприклад: 12345',
        },
        {
          name: 'antivirusOpinionDate',
          label: 'Дата видачі експертного висновку',
          type: 'date',
        },
      ],
    },
  ],
  nestedFields: [
    {
      name: 'complianceDocuments',
      title: 'Документи про відповідність та сертифікацію',
      icon: '📜',
      defaultItem: {
        documentType: '',
        dsszzіNumber: '',
        dsszzіDate: '',
        validUntil: '',
        expertOpinionNumber: '',
        expertOpinionDate: '',
        inclusionDate: '',
        serialNumberInList: '',
        nextAuthorizationDeadline: '',
      },
      fields: [
        {
          name: 'documentType',
          label: 'Тип документа',
          type: 'select',
          required: true,
          options: [
            {
              value: 'Атестат відповідності',
              label: 'Атестат відповідності',
            },
            {
              value:
                'Декларація про відповідність вимогам нормативних документів',
              label:
                'Декларація про відповідність вимогам нормативних документів',
            },
            {
              value: 'Акт завершення робіт',
              label: 'Акт завершення робіт',
            },
            {
              value:
                'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
              label:
                'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            },
          ],
        },
        {
          name: 'dsszzіNumber',
          label: 'Зареєстровано в ДССЗЗІ за номером',
          type: 'text',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Атестат відповідності',
              'Декларація про відповідність вимогам нормативних документів',
              'Акт завершення робіт',
              'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            ],
          },
        },
        {
          name: 'dsszzіDate',
          label: 'Дата реєстрації в ДССЗЗІ',
          type: 'date',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Атестат відповідності',
              'Декларація про відповідність вимогам нормативних документів',
              'Акт завершення робіт',
              'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            ],
          },
        },
        {
          name: 'validUntil',
          label: 'Дійсний до',
          type: 'date',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Атестат відповідності',
              'Декларація про відповідність вимогам нормативних документів',
              'Акт завершення робіт',
            ],
          },
        },
        {
          name: 'expertOpinionNumber',
          label: 'Реєстраційний номер Експертного висновку',
          type: 'text',
          visibleWhen: {
            field: 'documentType',
            values: ['Атестат відповідності'],
          },
        },
        {
          name: 'expertOpinionDate',
          label: 'Дата реєстрації Експертного висновку',
          type: 'date',
          visibleWhen: {
            field: 'documentType',
            values: ['Атестат відповідності'],
          },
        },
        {
          name: 'inclusionDate',
          label: 'Дата включення до переліку',
          type: 'date',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            ],
          },
        },
        {
          name: 'serialNumberInList',
          label: 'Порядковий номер у переліку',
          type: 'text',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            ],
          },
        },
        {
          name: 'nextAuthorizationDeadline',
          label:
            'Кінцевий строк проведення планової авторизації системи з безпеки',
          type: 'date',
          visibleWhen: {
            field: 'documentType',
            values: [
              'Повідомлення про включення автоматизованої системи до переліку авторизованих систем з безпеки',
            ],
          },
        },
      ],
    },
    {
      name: 'orders',
      title: 'Накази',
      itemLabel: 'Наказ',
      icon: '📑',
      defaultItem: { orderType: '', number: '', date: '', publisher: '' },
      fields: [
        {
          name: 'orderType',
          label: 'Короткий зміст наказу',
          type: 'text',
          placeholder:
            'Наприклад: Про введення в експлуатацію інформаційно-комунікаційної системи',
        },
        {
          name: 'number',
          label: 'Номер',
          type: 'text',
        },
        {
          name: 'date',
          label: 'Дата',
          type: 'date',
        },
        {
          name: 'publisher',
          label: 'Видавець',
          type: 'text',
        },
      ],
    },
  ],
  submitLabel: 'Зберегти внесену інформацію',
};

// ===== CARD CONFIG =====
const iksCardConfig: CardConfig = {
  title: 'systemName',
  subtitle: 'systemClass',
  sections: [
    {
      title: '🏢 Основна інформація',
      fields: [
        { label: 'Клас системи', value: 'systemClass', format: 'badge' },
        { label: 'Повна назва системи', value: 'systemName' },
        {
          label: 'Режим доступу до ДЕІР',
          value: 'accessMode',
          format: 'badge',
        },
        { label: 'Кількість серверів', value: 'serversCount' },
        { label: 'Кількість робочих місць', value: 'workstationsCount' },
        {
          label: 'Кількість мережевого обладнання',
          value: 'networkEquipmentCount',
        },
      ],
    },
    {
      title: 'Комплекс засобів захисту від несанкціонованого доступу',
      fields: [
        { label: 'Назва КЗЗ', value: 'kzzName' },
        { label: 'Серійний номер КЗЗ', value: 'kzzSerial' },
        {
          label: 'Номер експертного висновку',
          value: 'kzzExpertOpinionNumber',
        },
        {
          label: 'Дата видачі висновку',
          value: 'kzzExpertOpinionDate',
          format: 'date',
        },
        {
          label: 'Термін експлуатації',
          value: 'kzzManufacturerExploitationTerm',
          format: 'date',
        },
        { label: 'Примітки', value: 'kzzNotes' },
      ],
    },
    {
      title: 'Антивірусне програмне забезпечення',
      fields: [
        { label: 'Назва АВ ПЗ', value: 'antivirus' },
        {
          label: 'Номер експертного висновку',
          value: 'antivirusOpinionNumber',
        },
        {
          label: 'Дата видачі висновку',
          value: 'antivirusOpinionDate',
          format: 'date',
        },
      ],
    },
  ],
  nestedSections: [
    {
      name: 'complianceDocuments',
      title: 'Документи про відповідність та сертифікацію',
      icon: '📜',
      itemTitle: 'documentType',
      dateField: 'dsszzіDate',
      showPreviousVersions: true,
      fields: [
        { label: 'Тип документа', value: 'documentType', format: 'badge' },
        { label: 'Номер ДССЗЗІ', value: 'dsszzіNumber' },
        { label: 'Дата ДССЗЗІ', value: 'dsszzіDate', format: 'date' },
        { label: 'Дійсний до', value: 'validUntil', format: 'date' },
        {
          label: 'Реєстраційний номер експертного висновку',
          value: 'expertOpinionNumber',
        },
        {
          label: 'Дата реєстрації експертного висновку',
          value: 'expertOpinionDate',
          format: 'date',
        },
        {
          label: 'Дата включення до Переліку авторизованих систем з безпеки',
          value: 'inclusionDate',
          format: 'date',
        },
        { label: 'Порядковий номер у Переліку', value: 'serialNumberInList' },
        {
          label:
            'Кінцевий строк проведення планової авторизації системи з безпеки',
          value: 'nextAuthorizationDeadline',
          format: 'date',
        },
      ],
    },
    {
      name: 'orders',
      title: 'Накази',
      icon: '📑',
      itemTitle: 'orderType',
      showAllByDefault: true,
      fields: [
        { label: 'Тип наказу', value: 'orderType' },
        { label: 'Номер', value: 'number' },
        { label: 'Дата', value: 'date', format: 'date' },
        { label: 'Видавець', value: 'publisher' },
      ],
    },
  ],
  deleteLabel: 'Видалити запис про ІКС',
  deleteConfirmName: (data) => `${data.systemName} (${data.systemClass})`,
};

// ===== LIST CONFIG =====
const iksListConfig: ListConfig = {
  searchFields: ['systemName', 'systemClass', 'accessMode'],
  compactThreshold: 2,
  compactLayout: 'three-columns',
  CardComponent: (props) => (
    <GenericCard
      config={iksCardConfig}
      data={props}
      objectType='iks'
      {...props}
    />
  ),
  CompactCardComponent: IKSCardCompact,
  emptyMessage:
    'Немає записів про інформаційно-комунікаційні системи. Додайте першу систему.',
  noResultsMessage: 'Результатів не знайдено за заданими критеріями пошуку',
};

// ===== TAB CONFIG =====
const iksTabConfig: TabConfig = {
  apiEndpoint: '/api/objects/iks',
  displayName: 'ІКС',
  searchPlaceholder: 'Пошук по назві системи, класу, режиму доступу...',
  addButtonLabel: '+ Додати ІКС',
  FormComponent: ({ initialData, ...props }) => {
    if (!initialData) return <GenericForm config={iksFormConfig} {...props} />;

    const editableData = { ...initialData };
    delete editableData.categorization;
    delete editableData.atestation;
    delete editableData.computerEquipment;
    delete editableData.protectionMeans;
    return <GenericForm config={iksFormConfig} initialData={editableData} {...props} />;
  },
  ListComponent: (props) => <GenericList config={iksListConfig} {...props} />,
};

// ===== COMPONENT =====
export default function IKSTab({
  expandedItemId,
  onExpandedItemChange,
}: {
  expandedItemId?: number | null;
  onExpandedItemChange?: (id: number | null) => void;
}) {
  return (
    <GenericTab
      config={iksTabConfig}
      expandedItemId={expandedItemId}
      onExpandedItemChange={onExpandedItemChange}
    />
  );
}
